// ========== Hardhat 合约部署脚本 ==========
// 这个脚本负责将智能合约部署到区块链网络上

// 导入 Hardhat 运行时环境 - 提供 ethers.js 和其他工具
const hre = require("hardhat");
// 导入 Node.js 文件系统模块 - 用于保存 ABI 文件
const fs = require("fs");

/**
 * 主部署函数
 * 执行合约编译、部署、验证等完整流程
 */
async function main() {
  console.log("部署 SimpleStorage 合约...");

  // ========== 第一步：获取合约工厂 ==========
  // getContractFactory 会：
  // 1. 编译合约源代码 (如果需要)
  // 2. 返回一个工厂对象，用于创建合约实例
  const SimpleStorage = await hre.ethers.getContractFactory("SimpleStorage");
  console.log("获取合约工厂完成");
  
  // ========== 第二步：部署合约 ==========
  // deploy() 会：
  // 1. 创建部署交易
  // 2. 发送交易到区块链
  // 3. 返回合约实例（此时交易可能还未被确认）
  console.log("开始部署合约");
  const simpleStorage = await SimpleStorage.deploy();
  console.log("部署合约完成");
  // 注意：这里没有传递构造函数参数，因为我们的合约构造函数不需要参数

  // ========== 第三步：等待部署确认 ==========
  // 先获取交易哈希
  const deployTx = simpleStorage.deploymentTransaction();
  console.log(`部署交易哈希: ${deployTx.hash}`);
  console.log(`可以在Etherscan查看: https://sepolia.etherscan.io/tx/${deployTx.hash}`);
  
  // waitForDeployment() 会等待交易被矿工确认并包含在区块中
  // 只有确认后，合约地址才会被分配
  console.log("等待交易确认，这可能需要几分钟...");
  await simpleStorage.waitForDeployment();
  
  // ========== 第四步：获取合约地址 ==========
  // 部署成功后，获取合约在区块链上的地址
  const contractAddress = await simpleStorage.getAddress();
  console.log(`SimpleStorage 已部署到: ${contractAddress}`);
  // 这个地址是永久的，前端需要使用这个地址来与合约交互

  // ========== 第五步：导出 ABI 文件 ==========
  // ABI (Application Binary Interface) 是合约的接口描述
  // 前端需要 ABI 来知道合约有哪些函数以及如何调用它们
  const abi = SimpleStorage.interface.format('json');
  
  // 将 ABI 保存为 JSON 文件，方便前端应用导入
  fs.writeFileSync(
    'SimpleStorage-abi.json',    // 文件名
    JSON.stringify(abi, null, 2) // 格式化的 JSON 字符串（2空格缩进）
  );

  console.log("部署完成，ABI 文件已保存为 SimpleStorage-abi.json");
  console.log("前端可以使用这个地址和 ABI 文件与合约交互");
}

// ========== 脚本执行入口 ==========
// 执行 main 函数，并处理成功/失败的情况
main()
  .then(() => {
    // 部署成功，正常退出程序
    console.log("部署脚本执行完毕");
    process.exit(0);  // 退出码 0 表示成功
  })
  .catch((error) => {
    // 部署失败，输出错误信息并异常退出
    console.error("部署过程中发生错误:");
    console.error(error);
    process.exit(1);  // 退出码 1 表示失败
  });