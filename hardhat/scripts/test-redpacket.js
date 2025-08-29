const { ethers } = require("hardhat");

async function main() {
    const RED_PACKET_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
    
    console.log("测试红包合约...");
    console.log("合约地址:", RED_PACKET_ADDRESS);
    
    // 获取签名者
    const [signer] = await ethers.getSigners();
    console.log("测试账户:", signer.address);
    
    // 连接合约
    const RedPacket = await ethers.getContractFactory("RedPacket");
    const redPacket = RedPacket.attach(RED_PACKET_ADDRESS);
    
    try {
        // 检查合约状态
        const nextId = await redPacket.nextPacketId();
        console.log("下一个红包ID:", nextId.toString());
        
        const [totalPackets, totalAmount, _nextId] = await redPacket.getContractStats();
        console.log("合约统计:", {
            totalPackets: totalPackets.toString(),
            totalAmount: ethers.formatEther(totalAmount),
            nextId: _nextId.toString()
        });
        
        // 如果有红包，获取红包信息
        const currentId = Number(nextId) - 1;
        if (currentId > 0) {
            console.log("\n检查现有红包:");
            for (let i = 1; i <= currentId; i++) {
                try {
                    const info = await redPacket.getPacketInfo(i);
                    console.log(`红包 #${i}:`, {
                        creator: info[0],
                        totalAmount: ethers.formatEther(info[1]),
                        count: info[2].toString(),
                        remaining: info[3].toString(),
                        message: info[5],
                        claimedCount: info[6].toString()
                    });
                } catch (err) {
                    console.log(`红包 #${i}: 不存在或错误`);
                }
            }
        } else {
            console.log("还没有红包被创建");
            
            // 创建一个测试红包
            console.log("\n创建测试红包...");
            const tx = await redPacket.createPacket(
                3, // 3个红包
                "测试红包祝福语", 
                { value: ethers.parseEther("0.01") } // 0.01 ETH
            );
            
            console.log("交易哈希:", tx.hash);
            const receipt = await tx.wait();
            console.log("交易确认，区块:", receipt.blockNumber);
            
            // 检查事件
            const events = receipt.logs;
            console.log("事件数量:", events.length);
            
            // 重新检查状态
            const newNextId = await redPacket.nextPacketId();
            console.log("新的下一个ID:", newNextId.toString());
        }
        
    } catch (error) {
        console.error("测试失败:", error.message);
    }
}

main().catch(console.error);