// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * 数据上链合约 - 存储和读取用户数据
 * 核心功能：写入数据（消耗gas）、读取数据（免费）、记录操作日志
 */
contract SimpleStorage {
    // 状态变量：存储在区块链上的数据
    string private storedData;  // 主数据存储
    uint256 private counter;    // 操作计数器
    
    // 事件：记录每次数据变更的日志
    // indexed 让前端可以按发送者地址过滤日志
    event DataStored(address indexed sender, string data, uint256 timestamp, uint256 counter);
    
    // 构造函数：合约部署时执行一次，设置初始状态
    constructor() {
        storedData = "Welcome to blockchain data storage! This is initial content.";
        counter = 0;
    }
    
    /**
     * 存储数据 - 写操作，需要消耗 Gas
     * 执行：覆盖原数据 → 计数器+1 → 发出日志事件
     */
    function storeData(string memory _data) public {
        storedData = _data;
        counter++;
        emit DataStored(msg.sender, _data, block.timestamp, counter);
    }
    
    /**
     * 读取数据 - 只读操作，不消耗 Gas
     * 返回：当前存储的字符串内容
     */
    function getData() public view returns (string memory) {
        return storedData;
    }
    
    /**
     * 获取操作次数 - 只读操作，不消耗 Gas  
     * 返回：数据被修改的总次数
     */
    function getCounter() public view returns (uint256) {
        return counter;
    }
}