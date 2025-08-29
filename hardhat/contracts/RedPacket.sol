// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title RedPacket
 * @dev 链上红包系统智能合约
 */
contract RedPacket {
    
    // 红包结构体
    struct Packet {
        address creator;        // 发红包的人
        uint256 totalAmount;   // 总金额 (wei)
        uint256 count;         // 红包个数
        uint256 remaining;     // 剩余个数  
        uint256 createdAt;     // 创建时间戳
        bool exists;           // 是否存在
        string message;        // 红包祝福语
    }
    
    // 状态变量
    mapping(uint256 => Packet) public packets;                          // packetId => Packet
    mapping(uint256 => mapping(address => bool)) public claimed;        // packetId => address => claimed
    mapping(uint256 => mapping(address => uint256)) public claimAmounts; // packetId => address => amount
    mapping(uint256 => address[]) public claimers;                     // packetId => claimers list
    mapping(address => uint256[]) public userPackets;                  // user => created packet IDs
    mapping(address => uint256[]) public userClaimed;                  // user => claimed packet IDs
    
    uint256 public nextPacketId = 1;                                   // 下一个红包ID
    uint256 public totalPacketsCreated = 0;                           // 总创建红包数
    uint256 public totalAmountDistributed = 0;                        // 总分发金额
    
    // 事件定义
    event PacketCreated(
        uint256 indexed packetId, 
        address indexed creator, 
        uint256 totalAmount, 
        uint256 count,
        string message
    );
    
    event PacketClaimed(
        uint256 indexed packetId, 
        address indexed claimer, 
        uint256 amount,
        uint256 remaining
    );
    
    event PacketEmpty(uint256 indexed packetId);
    
    event AlreadyClaimed(uint256 indexed packetId, address indexed claimer);
    
    // 修饰符
    modifier validPacket(uint256 _packetId) {
        require(packets[_packetId].exists, "Packet does not exist");
        _;
    }
    
    modifier hasRemaining(uint256 _packetId) {
        require(packets[_packetId].remaining > 0, "No more packets available");
        _;
    }
    
    modifier notClaimed(uint256 _packetId, address _user) {
        require(!claimed[_packetId][_user], "Already claimed this packet");
        _;
    }
    
    /**
     * @dev 创建红包
     * @param _count 红包个数
     * @param _message 祝福语
     */
    function createPacket(uint256 _count, string memory _message) external payable returns (uint256) {
        require(msg.value > 0, "Amount must be greater than 0");
        require(_count > 0 && _count <= 100, "Invalid count (1-100)");
        require(bytes(_message).length <= 100, "Message too long (max 100 chars)");
        
        uint256 packetId = nextPacketId++;
        
        packets[packetId] = Packet({
            creator: msg.sender,
            totalAmount: msg.value,
            count: _count,
            remaining: _count,
            createdAt: block.timestamp,
            exists: true,
            message: _message
        });
        
        // 记录用户创建的红包
        userPackets[msg.sender].push(packetId);
        totalPacketsCreated++;
        
        emit PacketCreated(packetId, msg.sender, msg.value, _count, _message);
        
        return packetId;
    }
    
    /**
     * @dev 抢红包
     * @param _packetId 红包ID
     */
    function claimPacket(uint256 _packetId) 
        external 
        validPacket(_packetId) 
    {
        Packet storage packet = packets[_packetId];
        
        // 检查是否已抢完
        if (packet.remaining == 0) {
            emit PacketEmpty(_packetId);
            return;
        }
        
        // 检查是否已经抢过
        if (claimed[_packetId][msg.sender]) {
            emit AlreadyClaimed(_packetId, msg.sender);
            return;
        }
        
        // 不能抢自己发的红包
        require(packet.creator != msg.sender, "Cannot claim your own packet");
        
        // 计算红包金额 (随机算法)
        uint256 amount = calculateAmount(_packetId);
        
        // 更新状态
        claimed[_packetId][msg.sender] = true;
        claimAmounts[_packetId][msg.sender] = amount;
        claimers[_packetId].push(msg.sender);
        userClaimed[msg.sender].push(_packetId);
        packet.remaining--;
        totalAmountDistributed += amount;
        
        // 转账
        payable(msg.sender).transfer(amount);
        
        emit PacketClaimed(_packetId, msg.sender, amount, packet.remaining);
        
        // 检查是否抢完
        if (packet.remaining == 0) {
            emit PacketEmpty(_packetId);
        }
    }
    
    /**
     * @dev 计算红包金额 (简化版随机算法)
     * @param _packetId 红包ID
     * @return amount 红包金额
     */
    function calculateAmount(uint256 _packetId) internal view returns (uint256) {
        Packet memory packet = packets[_packetId];
        
        // 最后一个红包，把剩余的都给他
        if (packet.remaining == 1) {
            return packet.totalAmount - getTotalClaimedAmount(_packetId);
        }
        
        // 简单随机：基于区块哈希和地址生成伪随机数
        uint256 seed = uint256(keccak256(abi.encodePacked(
            block.timestamp,
            block.difficulty,
            msg.sender,
            _packetId
        )));
        
        // 计算平均金额
        uint256 avgAmount = packet.totalAmount / packet.count;
        
        // 随机范围: 0.1x ~ 2x 平均金额
        uint256 minAmount = avgAmount / 10;
        uint256 maxAmount = avgAmount * 2;
        
        uint256 randomAmount = minAmount + (seed % (maxAmount - minAmount + 1));
        
        // 确保不超过剩余金额
        uint256 claimedAmount = getTotalClaimedAmount(_packetId);
        uint256 remainingAmount = packet.totalAmount - claimedAmount;
        
        if (randomAmount > remainingAmount) {
            randomAmount = remainingAmount;
        }
        
        return randomAmount;
    }
    
    /**
     * @dev 获取红包已领取总金额
     * @param _packetId 红包ID
     * @return total 已领取总金额
     */
    function getTotalClaimedAmount(uint256 _packetId) internal view returns (uint256) {
        uint256 total = 0;
        address[] memory packetClaimers = claimers[_packetId];
        
        for (uint256 i = 0; i < packetClaimers.length; i++) {
            total += claimAmounts[_packetId][packetClaimers[i]];
        }
        
        return total;
    }
    
    /**
     * @dev 获取红包详细信息
     * @param _packetId 红包ID
     * @return creator 红包创建者
     * @return totalAmount 红包总金额
     * @return count 红包总数量
     * @return remaining 剩余数量
     * @return createdAt 创建时间
     * @return message 祝福语
     * @return claimedCount 已领取数量
     * @return claimedAmount 已领取金额
     */
    function getPacketInfo(uint256 _packetId) external view validPacket(_packetId) returns (
        address creator,
        uint256 totalAmount,
        uint256 count,
        uint256 remaining,
        uint256 createdAt,
        string memory message,
        uint256 claimedCount,
        uint256 claimedAmount
    ) {
        Packet memory packet = packets[_packetId];
        
        return (
            packet.creator,
            packet.totalAmount,
            packet.count,
            packet.remaining,
            packet.createdAt,
            packet.message,
            claimers[_packetId].length,
            getTotalClaimedAmount(_packetId)
        );
    }
    
    /**
     * @dev 获取红包领取者列表和金额
     * @param _packetId 红包ID
     * @return claimersList 领取者地址列表
     * @return amounts 对应的领取金额
     */
    function getPacketClaimers(uint256 _packetId) external view validPacket(_packetId) returns (
        address[] memory claimersList,
        uint256[] memory amounts
    ) {
        address[] memory packetClaimers = claimers[_packetId];
        uint256[] memory claimAmountsList = new uint256[](packetClaimers.length);
        
        for (uint256 i = 0; i < packetClaimers.length; i++) {
            claimAmountsList[i] = claimAmounts[_packetId][packetClaimers[i]];
        }
        
        return (packetClaimers, claimAmountsList);
    }
    
    /**
     * @dev 获取用户创建的红包列表
     * @param _user 用户地址
     * @return packetIds 红包ID列表
     */
    function getUserCreatedPackets(address _user) external view returns (uint256[] memory) {
        return userPackets[_user];
    }
    
    /**
     * @dev 获取用户领取的红包列表
     * @param _user 用户地址  
     * @return packetIds 红包ID列表
     */
    function getUserClaimedPackets(address _user) external view returns (uint256[] memory) {
        return userClaimed[_user];
    }
    
    /**
     * @dev 检查用户是否可以抢该红包
     * @param _packetId 红包ID
     * @param _user 用户地址
     * @return canClaim 是否可以抢
     * @return reason 原因代码 (0=可以抢, 1=不存在, 2=已抢完, 3=已抢过, 4=自己的红包)
     */
    function canUserClaim(uint256 _packetId, address _user) external view returns (bool canClaim, uint8 reason) {
        if (!packets[_packetId].exists) {
            return (false, 1); // 红包不存在
        }
        
        if (packets[_packetId].remaining == 0) {
            return (false, 2); // 已抢完
        }
        
        if (claimed[_packetId][_user]) {
            return (false, 3); // 已抢过
        }
        
        if (packets[_packetId].creator == _user) {
            return (false, 4); // 自己的红包
        }
        
        return (true, 0); // 可以抢
    }
    
    /**
     * @dev 获取合约统计信息
     */
    function getContractStats() external view returns (
        uint256 totalPackets,
        uint256 totalAmount,
        uint256 nextId
    ) {
        return (totalPacketsCreated, totalAmountDistributed, nextPacketId);
    }
    
    /**
     * @dev 紧急情况下的合约暂停功能 (可选)
     */
    bool public paused = false;
    address public owner;
    
    constructor() {
        owner = msg.sender;
    }
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }
    
    modifier whenNotPaused() {
        require(!paused, "Contract is paused");
        _;
    }
    
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
    }
}