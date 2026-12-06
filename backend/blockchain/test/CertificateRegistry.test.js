const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('CertificateRegistry', () => {
  it('issues, verifies and revokes a certificate', async () => {
    const [owner, stranger] = await ethers.getSigners();
    const R = await ethers.getContractFactory('CertificateRegistry');
    const reg = await R.deploy();

    const key = ethers.keccak256(ethers.toUtf8Bytes('PSF-CERT-2026-000001'));
    const hash = '0x' + 'ab'.repeat(32);

    await reg.issue(key, hash);
    expect(await reg.verify(key, hash)).to.equal(true);
    expect(await reg.verify(key, '0x' + 'cd'.repeat(32))).to.equal(false);

    await expect(reg.connect(stranger).issue(key, hash)).to.be.revertedWith('Not an authorised issuer');
    await expect(reg.issue(key, hash)).to.be.revertedWith('Already issued');

    await reg.revoke(key, 'Issued in error');
    expect(await reg.verify(key, hash)).to.equal(false);
  });
});
