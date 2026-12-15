// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// Emits reproducible landmarks. Finality is observed off-chain via QMS RPC.
contract FinalityProbe {
    error WrongNetwork();
    uint256 public count;
    event Sample(uint256 indexed id, address indexed sender, uint256 height, bytes32 parent);
    constructor() {
        if (block.chainid != 19480) revert WrongNetwork();
        sample();
    }
    function sample() public {
        emit Sample(++count, msg.sender, block.number, blockhash(block.number - 1));
    }
}
