import React, { useState } from 'react';
import { ethers } from 'ethers';

interface Props {
  isConnected: boolean;
  address: string;
  filterType?: 'all' | 'transfers' | 'contracts' | 'eth-only';
}

interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  data: string;
  dataType: 'text' | 'contract' | 'hex' | 'raw';
  blockNumber: number;
  timestamp: number;
  txType: 'eth-transfer' | 'token-swap' | 'contract-call' | 'token-transfer' | 'nft-trade' | 'defi-interaction' | 'unknown';
  contractInfo?: {
    name?: string;
    type?: string;
    functionName?: string;
  };
}

const TransactionHistory: React.FC<Props> = ({ isConnected, address, filterType = 'all' }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // 知名合约地址映射
  const KNOWN_CONTRACTS: Record<string, { name: string; type: string }> = {
    // Uniswap V2
    '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D': { name: 'Uniswap V2 Router', type: 'DEX' },
    // Uniswap V3
    '0xE592427A0AEce92De3Edee1F18E0157C05861564': { name: 'Uniswap V3 Router', type: 'DEX' },
    '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45': { name: 'Uniswap V3 Router 2', type: 'DEX' },
    // 1inch 各版本
    '0x1111111254fb6c44bAC0beD2854e76F90643097d': { name: '1inch V4', type: 'DEX Aggregator' },
    '0x1111111254EEB25477B68fb85Ed929f73A960582': { name: '1inch V5', type: 'DEX Aggregator' },
    '0x111111125421cA6dc452d289314280a0f8842A65': { name: '1inch V3', type: 'DEX Aggregator' },
    // Matcha/0x Protocol
    '0xDef1C0ded9bec7F1a1670819833240f027b25EfF': { name: '0x Exchange Proxy', type: 'DEX Aggregator' },
    // Paraswap
    '0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57': { name: 'ParaSwap V5', type: 'DEX Aggregator' },
    '0x216b4b4ba9f3e719726886d34a177484278bfcae': { name: 'ParaSwap V4', type: 'DEX Aggregator' },
    // Kyber Network
    '0x9AAb3f75489902f3a48495025729a0AF77d4b11e': { name: 'KyberSwap', type: 'DEX Aggregator' },
    // SushiSwap
    '0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F': { name: 'SushiSwap Router', type: 'DEX' },
    // PancakeSwap
    '0x10ED43C718714eb63d5aA57B78B54704E256024E': { name: 'PancakeSwap Router', type: 'DEX' },
    // Curve Finance
    '0x99a58482BD75cbab83b27EC03CA68fF489b5788f': { name: 'Curve Router', type: 'DEX' },
    // Balancer
    '0xBA12222222228d8Ba445958a75a0704d566BF2C8': { name: 'Balancer Vault', type: 'DEX' },
    // 主要代币合约
    '0xdAC17F958D2ee523a2206206994597C13D831ec7': { name: 'Tether USDT', type: 'ERC20 Token' },
    '0xA0b86a33E6441b8f4C8aE19e8a1FFDD81f7E9FB': { name: 'USD Coin', type: 'ERC20 Token' },
    '0x6B175474E89094C44Da98b954EedeAC495271d0F': { name: 'Dai Stablecoin', type: 'ERC20 Token' },
    '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599': { name: 'Wrapped BTC', type: 'ERC20 Token' },
    '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2': { name: 'Wrapped Ether', type: 'ERC20 Token' },
    // 聚合器和MEV保护
    '0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD': { name: 'Universal Router', type: 'DEX Aggregator' },
    '0xEf1c6E67703c7BD7107eed8303Fbe6EC2554BF6B': { name: 'Universal Router', type: 'DEX Aggregator' },
    // DEX聚合器
    '0x6131B5fae19EA4f9D964eAc0408E4408b66337b5': { name: 'KyberDMM Router', type: 'DEX Aggregator' },
    '0x881D40237659C251811CEC9c364ef91dC08D300C': { name: 'Metamask Swap Router', type: 'DEX Aggregator' },
  };

  // 常见函数选择器映射
  const FUNCTION_SELECTORS: Record<string, string> = {
    // ERC20 标准函数
    '0xa9059cbb': 'transfer', // ERC20 transfer
    '0x23b872dd': 'transferFrom', // ERC20 transferFrom  
    '0x095ea7b3': 'approve', // 授权
    '0xa0712d68': 'mint', // 铸造
    // NFT 函数
    '0x42842e0e': 'safeTransferFrom', // NFT转移
    // Uniswap V2/V3 函数
    '0x38ed1739': 'swapExactTokensForTokens', // 精确输入代币交换
    '0x7ff36ab5': 'swapExactETHForTokens', // ETH换代币
    '0x18cbafe5': 'swapExactTokensForETH', // 代币换ETH
    '0xfb3bdb41': 'swapETHForExactTokens', // ETH换精确代币
    '0x8803dbee': 'swapTokensForExactTokens', // 代币换精确代币
    '0x02751cec': 'removeLiquidityETH', // 移除ETH流动性
    '0xbaa2abde': 'removeLiquidity', // 移除流动性
    '0xf305d719': 'addLiquidityETH', // 添加ETH流动性
    '0xe8e33700': 'addLiquidity', // 添加流动性
    // 1inch 聚合器函数
    '0x7c0252': 'swap', // 1inch swap
    '0x2e95b6c8': 'unoswap', // 1inch unoswap
    '0x0502b1c5': 'uniswapV3Swap', // 1inch V3 swap
    // 0x/Matcha 函数
    '0xd9627aa4': 'sellToUniswap', // 0x sell to uniswap
    '0x415565b0': 'fillRfqOrder', // 0x RFQ order
    '0x3598d8ab': 'transformERC20', // 0x transform
    // ParaSwap 函数
    '0x54e3f31b': 'multiSwap', // ParaSwap multiSwap
    '0x935fb84b': 'megaSwap', // ParaSwap megaSwap
    '0xda8567c8': 'simpleSwap', // ParaSwap simpleSwap
    // 通用函数
    '0x128acb08': 'deposit', // 存款
    '0x2e1a7d4d': 'withdraw', // 提款
    '0x1249c58b': 'mint', // 铸造
    '0x40c10f19': 'mint', // 铸造 (带参数)
  };

  // 分析交易类型 - 简化实用版本
  const analyzeTransactionType = (tx: any): { 
    txType: Transaction['txType']; 
    contractInfo?: Transaction['contractInfo'];
    dataText: string;
    dataType: 'text' | 'contract' | 'hex' | 'raw';
  } => {
    const hasValue = parseFloat(ethers.formatEther(tx.value || 0)) > 0;
    const hasData = tx.data && tx.data !== '0x';
    const toAddress = tx.to?.toLowerCase();
    
    // 1. 纯ETH转账（最常见）
    if (hasValue && !hasData) {
      return {
        txType: 'eth-transfer',
        dataText: '',
        dataType: 'raw'
      };
    }

    // 2. 有数据的交易
    if (hasData) {
      const functionSelector = tx.data.slice(0, 10);
      const contractInfo = toAddress ? KNOWN_CONTRACTS[toAddress] : undefined;
      const functionName = FUNCTION_SELECTORS[functionSelector];
      
      // 2.1 知名DEX/聚合器 - 肯定是交换
      if (contractInfo?.type === 'DEX' || contractInfo?.type === 'DEX Aggregator') {
        return {
          txType: 'token-swap',
          contractInfo: {
            name: contractInfo.name,
            type: contractInfo.type,
            functionName: functionName
          },
          dataText: `代币兑换 - ${contractInfo.name}`,
          dataType: 'contract'
        };
      }

      // 2.2 识别交换函数（即使是未知合约）
      const isSwapFunction = functionName && (
        functionName.toLowerCase().includes('swap') ||
        functionName.toLowerCase().includes('exchange') ||
        functionSelector === '0x38ed1739' || // swapExactTokensForTokens
        functionSelector === '0x7ff36ab5' || // swapExactETHForTokens  
        functionSelector === '0x18cbafe5'    // swapExactTokensForETH
      );
      
      if (isSwapFunction) {
        return {
          txType: 'token-swap',
          contractInfo: {
            name: contractInfo?.name || '交换协议',
            type: 'DEX',
            functionName: functionName
          },
          dataText: `代币兑换 - ${functionName}`,
          dataType: 'contract'
        };
      }

      // 2.3 ERC20代币转账
      if (functionSelector === '0xa9059cbb' || functionSelector === '0x23b872dd') {
        return {
          txType: 'token-transfer',
          contractInfo: {
            name: contractInfo?.name || '代币合约',
            type: 'ERC20 Token',
            functionName: functionName
          },
          dataText: `代币转账`,
          dataType: 'contract'
        };
      }

      // 2.4 ETH转账 + 留言（只有在确实有data的情况下）
      if (hasValue && !contractInfo && hasData) {
        // 尝试解析留言
        try {
          const decoded = ethers.toUtf8String(tx.data);
          if (/^[\x20-\x7E\s]*$/.test(decoded) && decoded.length < 100) {
            return {
              txType: 'eth-transfer',
              dataText: decoded,
              dataType: 'text'
            };
          }
        } catch {}
        
        return {
          txType: 'eth-transfer',
          dataText: '包含附加数据',
          dataType: 'hex'
        };
      }

      // 2.5 其他合约交互
      return {
        txType: 'contract-call',
        contractInfo: {
          name: contractInfo?.name || '智能合约',
          type: contractInfo?.type || 'Contract',
          functionName: functionName
        },
        dataText: contractInfo?.name || `合约交互 ${functionSelector}`,
        dataType: 'contract'
      };
    }

    // 3. 异常情况
    return {
      txType: 'unknown',
      dataText: '未知交易',
      dataType: 'raw'
    };
  };

  const fetchTransactions = async () => {
    if (!isConnected || !address) {
      setError('请先连接钱包');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      // 检查当前网络，选择对应的查询方式
      const provider = new ethers.BrowserProvider(window.ethereum as any);
      const network = await provider.getNetwork();
      const chainId = network.chainId.toString();

      let transactions: Transaction[] = [];

      if (chainId === '31337') {
        // 本地网络：使用 ethers.js 遍历区块
        transactions = await fetchLocalTransactions(provider);
      } else {
        // 主网/测试网：使用 Etherscan API
        transactions = await fetchEtherscanTransactions(chainId);
      }

      // 按区块号降序排序
      transactions.sort((a, b) => b.blockNumber - a.blockNumber);
      
      // 根据filterType过滤交易
      const filteredTransactions = transactions.filter(tx => {
        if (filterType === 'transfers') {
          // 只显示有ETH转账的交易（包括合约发的红包）
          return parseFloat(tx.value) > 0;
        } else if (filterType === 'contracts') {
          // 只显示纯合约调用（没有转账金额的）
          return parseFloat(tx.value) === 0 && tx.data;
        } else if (filterType === 'eth-only') {
          // 只显示纯ETH转账（有转账金额但没有附加数据）
          return parseFloat(tx.value) > 0 && !tx.data;
        }
        return true; // 'all' 显示所有
      });
      
      setTransactions(filteredTransactions);
    } catch (err: any) {
      setError(err.message || '获取交易历史失败');
    }

    setIsLoading(false);
  };

  // 本地网络查询方法
  const fetchLocalTransactions = async (provider: ethers.BrowserProvider): Promise<Transaction[]> => {
    const latestBlock = await provider.getBlockNumber();
    const transactions: Transaction[] = [];

    // 查询最近20个区块
    for (let i = Math.max(0, latestBlock - 19); i <= latestBlock; i++) {
      const block = await provider.getBlock(i, true);
      if (block && block.transactions) {
        for (const txHash of block.transactions) {
          const tx = await provider.getTransaction(txHash as string);
          if (tx && (
            tx.from?.toLowerCase() === address.toLowerCase() || 
            tx.to?.toLowerCase() === address.toLowerCase()
          )) {
            const analysis = analyzeTransactionType(tx);

            transactions.push({
              hash: tx.hash,
              from: tx.from || '',
              to: tx.to || '',
              value: ethers.formatEther(tx.value || 0),
              data: analysis.dataText,
              dataType: analysis.dataType,
              blockNumber: i,
              timestamp: block.timestamp || 0,
              txType: analysis.txType,
              contractInfo: analysis.contractInfo
            });
          }
        }
      }
    }
    return transactions;
  };

  // Etherscan API 查询方法
  const fetchEtherscanTransactions = async (chainId: string): Promise<Transaction[]> => {
    // 根据网络选择 Etherscan API 端点
    let apiUrl = '';
    let apiKey = 'S72KBJTGH69EV19136V9NMYART1GQQ1HPP'; // 请替换为你的 Etherscan API Key
    
    switch (chainId) {
      case '1': // 主网
        apiUrl = 'https://api.etherscan.io/api';
        break;
      case '11155111': // Sepolia 测试网
        apiUrl = 'https://api-sepolia.etherscan.io/api';
        break;
      default:
        throw new Error('不支持的网络');
    }

    const response = await fetch(
      `${apiUrl}?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc&apikey=${apiKey}`
    );

    if (!response.ok) {
      throw new Error('Etherscan API 请求失败');
    }

    const data = await response.json();
    
    if (data.status !== '1') {
      throw new Error(data.message || 'Etherscan API 返回错误');
    }

    const transactions: Transaction[] = [];
    
    for (const tx of data.result) {
      // 使用统一的交易类型分析
      const txWithData = {
        ...tx,
        data: tx.input // Etherscan使用input字段
      };
      const analysis = analyzeTransactionType(txWithData);

      transactions.push({
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: ethers.formatEther(tx.value),
        data: analysis.dataText,
        dataType: analysis.dataType,
        blockNumber: parseInt(tx.blockNumber),
        timestamp: parseInt(tx.timeStamp),
        txType: analysis.txType,
        contractInfo: analysis.contractInfo
      });
    }

    return transactions;
  };

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <button
          className="btn btn-primary"
          onClick={fetchTransactions}
          disabled={!isConnected || isLoading}
        >
          {isLoading ? (
            <>
              <span className="loading-spinner" />
              查询中...
            </>
          ) : (
            '查询交易历史'
          )}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {transactions.length > 0 && (
        <div>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            marginBottom: '20px',
            paddingBottom: '10px',
            borderBottom: '2px solid #e9ecef'
          }}>
            <h3 style={{ margin: 0, color: '#2c3e50' }}>交易历史记录</h3>
            <div style={{ 
              background: '#e3f2fd',
              padding: '4px 12px',
              borderRadius: '16px',
              fontSize: '14px',
              color: '#1976d2'
            }}>
              共 {transactions.length} 条记录
            </div>
          </div>
          
          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {transactions.map((tx, index) => (
              <div key={tx.hash} style={{ 
                background: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
                border: '1px solid #e9ecef',
                borderRadius: '12px',
                padding: '20px',
                margin: '16px 0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}>
                {/* 头部：类型和状态 */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}>
                    <div style={{
                      background: 
                        tx.txType === 'eth-transfer' ? '#2196f3' :
                        tx.txType === 'token-swap' ? '#ff9800' :
                        tx.txType === 'token-transfer' ? '#4caf50' :
                        tx.txType === 'nft-trade' ? '#9c27b0' :
                        tx.txType === 'defi-interaction' ? '#ff5722' :
                        '#607d8b',
                      color: 'white',
                      borderRadius: '50%',
                      width: '32px',
                      height: '32px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '14px',
                      fontWeight: 'bold'
                    }}>
                      {tx.txType === 'eth-transfer' ? '💰' :
                       tx.txType === 'token-swap' ? '🔄' :
                       tx.txType === 'token-transfer' ? '🪙' :
                       tx.txType === 'nft-trade' ? '🎨' :
                       tx.txType === 'defi-interaction' ? '🏦' :
                       '📝'}
                    </div>
                    <div>
                      <div style={{ fontWeight: 'bold', color: '#2c3e50' }}>
                        {tx.txType === 'eth-transfer' ? '💎 ETH 转账' :
                         tx.txType === 'token-swap' ? '🔄 代币兑换' :
                         tx.txType === 'token-transfer' ? '🪙 代币转账' :
                         tx.txType === 'nft-trade' ? '🎨 NFT 交易' :
                         tx.txType === 'defi-interaction' ? '🏦 DeFi 交互' :
                         tx.txType === 'contract-call' ? '📝 合约调用' :
                         '❓ 未知交易'}
                      </div>
                      <div style={{ fontSize: '12px', color: '#6c757d' }}>
                        {new Date(tx.timestamp * 1000).toLocaleString()}
                        {tx.contractInfo && (
                          <span style={{ marginLeft: '8px', color: '#9c27b0' }}>
                            • {tx.contractInfo.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div style={{
                    background: '#e8f5e8',
                    color: '#2e7d32',
                    padding: '4px 12px',
                    borderRadius: '20px',
                    fontSize: '12px',
                    fontWeight: '500'
                  }}>
                    ✓ 已确认
                  </div>
                </div>

                {/* 转账信息 */}
                {parseFloat(tx.value) > 0 && (
                  <div style={{
                    background: '#fff3e0',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '16px',
                    border: '1px solid #ffcc02'
                  }}>
                    <div style={{ 
                      fontSize: '14px', 
                      color: '#e65100',
                      marginBottom: '6px' 
                    }}>
                      转账金额
                    </div>
                    <div style={{
                      fontSize: '20px',
                      color: '#e65100',
                      fontWeight: 'bold'
                    }}>
                      {tx.value} ETH
                    </div>
                  </div>
                )}

                {/* 附加数据 */}
                {tx.data && (
                  <div style={{
                    background: tx.dataType === 'contract' ? '#e3f2fd' : '#f8f9fa',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '16px',
                    border: tx.dataType === 'contract' ? '1px solid #1976d2' : 'none'
                  }}>
                    <div style={{ 
                      fontSize: '14px', 
                      color: '#6c757d',
                      marginBottom: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}>
                      {tx.dataType === 'contract' && '🔧'}
                      {tx.dataType === 'text' && '💬'}
                      {tx.dataType === 'hex' && '🔢'}
                      {tx.dataType === 'contract' ? '合约调用' : 
                       tx.dataType === 'text' ? '文本数据' : '附加数据'}
                    </div>
                    <div style={{
                      fontSize: '16px',
                      color: tx.dataType === 'contract' ? '#1976d2' : '#2c3e50',
                      fontWeight: '500',
                      lineHeight: '1.4',
                      wordBreak: 'break-word',
                      fontFamily: tx.dataType === 'hex' ? 'Monaco, monospace' : 'inherit'
                    }}>
                      {tx.dataType === 'text' ? `"${tx.data}"` : tx.data}
                    </div>
                  </div>
                )}

                {/* 地址信息 */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '16px',
                  fontSize: '14px',
                  marginBottom: '16px'
                }}>
                  <div>
                    <div style={{ color: '#6c757d', marginBottom: '4px' }}>发送方</div>
                    <div style={{ 
                      color: '#495057',
                      fontFamily: 'Monaco, monospace',
                      fontSize: '13px',
                      background: '#f1f3f4',
                      padding: '4px 8px',
                      borderRadius: '4px'
                    }}>
                      {tx.from.slice(0, 6)}...{tx.from.slice(-4)}
                    </div>
                  </div>
                  
                  <div>
                    <div style={{ color: '#6c757d', marginBottom: '4px' }}>接收方</div>
                    <div style={{ 
                      color: '#495057',
                      fontFamily: 'Monaco, monospace',
                      fontSize: '13px',
                      background: '#f1f3f4',
                      padding: '4px 8px',
                      borderRadius: '4px'
                    }}>
                      {tx.to ? `${tx.to.slice(0, 6)}...${tx.to.slice(-4)}` : '合约创建'}
                    </div>
                  </div>
                </div>

                {/* 底部信息 */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '12px',
                  borderTop: '1px solid #e9ecef'
                }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6c757d' }}>区块高度</div>
                    <div style={{ color: '#495057', fontWeight: '500' }}>
                      #{tx.blockNumber.toLocaleString()}
                    </div>
                  </div>
                  
                  <div style={{ 
                    fontFamily: 'Monaco, monospace',
                    fontSize: '12px',
                    color: '#007bff',
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                  onClick={() => navigator.clipboard.writeText(tx.hash)}
                  title="点击复制完整哈希"
                  >
                    {tx.hash.slice(0, 32)}...
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TransactionHistory;