// Hardhat — local blockchain node + Solidity tests for the CertificateRegistry contract.
//   npm run chain        → local Polygon-compatible chain on http://127.0.0.1:8545 (chainId 31337)
//   npm run chain:test   → contract unit tests
require('@nomicfoundation/hardhat-toolbox');

module.exports = {
  solidity: { version: '0.8.24', settings: { optimizer: { enabled: true, runs: 200 } } },
  paths: { sources: './blockchain/contracts', tests: './blockchain/test', cache: './blockchain/cache', artifacts: './blockchain/artifacts' },
  networks: { hardhat: { chainId: 31337 } },
};
