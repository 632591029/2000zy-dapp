import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

interface Props {
  isConnected: boolean;
  address: string;
}

// Sepolia 测试网 USDT 合约地址 (可选两个)
const USDT_ADDRESSES = {
  // Circle USDC (更常用的测试币)
  USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
  // 另一个测试 USDT  
  USDT_ALT: '0xaA8E23Fb1079EA71e0a56F48a2aA51851D8433D0',
  // 官方 USDT 测试版
  USDT_OFFICIAL: '0x7169D38820dfd117C3FA1f22a697dBA58d90BA06'
};

// 使用你提供的地址
const USDT_ADDRESS = USDT_ADDRESSES.USDT_ALT;

// ERC20 标准 ABI
const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const USDTTransfer: React.FC<Props> = ({ isConnected, address }) => {
  const [balance, setBalance] = useState<string>('0');
  const [recipient, setRecipient] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [ethBalance, setEthBalance] = useState<string>('0');
  const [transfers, setTransfers] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // 获取余额和启动监听
  useEffect(() => {
    if (isConnected && address) {
      fetchBalances();
      startListening();
    }
    return () => stopListening();
  }, [isConnected, address]);

  const fetchBalances = async () => {
    try {
      if (!window.ethereum) return;
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(USDT_ADDRESS, ERC20_ABI, provider);
      
      // 获取 USDT 余额
      const usdtBalance = await contract.balanceOf(address);
      const decimals = await contract.decimals();
      setBalance(ethers.formatUnits(usdtBalance, decimals));
      
      // 获取 ETH 余额 (用于支付 gas)
      const ethBal = await provider.getBalance(address);
      setEthBalance(ethers.formatEther(ethBal));
      
    } catch (err: any) {
      console.error('获取余额失败:', err);
      setError(`获取余额失败: ${err.message}`);
    }
  };

  const startListening = async () => {
    try {
      if (!window.ethereum) return;
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(USDT_ADDRESS, ERC20_ABI, provider);
      
      // 先加载历史记录
      await loadHistoricalTransfers(contract, provider);
      
      // 监听新的转账事件
      contract.on("Transfer", async (from, to, value, event) => {
        // 只处理与当前用户相关的转账
        if (from.toLowerCase() === address.toLowerCase() || to.toLowerCase() === address.toLowerCase()) {
          console.log('检测到新转账:', { from, to, value: value.toString() });
          
          const block = await provider.getBlock(event.log.blockNumber);
          const decimals = await contract.decimals();
          
          const newTransfer = {
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            timestamp: block?.timestamp || 0,
            from: from,
            to: to,
            value: value,
            formattedValue: ethers.formatUnits(value, decimals),
            type: from.toLowerCase() === address.toLowerCase() ? 'sent' : 'received'
          };
          
          setTransfers(prev => {
            const exists = prev.some(t => t.transactionHash === newTransfer.transactionHash);
            if (!exists) {
              return [newTransfer, ...prev].slice(0, 50); // 保留最新50条
            }
            return prev;
          });
          
          // 刷新余额
          await fetchBalances();
        }
      });
      
      console.log('✅ USDT 转账监听已启动');
      
    } catch (err: any) {
      console.error('启动监听失败:', err);
      setError(`启动监听失败: ${err.message}`);
    }
  };

  const loadHistoricalTransfers = async (contract: any, provider: any) => {
    try {
      setLoadingHistory(true);
      
      // 获取最近500个区块的转账记录
      const latestBlock = await provider.getBlockNumber();
      const fromBlock = Math.max(0, latestBlock - 500);
      
      // 查询发送和接收的转账
      const [sentEvents, receivedEvents] = await Promise.all([
        contract.queryFilter(contract.filters.Transfer(address, null), fromBlock),
        contract.queryFilter(contract.filters.Transfer(null, address), fromBlock)
      ]);
      
      const allEvents = [...sentEvents, ...receivedEvents];
      const uniqueEvents = allEvents.filter((event, index, array) => 
        array.findIndex(e => e.transactionHash === event.transactionHash) === index
      );
      
      const transfersWithBlockInfo = await Promise.all(
        uniqueEvents.map(async (event: any) => {
          const block = await provider.getBlock(event.blockNumber);
          const decimals = await contract.decimals();
          
          return {
            transactionHash: event.transactionHash,
            blockNumber: event.blockNumber,
            timestamp: block?.timestamp || 0,
            from: event.args[0],
            to: event.args[1],
            value: event.args[2],
            formattedValue: ethers.formatUnits(event.args[2], decimals),
            type: event.args[0].toLowerCase() === address.toLowerCase() ? 'sent' : 'received'
          };
        })
      );
      
      transfersWithBlockInfo.sort((a, b) => b.timestamp - a.timestamp);
      setTransfers(transfersWithBlockInfo);
      console.log('📝 加载历史转账:', transfersWithBlockInfo.length, '条');
      
    } catch (err: any) {
      console.error('加载历史转账失败:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const stopListening = () => {
    // 清理事件监听器
    if (typeof window.ethereum !== 'undefined') {
      console.log('🛑 停止 USDT 转账监听');
      // ethers.js 会自动清理监听器
    }
  };

  const handleTransfer = async () => {
    if (!recipient || !amount || !address) {
      setError('请填写完整信息');
      return;
    }

    // 检查地址格式
    if (!ethers.isAddress(recipient)) {
      setError('接收地址格式错误');
      return;
    }

    // 检查金额
    if (parseFloat(amount) <= 0) {
      setError('转账金额必须大于0');
      return;
    }

    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!window.ethereum) {
        throw new Error('请安装 MetaMask');
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(USDT_ADDRESS, ERC20_ABI, signer);

      // 获取 decimals
      const decimals = await contract.decimals();
      console.log('USDT decimals:', decimals);

      // 转换金额 (注意：USDT 是 6 位小数，不是 18 位)
      const transferAmount = ethers.parseUnits(amount, decimals);
      console.log('转账金额:', amount, 'USDT');
      console.log('实际数值:', transferAmount.toString());

      // 检查余额
      const userBalance = await contract.balanceOf(address);
      if (userBalance < transferAmount) {
        throw new Error(`余额不足。当前余额: ${ethers.formatUnits(userBalance, decimals)} USDT`);
      }

      // 估算 gas 费用
      const estimatedGas = await contract.transfer.estimateGas(recipient, transferAmount);
      const gasPrice = await provider.getFeeData();
      const gasCost = estimatedGas * (gasPrice.gasPrice || BigInt(0));
      
      console.log('预计 Gas 费用:', ethers.formatEther(gasCost), 'ETH');
      
      // 检查 ETH 余额是否足够支付 gas
      const ethBal = await provider.getBalance(address);
      if (ethBal < gasCost) {
        throw new Error(`ETH 余额不足支付 gas 费用。需要约 ${ethers.formatEther(gasCost)} ETH`);
      }

      // 执行转账
      console.log('开始转账...');
      const tx = await contract.transfer(recipient, transferAmount);
      
      console.log('交易已提交:', tx.hash);
      setSuccess(`交易已提交，哈希: ${tx.hash}`);

      // 等待确认
      console.log('等待交易确认...');
      const receipt = await tx.wait();
      
      console.log('交易已确认，区块:', receipt.blockNumber);
      setSuccess(`✅ 转账成功！${amount} USDT 已发送到 ${recipient}`);
      
      // 清空表单并刷新余额
      setAmount('');
      setRecipient('');
      await fetchBalances();
      
      // 转账成功后，监听器会自动捕获新的转账事件

    } catch (err: any) {
      console.error('转账失败:', err);
      
      // 处理常见错误
      let errorMsg = err.message;
      if (err.code === 'INSUFFICIENT_FUNDS') {
        errorMsg = 'ETH 余额不足支付 gas 费用';
      } else if (err.code === 'USER_REJECTED') {
        errorMsg = '用户取消了交易';
      } else if (errorMsg.includes('insufficient allowance')) {
        errorMsg = 'USDT 授权额度不足';
      } else if (errorMsg.includes('transfer amount exceeds balance')) {
        errorMsg = 'USDT 余额不足';
      }
      
      setError(`❌ 转账失败: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <p>请先连接钱包</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', maxWidth: '500px', margin: '0 auto' }}>
      <h2>💸 USDT 转账</h2>
      
      {/* 余额显示 */}
      <div style={{
        background: '#f8f9fa',
        padding: '16px',
        borderRadius: '8px',
        marginBottom: '20px',
        border: '1px solid #e9ecef'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>💰 USDT 余额:</span>
          <strong>{balance} USDT</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
          <span>⛽ ETH 余额:</span>
          <strong>{parseFloat(ethBalance).toFixed(4)} ETH</strong>
        </div>
      </div>

      {/* 转账表单 */}
      <div style={{
        background: 'white',
        padding: '20px',
        borderRadius: '8px',
        border: '1px solid #e9ecef',
        marginBottom: '20px'
      }}>
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
            接收地址:
          </label>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="0x..."
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '4px',
              border: '1px solid #ccc',
              fontSize: '14px'
            }}
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
            转账金额 (USDT):
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            step="0.000001"
            min="0"
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '4px',
              border: '1px solid #ccc',
              fontSize: '14px'
            }}
          />
          <small style={{ color: '#6c757d', display: 'block', marginTop: '4px' }}>
            可用余额: {balance} USDT
          </small>
        </div>

        <button
          onClick={handleTransfer}
          disabled={isLoading || !recipient || !amount}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: '6px',
            border: 'none',
            background: isLoading ? '#6c757d' : '#007bff',
            color: 'white',
            fontSize: '16px',
            fontWeight: 'bold',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            opacity: isLoading ? 0.7 : 1
          }}
        >
          {isLoading ? '⏳ 转账中...' : '💸 发送 USDT'}
        </button>
      </div>

      {/* 状态消息 */}
      {error && (
        <div style={{
          background: '#f8d7da',
          color: '#721c24',
          padding: '12px',
          borderRadius: '6px',
          marginBottom: '16px',
          border: '1px solid #f5c6cb'
        }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{
          background: '#d4edda',
          color: '#155724',
          padding: '12px',
          borderRadius: '6px',
          marginBottom: '16px',
          border: '1px solid #c3e6cb'
        }}>
          {success}
        </div>
      )}

      {/* 转账历史 */}
      <div style={{
        background: 'white',
        border: '1px solid #e9ecef',
        borderRadius: '8px',
        padding: '20px',
        marginBottom: '20px'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
          borderBottom: '1px solid #eee',
          paddingBottom: '12px'
        }}>
          <h3 style={{ margin: 0 }}>📋 转账记录</h3>
          {loadingHistory && <span style={{ fontSize: '14px', color: '#666' }}>加载中...</span>}
          <span style={{ fontSize: '14px', color: '#666' }}>共 {transfers.length} 条</span>
        </div>

        {transfers.length === 0 && !loadingHistory ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
            暂无转账记录
          </div>
        ) : (
          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {transfers.map((transfer, index) => (
              <div
                key={transfer.transactionHash}
                style={{
                  background: '#f8f9fa',
                  border: '1px solid #e9ecef',
                  borderRadius: '6px',
                  padding: '12px',
                  marginBottom: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '4px'
                  }}>
                    <span style={{
                      background: transfer.type === 'sent' ? '#ffebee' : '#e8f5e8',
                      color: transfer.type === 'sent' ? '#c62828' : '#2e7d32',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: 'bold'
                    }}>
                      {transfer.type === 'sent' ? '📤 发送' : '📥 接收'}
                    </span>
                    <span style={{ fontWeight: 'bold' }}>
                      {transfer.formattedValue} USDT
                    </span>
                  </div>
                  
                  <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>
                    {transfer.type === 'sent' ? '到：' : '从：'}
                    <span style={{ fontFamily: 'monospace' }}>
                      {(transfer.type === 'sent' ? transfer.to : transfer.from)
                        .slice(0, 8)}...{(transfer.type === 'sent' ? transfer.to : transfer.from)
                        .slice(-6)}
                    </span>
                  </div>
                  
                  <div style={{ fontSize: '11px', color: '#999' }}>
                    {new Date(transfer.timestamp * 1000).toLocaleString()} 
                    &nbsp;·&nbsp;
                    区块 #{transfer.blockNumber}
                  </div>
                </div>
                
                <div style={{ textAlign: 'right' }}>
                  <button
                    onClick={() => navigator.clipboard.writeText(transfer.transactionHash)}
                    style={{
                      background: 'none',
                      border: '1px solid #ccc',
                      borderRadius: '4px',
                      padding: '4px 8px',
                      fontSize: '11px',
                      cursor: 'pointer',
                      color: '#007bff'
                    }}
                    title="复制交易哈希"
                  >
                    📋 复制
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default USDTTransfer;