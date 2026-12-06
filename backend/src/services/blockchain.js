/**
 * Polygon integration (ethers.js v6) for certificate hash anchoring.
 * On-chain we store only keccak256(certificate_number) and the SHA-256 file hash — never personal data.
 *
 * Local development: run `npm run chain` (Hardhat node on :8545). The contract is deployed automatically
 * the first time it is needed and its address is saved in src/config/CertificateRegistry.json.
 */
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');
const env = require('../config/env');

const artifactPath = path.join(__dirname, '../config/CertificateRegistry.json');
const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

let state = null; // { provider, signer, contract, address }
let initPromise = null;

function isConfigured() {
  return !!(env.chain.enabled && env.chain.privateKey && env.chain.rpcUrl);
}

/** Saved addresses are kept per chainId so localhost and testnet never mix. */
function savedAddress(chainId) {
  return env.chain.contractAddress || artifact.deployments?.[chainId] || null;
}
function saveAddress(chainId, address) {
  artifact.deployments = { ...(artifact.deployments || {}), [chainId]: address };
  fs.writeFileSync(artifactPath, JSON.stringify(artifact, null, 2));
}

async function init() {
  if (!isConfigured()) throw new Error('Blockchain not configured');
  const provider = new ethers.JsonRpcProvider(env.chain.rpcUrl, undefined, { staticNetwork: true });
  const net = await Promise.race([
    provider.getNetwork(),
    new Promise((_, rej) => setTimeout(() => rej(new Error(`Blockchain node not reachable at ${env.chain.rpcUrl}`)), 4000)),
  ]);
  const chainId = String(net.chainId);
  const signer = new ethers.NonceManager(new ethers.Wallet(env.chain.privateKey, provider));

  let address = savedAddress(chainId);
  const hasCode = address ? (await provider.getCode(address)) !== '0x' : false;
  if (!hasCode) {
    // Auto-deploy only on a local development chain (31337 = Hardhat). Real networks use `npm run chain:deploy`.
    if (chainId !== '31337') throw new Error(`No CertificateRegistry at ${address || '(none)'} on chain ${chainId}. Run npm run chain:deploy`);
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
    const c = await factory.deploy();
    await c.waitForDeployment();
    address = await c.getAddress();
    saveAddress(chainId, address);
    console.log(`[blockchain] CertificateRegistry auto-deployed on local chain at ${address}`);
    // A restarted local chain is empty: queue existing certificates to be anchored again
    setTimeout(async () => {
      try {
        const { query } = require('../config/db');
        const r = await query("UPDATE certificates SET chain_status='pending', tx_hash=NULL, block_number=NULL WHERE chain_network='localhost' OR chain_status IN ('failed','disabled')");
        if (r.affectedRows) {
          const n = await require('./certificates').anchorPending(500);
          console.log(`[blockchain] re-anchored ${n} certificate(s) on the fresh local chain`);
        }
      } catch (e) { console.warn('[blockchain] re-anchor skipped:', e.message); }
    }, 500);
  }
  const contract = new ethers.Contract(address, artifact.abi, signer);
  return { provider, signer, contract, address, chainId };
}

async function getState() {
  if (state) return state;
  if (!initPromise) initPromise = init().then((s) => (state = s)).finally(() => { initPromise = null; });
  return initPromise;
}

/** Run a write; on a nonce error resync with the chain and retry once. */
async function send(fn) {
  const s = await getState();
  try { return await fn(s.contract); } catch (e) {
    if (/nonce/i.test(e.message || '')) { s.signer.reset(); return fn(s.contract); }
    if (/ECONNREFUSED|network|not reachable/i.test(e.message || '')) state = null; // reconnect next time
    throw e;
  }
}

const certKey = (certNumber) => ethers.keccak256(ethers.toUtf8Bytes(certNumber));
const toBytes32 = (hex) => '0x' + hex.replace(/^0x/, '');

/** Anchor a certificate. Returns {txHash, blockNumber}. Throws on failure. */
async function anchorCertificate(certNumber, fileHashHex) {
  const tx = await send((c) => c.issue(certKey(certNumber), toBytes32(fileHashHex)));
  const receipt = await tx.wait(1);
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

async function revokeCertificate(certNumber, reason) {
  const tx = await send((c) => c.revoke(certKey(certNumber), reason || 'Revoked'));
  const receipt = await tx.wait(1);
  return { txHash: receipt.hash };
}

/** Read the on-chain record. Returns null when the chain is not configured. */
async function getRecord(certNumber) {
  if (!isConfigured()) return null;
  const s = await getState();
  const [exists, fileHash, issuedAt, revokedAt, issuer] = await s.contract.getRecord(certKey(certNumber));
  return {
    exists,
    fileHash: fileHash.replace(/^0x/, ''),
    issuedAt: Number(issuedAt) ? new Date(Number(issuedAt) * 1000).toISOString() : null,
    revokedAt: Number(revokedAt) ? new Date(Number(revokedAt) * 1000).toISOString() : null,
    issuer,
  };
}

/** Health info for /api/health and the admin UI. */
async function status() {
  if (!isConfigured()) return { enabled: false, network: env.chain.network };
  try {
    const s = await getState();
    const block = await s.provider.getBlockNumber();
    const total = await s.contract.totalIssued();
    return { enabled: true, connected: true, network: env.chain.network, chainId: s.chainId, contract: s.address, block, certificatesOnChain: Number(total) };
  } catch (e) {
    return { enabled: true, connected: false, network: env.chain.network, error: e.shortMessage || e.message };
  }
}

const txUrl = (hash) => (hash && env.chain.network !== 'localhost' ? `${env.chain.explorerUrl}/tx/${hash}` : null);

module.exports = { isConfigured, anchorCertificate, revokeCertificate, getRecord, status, txUrl, certKey };
