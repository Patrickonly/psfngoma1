// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title PSF Certificate Registry
 * @notice Stores tamper-evidence records for PSF training certificates.
 *         Only hashes go on-chain — never names or personal data.
 *
 *  certKey  = keccak256(certificate_number)       (lookup key, no PII)
 *  fileHash = SHA-256 of the final certificate PDF (digital fingerprint)
 */
contract CertificateRegistry {
    struct Record {
        bytes32 fileHash;
        uint64  issuedAt;
        uint64  revokedAt;
        address issuer;
        bool    exists;
    }

    address public owner;
    mapping(address => bool) public issuers;
    mapping(bytes32 => Record) private records;
    uint256 public totalIssued;

    event IssuerUpdated(address indexed issuer, bool allowed);
    event CertificateIssued(bytes32 indexed certKey, bytes32 fileHash, address indexed issuer, uint64 issuedAt);
    event CertificateRevoked(bytes32 indexed certKey, string reason, uint64 revokedAt);
    event OwnershipTransferred(address indexed from, address indexed to);

    modifier onlyOwner() { require(msg.sender == owner, "Not owner"); _; }
    modifier onlyIssuer() { require(issuers[msg.sender], "Not an authorised issuer"); _; }

    constructor() {
        owner = msg.sender;
        issuers[msg.sender] = true;
        emit IssuerUpdated(msg.sender, true);
    }

    function setIssuer(address issuer, bool allowed) external onlyOwner {
        issuers[issuer] = allowed;
        emit IssuerUpdated(issuer, allowed);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Zero address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function issue(bytes32 certKey, bytes32 fileHash) external onlyIssuer {
        require(!records[certKey].exists, "Already issued");
        require(fileHash != bytes32(0), "Empty hash");
        records[certKey] = Record(fileHash, uint64(block.timestamp), 0, msg.sender, true);
        totalIssued++;
        emit CertificateIssued(certKey, fileHash, msg.sender, uint64(block.timestamp));
    }

    function revoke(bytes32 certKey, string calldata reason) external onlyIssuer {
        Record storage r = records[certKey];
        require(r.exists, "Unknown certificate");
        require(r.revokedAt == 0, "Already revoked");
        r.revokedAt = uint64(block.timestamp);
        emit CertificateRevoked(certKey, reason, r.revokedAt);
    }

    function getRecord(bytes32 certKey)
        external view
        returns (bool exists, bytes32 fileHash, uint64 issuedAt, uint64 revokedAt, address issuer)
    {
        Record memory r = records[certKey];
        return (r.exists, r.fileHash, r.issuedAt, r.revokedAt, r.issuer);
    }

    /// @return true when the record exists, is not revoked and the hash matches.
    function verify(bytes32 certKey, bytes32 fileHash) external view returns (bool) {
        Record memory r = records[certKey];
        return r.exists && r.revokedAt == 0 && r.fileHash == fileHash;
    }
}
