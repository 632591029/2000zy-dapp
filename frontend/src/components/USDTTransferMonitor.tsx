import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { getUSDTConfig, USDT_ABI, formatUSDT, parseUSDT } from '../contracts/usdt';

interface Props {
  isConnected: boolean;
  address: string;
}

interface USDTTransfer {
  transactionHash: string;
  blockNumber: number;
  from: string;
  to: string;
  value: string;
  timestamp: number;
  formattedValue: string;
}

const USDTTransferMonitor: React.FC<Props> = ({ isConnected, address }) => {
  const [transfers, setTransfers] = useState<USDTTransfer[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState('');
  const [chainId, setChainId] = useState<string>('');
  const [balance, setBalance] = useState<string>('0');
  
  // 转账表单状态
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);

  useEffect(() => {
    if (isConnected) {
      startMonitoring();
    } else {
      stopMonitoring();
    }
    return () => stopMonitoring();
  }, [isConnected]);

  const startMonitoring = async () => {
    if (!isConnected) return;

    try {
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.BrowserProvider(window.ethereum!);
        const network = await provider.getNetwork();
        const currentChainId = network.chainId.toString();
        setChainId(currentChainId);

        const usdtConfig = getUSDTConfig(currentChainId);
        const contract = new ethers.Contract(usdtConfig.address, USDT_ABI, provider);

        // 获取用户余额
        if (address) {
          const userBalance = await contract.balanceOf(address);
          setBalance(formatUSDT(userBalance.toString(), usdtConfig.decimals));
        }

        // 监听 Transfer 事件
        await loadHistoricalTransfers(contract, provider, usdtConfig.decimals);
        
        // 监听新的转账事件
        contract.on("Transfer", async (from, to, value, event) => {
          if (from.toLowerCase() === address.toLowerCase() || 
              to.toLowerCase() === address.toLowerCase()) {
            
            const block = await provider.getBlock(event.log.blockNumber);
            const newTransfer: USDTTransfer = {
              transactionHash: event.log.transactionHash,
              blockNumber: event.log.blockNumber,
              from: from,
              to: to,
              value: value.toString(),
              timestamp: block?.timestamp || 0,
              formattedValue: formatUSDT(value.toString(), usdtConfig.decimals)
            };

            setTransfers(prev => {
              const exists = prev.some(t => t.transactionHash === newTransfer.transactionHash);
              if (!exists) {
                return [newTransfer, ...prev].slice(0, 50);
              }
              return prev;
            });
          }
        });

        setIsListening(true);
        setError('');
      }
    } catch (err: any) {
      setError(err.message || '启动监听失败');
    }
  };

  const loadHistoricalTransfers = async (
    contract: ethers.Contract, 
    provider: ethers.BrowserProvider,
    decimals: number
  ) => {
    try {
      const latestBlock = await provider.getBlockNumber();
      const fromBlock = Math.max(0, latestBlock - 1000);

      // 查询发送的转账
      const sentFilter = contract.filters.Transfer(address, null);
      const sentEvents = await contract.queryFilter(sentFilter, fromBlock, latestBlock);
      
      // 查询接收的转账
      const receivedFilter = contract.filters.Transfer(null, address);  
      const receivedEvents = await contract.queryFilter(receivedFilter, fromBlock, latestBlock);

      // 合并并去重
      const allEvents = [...sentEvents, ...receivedEvents];
      const uniqueEvents = allEvents.filter((event, index, array) => 
        array.findIndex(e => e.transactionHash === event.transactionHash) === index
      );

      const transferData: USDTTransfer[] = await Promise.all(
        uniqueEvents.map(async (event: any) => {
          const block = await provider.getBlock(event.blockNumber);
          return {
            transactionHash: event.transactionHash,
            blockNumber: event.blockNumber,
            from: event.args[0],
            to: event.args[1], 
            value: event.args[2].toString(),
            timestamp: block?.timestamp || 0,
            formattedValue: formatUSDT(event.args[2].toString(), decimals)
          };
        })
      );

      transferData.sort((a, b) => b.blockNumber - a.blockNumber);
      setTransfers(transferData);
    } catch (err) {
      console.error('加载历史转账失败:', err);
    }
  };

  const stopMonitoring = () => {
    setIsListening(false);
  };

  const handleTransfer = async () => {
    if (!recipient || !amount || !address) return;

    setIsTransferring(true);
    setError('');

    try {
      if (!window.ethereum) {
        throw new Error('请安装 MetaMask');
      }
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const usdtConfig = getUSDTConfig(chainId);
      const contract = new ethers.Contract(usdtConfig.address, USDT_ABI, signer);

      const parsedAmount = parseUSDT(amount, usdtConfig.decimals);
      
      console.log(`转账 ${amount} USDT 到 ${recipient}`);
      console.log(`解析后的金额: ${parsedAmount}`);

      const tx = await contract.transfer(recipient, parsedAmount);
      console.log('交易哈希:', tx.hash);

      await tx.wait();
      
      // 更新余额
      const newBalance = await contract.balanceOf(address);
      setBalance(formatUSDT(newBalance.toString(), usdtConfig.decimals));
      
      // 清空表单
      setRecipient('');
      setAmount('');
      
      console.log('转账成功！');
    } catch (err: any) {
      setError(`转账失败: ${err.message}`);
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px' }}>
      <h2>USDT 转账监控</h2>
      
      {/* 状态显示 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        marginBottom: '20px',
        padding: '12px 16px',
        background: isListening ? '#e8f5e8' : '#fff3cd',
        border: `1px solid ${isListening ? '#4caf50' : '#ffc107'}`,
        borderRadius: '8px'
      }}>
        <div style={{
          width: '8px',
          height: '8px', 
          borderRadius: '50%',
          background: isListening ? '#4caf50' : '#ffc107'
        }} />
        <span>{isListening ? '🟢 正在监听 USDT 转账' : '⚪ 未连接'}</span>
        {balance && (
          <span style={{ marginLeft: '20px', fontWeight: 'bold' }}>
            余额: {balance} USDT
          </span>
        )}
      </div>

      {error && (
        <div style={{
          background: '#f8d7da',
          color: '#721c24',
          padding: '12px',
          borderRadius: '8px',
          marginBottom: '20px'
        }}>
          {error}
        </div>
      )}

      {/* 转账表单 */}
      {isConnected && chainId === '31337' && (
        <div style={{
          background: '#f8f9fa',
          padding: '20px',
          borderRadius: '8px',
          marginBottom: '20px'
        }}>
          <h3>发送 USDT</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="text"
              placeholder="接收地址"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
            />
            <input
              type="number"
              placeholder="金额 (USDT)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
            />
            <button
              onClick={handleTransfer}
              disabled={isTransferring || !recipient || !amount}
              style={{
                padding: '10px 20px',
                background: '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: isTransferring ? 'not-allowed' : 'pointer'
              }}
            >
              {isTransferring ? '转账中...' : '发送 USDT'}
            </button>
          </div>
        </div>
      )}

      {/* 转账记录 */}
      {transfers.length > 0 && (
        <div>
          <h3>转账记录 ({transfers.length})</h3>
          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {transfers.map((transfer) => (
              <div key={transfer.transactionHash} style={{
                background: 'white',
                border: '1px solid #e9ecef',
                borderRadius: '8px',
                padding: '16px',
                margin: '10px 0',
                boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontWeight: 'bold', fontSize: '18px' }}>
                    {transfer.formattedValue} USDT
                  </span>
                  <span style={{ 
                    background: transfer.from.toLowerCase() === address.toLowerCase() ? '#ffebee' : '#e8f5e8',
                    color: transfer.from.toLowerCase() === address.toLowerCase() ? '#c62828' : '#2e7d32',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '12px'
                  }}>
                    {transfer.from.toLowerCase() === address.toLowerCase() ? '发送' : '接收'}
                  </span>
                </div>
                
                <div style={{ fontSize: '14px', color: '#6c757d', lineHeight: '1.5' }}>
                  <div>从: {transfer.from}</div>
                  <div>到: {transfer.to}</div>
                  <div>区块: #{transfer.blockNumber}</div>
                  <div>时间: {new Date(transfer.timestamp * 1000).toLocaleString()}</div>
                  <div style={{ 
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    color: '#007bff',
                    cursor: 'pointer',
                    marginTop: '5px'
                  }}
                  onClick={() => navigator.clipboard.writeText(transfer.transactionHash)}
                  >
                    {transfer.transactionHash.slice(0, 32)}...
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

export default USDTTransferMonitor;