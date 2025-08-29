// 合约配置中心 - 统一管理合约地址和ABI
import SimpleStorageArtifact from './SimpleStorage.json';
import RedPacketArtifact from './RedPacket.json';

export const CONTRACTS = {
  // 本地网络
  localhost: {
    SimpleStorage: {
      address: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
      abi: SimpleStorageArtifact.abi
    },
    RedPacket: {
      address: '0x5FbDB2315678afecb367f032d93F642f64180aa3', // 本地部署地址
      abi: RedPacketArtifact.abi
    }
  },
  // Sepolia 测试网 - 已部署
  sepolia: {
    SimpleStorage: {
      address: '0xb6b9e954604db7939781458D006934D4038f3479', // 已部署地址
      abi: SimpleStorageArtifact.abi
    },
    RedPacket: {
      address: '0x735e63c2183044C9fD2e9A5a2E7f413AEcfD17dF', // Sepolia部署地址
      abi: RedPacketArtifact.abi
    }
  },
  // 主网 - 生产环境使用
  mainnet: {
    SimpleStorage: {
      address: '', // 生产环境地址
      abi: SimpleStorageArtifact.abi
    },
    RedPacket: {
      address: '', // 生产环境地址
      abi: RedPacketArtifact.abi
    }
  }
};

// 网络ID映射
export const NETWORK_NAMES: Record<string, keyof typeof CONTRACTS> = {
  '31337': 'localhost',  // Hardhat 本地网络
  '11155111': 'sepolia', // Sepolia 测试网
  '1': 'mainnet'         // 以太坊主网
};

// 获取当前网络的合约配置
export function getContractConfig(chainId: string, contractName: keyof typeof CONTRACTS.localhost) {
  const networkName = NETWORK_NAMES[chainId] || 'localhost';
  const contractConfig = CONTRACTS[networkName][contractName];
  
  if (!contractConfig.address) {
    throw new Error(`合约 ${contractName} 在网络 ${networkName} 上未部署`);
  }
  
  return contractConfig;
}

// 导出 SimpleStorage 合约配置（向后兼容）
export const SimpleStorageABI = SimpleStorageArtifact.abi;

// 导出 RedPacket 合约配置
export const RedPacketABI = RedPacketArtifact.abi;

export default SimpleStorageArtifact.abi;