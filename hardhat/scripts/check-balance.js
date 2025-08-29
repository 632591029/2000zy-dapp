const hre = require("hardhat");

async function main() {
  console.log("检查账户状态...");
  
  try {
    // 获取钱包
    const [deployer] = await hre.ethers.getSigners();
    const address = await deployer.getAddress();
    
    console.log("钱包地址:", address);
    
    // 检查余额
    const balance = await deployer.provider.getBalance(address);
    const balanceInEth = hre.ethers.formatEther(balance);
    
    console.log("账户余额:", balanceInEth, "ETH");
    
    // 检查网络
    const network = await deployer.provider.getNetwork();
    console.log("网络信息:", network.name, "Chain ID:", network.chainId.toString());
    
    // 检查当前Gas价格
    const feeData = await deployer.provider.getFeeData();
    console.log("当前Gas价格:", hre.ethers.formatUnits(feeData.gasPrice, 'gwei'), "Gwei");
    
    if (parseFloat(balanceInEth) < 0.01) {
      console.log("⚠️  余额不足！请从水龙头获取测试ETH:");
      console.log("Sepolia水龙头: https://sepoliafaucet.com/");
      console.log("或者: https://sepolia-faucet.pk910.de/");
    }
    
  } catch (error) {
    console.error("检查失败:", error.message);
  }
}

main();