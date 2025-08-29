// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * 简化版红包合约 - 降低复杂度，保留核心功能
 */
contract SimpleRedPacket {
    
    // 红包结构体 - 存储红包基本信息
    struct RedPacket {
        address creator;      // 发红包的人
        uint256 totalAmount;  // 红包总金额
        uint256 remaining;    // 剩余金额
        string message;       // 祝福语
    }
    
    // 存储数据的地方
    mapping(uint256 => RedPacket) public packets;                    // 红包ID -> 红包信息
    mapping(uint256 => mapping(address => bool)) public claimed;     // 红包ID -> (用户 -> 是否已领取)
    uint256 public nextId = 1;                                       // 下一个红包ID
    
    // 核心事件
    event PacketCreated(uint256 id, address creator, uint256 amount, string message);
    event PacketClaimed(uint256 id, address claimer, uint256 amount);
    
    /**
     * 创建红包 - 发红包
     */
    function createPacket(string memory message) external payable returns (uint256) {
        require(msg.value > 0, "Need ETH");              // 必须发送ETH
        
        uint256 id = nextId++;                           // 生成新的红包ID
        packets[id] = RedPacket({                        // 保存红包信息
            creator: msg.sender,                         // 记录发红包的人
            totalAmount: msg.value,                      // 记录总金额
            remaining: msg.value,                        // 剩余金额=总金额
            message: message                             // 保存祝福语
        });
        
        emit PacketCreated(id, msg.sender, msg.value, message);  // 通知前端
        return id;                                       // 返回红包ID
    }
    
    /**
     * 抢红包 - 随机获得金额
     */
    function claimPacket(uint256 id) external {
        RedPacket storage packet = packets[id];          // 获取红包信息
        
        // 各种检查
        require(packet.creator != address(0), "Not exist");        // 红包必须存在
        require(packet.remaining > 0, "Empty");                    // 红包不能为空
        require(!claimed[id][msg.sender], "Already claimed");      // 不能重复抢
        require(packet.creator != msg.sender, "Can't claim own");  // 不能抢自己的
        
        // 随机计算能抢到多少钱 (10%-50%的剩余金额)
        uint256 randomPercent = (uint256(keccak256(abi.encodePacked(
            block.timestamp, msg.sender, id                // 用时间+地址+ID生成随机数
        ))) % 41) + 10;                                     // 取模得到10-50的随机数
        
        uint256 amount = packet.remaining * randomPercent / 100;   // 计算实际金额
        if (amount == 0) amount = 1;                               // 至少给1 wei
        
        // 更新记录
        claimed[id][msg.sender] = true;                   // 标记已领取
        packet.remaining -= amount;                       // 减少剩余金额
        
        // 转账给用户
        payable(msg.sender).transfer(amount);
        
        emit PacketClaimed(id, msg.sender, amount);       // 通知前端
    }
    
    /**
     * 查看红包信息 - 只读函数
     */
    function getPacket(uint256 id) external view returns (
        address creator,        // 发红包的人
        uint256 totalAmount,    // 红包总金额
        uint256 remaining,      // 剩余金额
        string memory message   // 祝福语
    ) {
        RedPacket memory packet = packets[id];                           // 从存储中读取
        return (packet.creator, packet.totalAmount, packet.remaining, packet.message);
    }
}