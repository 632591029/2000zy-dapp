const { ethers } = require("hardhat");

async function main() {
    console.log("开始部署红包合约...");

    // 获取部署账户
    const [deployer] = await ethers.getSigners();
    console.log("部署账户:", deployer.address);

    // 获取账户余额
    const balance = await ethers.provider.getBalance(deployer.address);
    console.log("账户余额:", ethers.formatEther(balance), "ETH");

    // 部署合约
    const RedPacket = await ethers.getContractFactory("RedPacket");
    const redPacket = await RedPacket.deploy();
    
    await redPacket.waitForDeployment();
    const contractAddress = await redPacket.getAddress();
    
    console.log("红包合约已部署到:", contractAddress);
    
    // 验证合约部署
    console.log("验证合约...");
    const owner = await redPacket.owner();
    const nextPacketId = await redPacket.nextPacketId();
    
    console.log("合约所有者:", owner);
    console.log("下一个红包ID:", nextPacketId.toString());
    
    // 更新前端配置提示
    console.log("\n📝 请更新前端配置:");
    console.log(`将以下地址复制到前端组件中:`);
    console.log(`const RED_PACKET_ADDRESS = "${contractAddress}";`);
    
    // 保存部署信息
    const fs = require('fs');
    const deploymentInfo = {
        network: hre.network.name,
        contractAddress: contractAddress,
        deployerAddress: deployer.address,
        deploymentTime: new Date().toISOString(),
        blockNumber: await ethers.provider.getBlockNumber()
    };
    
    fs.writeFileSync(
        'deployment-redpacket.json', 
        JSON.stringify(deploymentInfo, null, 2)
    );
    
    console.log("部署信息已保存到 deployment-redpacket.json");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });