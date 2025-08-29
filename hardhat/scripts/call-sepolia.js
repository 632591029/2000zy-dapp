const { ethers } = require("hardhat");

async function main() {
    // 合约地址和ABI
    const contractAddress = "0xb6b9e954604db7939781458D006934D4038f3479";
    const SimpleStorage = await ethers.getContractFactory("SimpleStorage");
    
    // 连接到已部署的合约
    const simpleStorage = SimpleStorage.attach(contractAddress);
    
    console.log("调用 Sepolia 上的 SimpleStorage 合约...");
    console.log("合约地址:", contractAddress);
    
    // 调用存储数据的函数
    const testData = `测试数据 ${Date.now()}`;
    console.log("存储数据:", testData);
    
    try {
        const tx = await simpleStorage.storeData(testData);
        console.log("交易哈希:", tx.hash);
        
        // 等待交易确认
        console.log("等待交易确认...");
        const receipt = await tx.wait();
        console.log("交易已确认，区块号:", receipt.blockNumber);
        
        // 读取当前数据
        const currentData = await simpleStorage.getData();
        const currentCounter = await simpleStorage.getCounter();
        
        console.log("当前存储的数据:", currentData);
        console.log("当前计数器:", currentCounter.toString());
        
    } catch (error) {
        console.error("错误:", error);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });