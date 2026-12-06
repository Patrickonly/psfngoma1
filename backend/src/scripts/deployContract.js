// Deploys CertificateRegistry to the configured chain (Polygon Amoy / mainnet / local) — no Hardhat needed.
//   npm run chain:deploy     uses POLYGON_RPC_URL + BLOCKCHAIN_PRIVATE_KEY from .env
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');
const env = require('../config/env');
const artifactPath = path.join(__dirname, '../config/CertificateRegistry.json');
const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

(async () => {
  if (!env.chain.privateKey) throw new Error('Set BLOCKCHAIN_PRIVATE_KEY in .env (a wallet funded with POL for gas)');
  const provider = new ethers.JsonRpcProvider(env.chain.rpcUrl);
  const wallet = new ethers.Wallet(env.chain.privateKey, provider);
  const { chainId } = await provider.getNetwork();
  const bal = await provider.getBalance(wallet.address);
  console.log(`Deployer ${wallet.address} · balance ${ethers.formatEther(bal)} POL · chainId ${chainId}`);
  const c = await new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet).deploy();
  await c.waitForDeployment();
  const address = await c.getAddress();
  artifact.deployments = { ...(artifact.deployments || {}), [String(chainId)]: address };
  fs.writeFileSync(artifactPath, JSON.stringify(artifact, null, 2));
  console.log(`✔ CertificateRegistry deployed at ${address}`);
  if (String(chainId) !== '31337') console.log(`  ${env.chain.explorerUrl}/address/${address}`);
  console.log('➡ Optional: set CERT_CONTRACT_ADDRESS=' + address + ' in .env');
})().catch((e) => { console.error('✖', e.shortMessage || e.message); process.exit(1); });
