// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract DRTestnetCollection is ERC721, Ownable {
    uint256 public immutable maximum;
    uint256 public editionCount;
    bool public locked;
    mapping(uint256 => string) public portraitCode;
    mapping(uint256 => string) private uris;
    mapping(bytes32 => bool) private usedCode;
    mapping(bytes32 => bool) private usedURI;
    constructor(uint256 limit) ERC721("Democrips & Rebloodicans Testnet", "DRTEST") Ownable(msg.sender) {
        require(block.chainid == 84532, "Base Sepolia only");
        require(limit > 0 && limit <= 10000, "Invalid limit");
        maximum = limit;
    }
    function configureEdition(string calldata code, string calldata uri) external onlyOwner {
        require(!locked && editionCount < maximum, "Configuration closed");
        require(bytes(code).length > 0 && bytes(uri).length > 7, "Empty edition");
        require(bytes7(bytes(uri)) == bytes7("ipfs://"), "IPFS required");
        bytes32 c = keccak256(bytes(code)); bytes32 u = keccak256(bytes(uri));
        require(!usedCode[c] && !usedURI[u], "Duplicate edition");
        usedCode[c] = true; usedURI[u] = true;
        uint256 id = ++editionCount; portraitCode[id] = code; uris[id] = uri;
    }
    function seal() external onlyOwner {
        require(!locked && editionCount > 0, "Cannot seal");
        locked = true;
    }
    function editionURI(uint256 id) external view returns (string memory) {
        require(id > 0 && id <= editionCount, "Unknown edition");
        return uris[id];
    }
    function mint(uint256 id) external {
        require(locked && id > 0 && id <= editionCount, "Unavailable");
        _safeMint(msg.sender, id);
    }
    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id); return uris[id];
    }
}
