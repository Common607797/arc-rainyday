// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract ArcRainyday {
    struct Box { address owner; string label; uint256 amount; uint256 unlock; bool withdrawn; uint256 at; }
    Box[] public boxes;
    mapping(address => uint256[]) private mineMap;
    event Locked(uint256 indexed id, address indexed owner, uint256 amount, uint256 unlock);
    event Unlocked(uint256 indexed id, uint256 amount);
    function lock(string calldata label, uint256 unlockDays) external payable returns (uint256 id) {
        require(msg.value > 0, "Zero");
        uint256 u = block.timestamp + unlockDays * 1 days;
        id = boxes.length;
        boxes.push(Box(msg.sender, label, msg.value, u, false, block.timestamp));
        mineMap[msg.sender].push(id);
        emit Locked(id, msg.sender, msg.value, u);
    }
    function topUp(uint256 id) external payable {
        Box storage b = boxes[id];
        require(b.owner == msg.sender && !b.withdrawn, "No");
        b.amount += msg.value;
    }
    function withdraw(uint256 id) external {
        Box storage b = boxes[id];
        require(b.owner == msg.sender && !b.withdrawn, "No");
        require(block.timestamp >= b.unlock, "Locked");
        b.withdrawn = true;
        (bool ok,) = payable(b.owner).call{value: b.amount}(""); require(ok, "fail");
        emit Unlocked(id, b.amount);
    }
    function matured(uint256 id) external view returns (bool) { return block.timestamp >= boxes[id].unlock; }
    function get(uint256 id) external view returns (Box memory) { return boxes[id]; }
    function getMine(address u) external view returns (uint256[] memory) { return mineMap[u]; }
    function total() external view returns (uint256) { return boxes.length; }
}
