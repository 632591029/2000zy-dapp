// ========== Hardhat 配置文件 ==========
// 这个文件是 Hardhat 开发框架的核心配置，定义了编译、网络、部署等所有设置

// 导入 Hardhat 工具箱 - 包含编译、测试、部署等常用插件
require("@nomicfoundation/hardhat-toolbox");
// 导入 dotenv 用于加载环境变量（如私钥、API密钥等敏感信息）
require("dotenv").config();

// ========== 环境变量读取 ==========
// 从 .env 文件中读取敏感配置信息
const { MNEMONIC, INFURA_PROJECT_ID } = process.env;
// MNEMONIC: 钱包助记词（12个单词），用于生成私钥进行交易签名
// INFURA_PROJECT_ID: Infura节点服务的项目ID，用于连接以太坊网络

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  // ========== Solidity 编译器配置 ==========
  solidity: {
    version: "0.8.21",        // 指定 Solidity 编译器版本
    settings: {
      optimizer: {
        enabled: true,        // 启用代码优化器
        runs: 200,           // 优化运行次数 - 200次适合大多数情况
        // runs 越高，部署成本越高但运行成本越低
        // runs 越低，部署成本越低但运行成本越高
      },
      viaIR: true,           // 启用中间表示编译，解决stack too deep错误
    },
  },

  // ========== 网络配置 ==========
  // 定义可以部署和测试合约的不同网络环境
  networks: {
    // Hardhat 内置的本地测试网络
    hardhat: {
      // 默认配置即可，Hardhat 会自动创建20个测试账户
      // 每个账户都有10000个测试ETH
      // 这个网络完全在内存中运行，重启后数据会丢失
    },
    
    // 本地网络配置 - 连接到手动启动的 Hardhat 节点
    localhost: {
      url: "http://127.0.0.1:8545",  // 本地节点地址和端口
      // 使用命令 `npx hardhat node` 启动本地持久化节点
      // 适合需要持久化数据的本地开发和调试
    },
    
    // Sepolia 测试网配置 - 以太坊官方测试网
    sepolia: {
      url: `https://sepolia.infura.io/v3/${INFURA_PROJECT_ID}`,  // 通过 Infura 连接
      accounts: {
        mnemonic: MNEMONIC || "test test test test test test test test test test test junk"
        // 使用助记词导入钱包账户
        // 如果没有设置 MNEMONIC 环境变量，使用默认测试助记词
      },
      gasPrice: 20000000000,  // 20 Gwei (合理的测试网Gas价格)
      gasLimit: 6000000,      // Gas限制：6M (足够部署大多数合约)
      timeout: 120000,        // 超时时间：2分钟
      // Sepolia 是免费的测试网，可以从水龙头获取测试ETH
    },
  },

  // ========== 目录路径配置 ==========
  // 定义 Hardhat 项目的文件结构
  paths: {
    sources: "./contracts",     // 合约源代码目录
    tests: "./test",           // 测试文件目录
    cache: "./cache",          // 编译缓存目录 (可删除，会自动重建)
    artifacts: "./artifacts",   // 编译输出目录 (包含ABI和字节码)
  },
};