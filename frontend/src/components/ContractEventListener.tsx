import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { getContractConfig } from '../contracts';
import { useSubgraphEvents } from '../hooks/useSubgraphEvents';

interface Props {
  isConnected: boolean;
  address: string;
}

interface EventLog {
  transactionHash: string;
  blockNumber: number;
  sender: string;
  data: string;
  timestamp: number;
  counter: number;
}

const ContractEventListener: React.FC<Props> = ({ isConnected, address }) => {
  const [eventLogs, setEventLogs] = useState<EventLog[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState('');
  const [chainId, setChainId] = useState<string>('');
  
  // Use subgraph for testnet data
  const { eventLogs: subgraphEvents, isLoading: subgraphLoading, error: subgraphError, refetch } = useSubgraphEvents(chainId);

  // 动态获取合约配置将在 startListening 函数中处理

  useEffect(() => {
    if (isConnected) {
      startListening();
    } else {
      stopListening();
    }
    return () => stopListening();
  }, [isConnected]);

  // Update event logs based on network
  useEffect(() => {
    if (chainId === '31337') {
      // Local network uses direct contract events
      // eventLogs state is managed by contract event listeners
    } else {
      // Testnet uses subgraph data
      setEventLogs(subgraphEvents);
      if (subgraphError) {
        setError(subgraphError);
      }
    }
  }, [chainId, subgraphEvents, subgraphError]);

  const startListening = async () => {
    if (!isConnected) return;

    try {
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const network = await provider.getNetwork();
        const currentChainId = network.chainId.toString();
        setChainId(currentChainId);

        if (currentChainId === '31337') {
          // 本地网络：启动实时监听
          await startLocalListening(provider);
        } else {
          // 测试网：使用 The Graph
          setIsListening(true);
          setError('');
          // Trigger subgraph data fetch
          refetch();
        }
      }
    } catch (err: any) {
      setError(err.message || '启动监听失败');
    }
  };

  const startLocalListening = async (provider: ethers.BrowserProvider) => {
    const network = await provider.getNetwork();
    const currentChainId = network.chainId.toString();
    
    try {
      const contractConfig = getContractConfig(currentChainId, 'SimpleStorage');
      const contract = new ethers.Contract(contractConfig.address, contractConfig.abi, provider);

      // 先加载历史事件
      await loadHistoricalEvents(contract, provider);

    // 开始监听新事件
    contract.on("DataStored", (sender, data, timestamp, counter, event) => {
      const newEvent: EventLog = {
        transactionHash: event.log.transactionHash,
        blockNumber: event.log.blockNumber,
        sender: sender,
        data: data,
        timestamp: Number(timestamp),
        counter: Number(counter)
      };

      setEventLogs(prevEvents => {
        // 避免重复添加
        const exists = prevEvents.some(e => e.transactionHash === newEvent.transactionHash);
        if (!exists) {
          return [newEvent, ...prevEvents].slice(0, 50); // 保留最近50条
        }
        return prevEvents;
      });
    });

      setIsListening(true);
      setError('');
    } catch (err: any) {
      setError(err.message || '合约配置失败');
    }
  };

  const loadHistoricalEvents = async (contract: ethers.Contract, provider: ethers.BrowserProvider) => {
    const latestBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, latestBlock - 1000);

    const events = await contract.queryFilter("DataStored", fromBlock, latestBlock);
    
    const eventData: EventLog[] = events.map((event: any) => ({
      transactionHash: event.transactionHash,
      blockNumber: event.blockNumber,
      sender: event.args[0],
      data: event.args[1],
      timestamp: Number(event.args[2]),
      counter: Number(event.args[3])
    }));

    // 按区块号降序排序
    eventData.sort((a, b) => b.blockNumber - a.blockNumber);
    setEventLogs(eventData);
  };

  const stopListening = () => {
    // 移除所有事件监听器
    if (typeof window.ethereum !== 'undefined') {
      // 这里可以清理监听器，但ethers.js会自动处理
    }
    setIsListening(false);
  };

  return (
    <div>
      {/* 状态指示器 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        marginBottom: '20px',
        padding: '12px 16px',
        background: (isListening || subgraphLoading) ? '#e8f5e8' : '#fff3cd',
        border: `1px solid ${(isListening || subgraphLoading) ? '#4caf50' : '#ffc107'}`,
        borderRadius: '8px'
      }}>
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: (isListening || subgraphLoading) ? '#4caf50' : '#ffc107',
          animation: (isListening || subgraphLoading) ? 'pulse 2s infinite' : 'none'
        }}></div>
        <span style={{ 
          fontSize: '14px', 
          color: (isListening || subgraphLoading) ? '#2e7d32' : '#e65100',
          fontWeight: '500'
        }}>
          {subgraphLoading ? '🔄 从链上获取数据...' : 
           isListening ? (chainId === '31337' ? '🟢 实时监听合约事件' : '🟢 已连接到 The Graph') : 
           '⚪ 等待连接'}
        </span>
        {(isListening || subgraphLoading) && (
          <span style={{ fontSize: '12px', color: '#6c757d' }}>
            {subgraphLoading ? '加载中...' : `已获取 ${eventLogs.length} 条事件`}
          </span>
        )}
        {chainId && chainId !== '31337' && !subgraphLoading && (
          <button 
            onClick={refetch}
            style={{
              background: 'transparent',
              border: '1px solid #4caf50',
              borderRadius: '4px',
              color: '#4caf50',
              fontSize: '12px',
              padding: '4px 8px',
              cursor: 'pointer'
            }}
          >
            刷新
          </button>
        )}
      </div>

      {error && (
        <div style={{
          background: '#f8d7da',
          border: '1px solid #f5c6cb',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '20px',
          color: '#721c24'
        }}>
          {error}
          {chainId && chainId !== '31337' && (
            <div style={{ marginTop: '8px' }}>
              <button 
                onClick={refetch}
                style={{
                  background: '#dc3545',
                  border: 'none',
                  borderRadius: '4px',
                  color: 'white',
                  fontSize: '12px',
                  padding: '4px 8px',
                  cursor: 'pointer'
                }}
              >
                重试
              </button>
            </div>
          )}
        </div>
      )}

      {/* 事件列表 */}
      {eventLogs.length > 0 && (
        <div>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            marginBottom: '20px',
            paddingBottom: '10px',
            borderBottom: '2px solid #e9ecef'
          }}>
            <h3 style={{ margin: 0, color: '#2c3e50' }}>
              {chainId === '31337' ? '实时事件记录' : 'The Graph 事件记录'}
            </h3>
            <div style={{ 
              background: '#e3f2fd',
              padding: '4px 12px',
              borderRadius: '16px',
              fontSize: '14px',
              color: '#1976d2'
            }}>
              共 {eventLogs.length} 条记录 {chainId !== '31337' && '(来自 The Graph)'}
            </div>
          </div>
          
          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {eventLogs.map((event) => (
              <div key={`${event.transactionHash}-${event.counter}`} style={{ 
                background: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
                border: '1px solid #e9ecef',
                borderRadius: '12px',
                padding: '20px',
                margin: '16px 0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                animation: event.blockNumber > (eventLogs[1]?.blockNumber || 0) ? 'slideIn 0.5s ease-out' : 'none'
              }}>
                {/* 头部：序号和状态 */}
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
                      background: '#4caf50',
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
                      {event.counter}
                    </div>
                    <div>
                      <div style={{ fontWeight: 'bold', color: '#2c3e50' }}>数据存储事件</div>
                      <div style={{ fontSize: '12px', color: '#6c757d' }}>
                        {new Date(event.timestamp * 1000).toLocaleString()}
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

                {/* 内容区域 */}
                <div style={{
                  background: '#f8f9fa',
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '16px'
                }}>
                  <div style={{ 
                    fontSize: '14px', 
                    color: '#6c757d',
                    marginBottom: '6px' 
                  }}>
                    存储内容
                  </div>
                  <div style={{
                    fontSize: '16px',
                    color: '#2c3e50',
                    fontWeight: '500',
                    lineHeight: '1.4',
                    wordBreak: 'break-word'
                  }}>
                    "{event.data}"
                  </div>
                </div>

                {/* 底部信息 */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '16px',
                  fontSize: '14px'
                }}>
                  <div>
                    <div style={{ color: '#6c757d', marginBottom: '4px' }}>操作地址</div>
                    <div style={{ 
                      color: '#495057',
                      fontFamily: 'Monaco, monospace',
                      fontSize: '13px',
                      background: '#f1f3f4',
                      padding: '4px 8px',
                      borderRadius: '4px'
                    }}>
                      {event.sender.slice(0, 6)}...{event.sender.slice(-4)}
                    </div>
                  </div>
                  
                  <div>
                    <div style={{ color: '#6c757d', marginBottom: '4px' }}>区块高度</div>
                    <div style={{ color: '#495057', fontWeight: '500' }}>
                      #{event.blockNumber.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* 交易哈希 */}
                <div style={{ 
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid #e9ecef'
                }}>
                  <div style={{ 
                    fontFamily: 'Monaco, monospace',
                    fontSize: '12px',
                    color: '#007bff',
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                  onClick={() => navigator.clipboard.writeText(event.transactionHash)}
                  title="点击复制完整哈希"
                  >
                    {event.transactionHash.slice(0, 32)}...
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
        
        @keyframes slideIn {
          from {
            transform: translateY(-20px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
};

export default ContractEventListener;