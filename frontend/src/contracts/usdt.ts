// USDT 合约配置
export const USDT_CONTRACTS = {
  // 主网 USDT
  mainnet: {
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimals: 6,
    symbol: 'USDT'
  },
  // Sepolia 测试网 USDT
  sepolia: {
    address: '0x7169D38820dfd117C3FA1f22a697dBA58d90BA06',
    decimals: 6, 
    symbol: 'USDT'
  },
  // 本地测试用的模拟 USDT
  localhost: {
    address: '0x5FbDB2315678afecb367f032d93F642f64180aa3', // 部署的测试合约
    decimals: 6,
    symbol: 'MockUSDT'
  }
};

// 标准 ERC20 ABI，包含 Transfer 事件
export const USDT_ABI = [
  // 基础 ERC20 函数
  "function name() view returns (string)",
  "function symbol() view returns (string)", 
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function transferFrom(address from, address to, uint256 amount) returns (bool)",
  
  // Transfer 事件
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)"
];

// 网络映射
export const USDT_NETWORK_MAP: Record<string, keyof typeof USDT_CONTRACTS> = {
  '1': 'mainnet',
  '11155111': 'sepolia',
  '31337': 'localhost'
};

// 获取 USDT 合约配置
export function getUSDTConfig(chainId: string) {
  const network = USDT_NETWORK_MAP[chainId] || 'localhost';
  return USDT_CONTRACTS[network];
}

// 格式化 USDT 金额
export function formatUSDT(amount: string, decimals: number = 6): string {
  const value = BigInt(amount);
  const divisor = BigInt(10 ** decimals);
  const whole = value / divisor;
  const remainder = value % divisor;
  
  if (remainder === BigInt(0)) {
    return whole.toString();
  } else {
    const remainderStr = remainder.toString().padStart(decimals, '0');
    const trimmed = remainderStr.replace(/0+$/, '');
    return `${whole.toString()}.${trimmed}`;
  }
}

// 解析用户输入的 USDT 金额
export function parseUSDT(amount: string, decimals: number = 6): string {
  const [whole, decimal] = amount.split('.');
  const wholePart = BigInt(whole || '0');
  
  let decimalPart = '0';
  if (decimal) {
    decimalPart = decimal.padEnd(decimals, '0').slice(0, decimals);
  } else {
    decimalPart = '0'.repeat(decimals);
  }
  
  const result = wholePart * BigInt(10 ** decimals) + BigInt(decimalPart);
  return result.toString();
}