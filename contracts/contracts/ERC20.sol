// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

// ERC20 积分代币合约
contract LotteryToken is ERC20 {
    mapping(address => bool) public hasClaimed;
    constructor() ERC20("Lottery Token", "LTT") {
        // 初始发行100万代币给管理员
        _mint(msg.sender, 1000000 * 10 ** decimals());
    }
    // 点击领取1000个代币，每个账户只能领取一次
    function claimTokens() external {
        require(!hasClaimed[msg.sender], "Each account can only claim tokens once");
        _mint(msg.sender, 1000 * 10 ** decimals());
        hasClaimed[msg.sender] = true;
    }
}