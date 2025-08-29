import React, { useState } from 'react';
import { ethers } from 'ethers';
import { getContractConfig } from '../contracts';


interface Props {
  isConnected: boolean;
  address: string;
}

const ContractLogs: React.FC<Props> = ({ isConnected, address }) => {
  const [dataText, setDataText] = useState('');
  const [contractAddress, setContractAddress] = useState('0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512');
  const [error, setError] = useState('');

  const [isLoading, setIsLoading] = useState(false);

  // 使用实际部署的合约ABI


  const handleStoreData = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (!isConnected) {
      setError('请先连接钱包');
      setIsLoading(false);
      return;
    }

    if (!contractAddress) {
      setError('请先输入合约地址');
      setIsLoading(false);
      return;
    }

    if (!dataText.trim()) {
      setError('请输入要存储的数据');
      setIsLoading(false);
      return;
    }

    try {
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const network = await provider.getNetwork();
        const chainId = network.chainId.toString();
        
        // 获取合约配置
        const contractConfig = getContractConfig(chainId, 'SimpleStorage');
        const contract = new ethers.Contract(contractConfig.address, contractConfig.abi, signer);
        
        const tx = await contract.storeData(dataText);
        await tx.wait();
        
        alert(`数据已存储！交易哈希: ${tx.hash}`);
        setDataText('');
        setError('');
      } else {
        setError('请安装MetaMask钱包');
      }
    } catch (err: any) {
      setError(err.message || '调用合约失败');
    }
    
    setIsLoading(false);
  };

  const [eventLogs, setEventLogs] = useState<any[]>([]);

  const fetchData = async () => {
    setError('');
    
    if (!contractAddress) {
      setError('请先输入合约地址');
      return;
    }

    try {
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const network = await provider.getNetwork();
        const chainId = network.chainId.toString();
        
        // 直接使用输入的地址，但用统一的ABI
        const contractConfig = getContractConfig(chainId, 'SimpleStorage');
        const contract = new ethers.Contract(contractAddress, contractConfig.abi, provider);
        
        const data = await contract.getData();
        const counter = await contract.getCounter();
        
        alert(`合约数据: "${data}"\n修改次数: ${counter.toString()}`);
      } else {
        setError('请安装MetaMask钱包');
      }
    } catch (err: any) {
      setError(err.message || '读取合约数据失败');
    }
  };

  const fetchEventLogs = async () => {
    setError('');
    
    if (!contractAddress) {
      setError('请先输入合约地址');
      return;
    }

    try {
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const network = await provider.getNetwork();
        const chainId = network.chainId.toString();
        
        // 直接使用输入的地址，但用统一的ABI
        const contractConfig = getContractConfig(chainId, 'SimpleStorage');
        const contract = new ethers.Contract(contractAddress, contractConfig.abi, provider);
        
        // 查询最近的 DataStored 事件
        const latestBlock = await provider.getBlockNumber();
        const fromBlock = Math.max(0, latestBlock - 1000); // 查询最近1000个区块
        
        const events = await contract.queryFilter("DataStored", fromBlock, latestBlock);
        
        const eventData = events.map((event: any) => ({
          transactionHash: event.transactionHash,
          blockNumber: event.blockNumber,
          sender: event.args[0], // indexed address sender
          data: event.args[1],   // string data  
          timestamp: Number(event.args[2]), // uint256 timestamp
          counter: Number(event.args[3]),   // uint256 counter
        }));

        // 按区块号降序排序
        eventData.sort((a, b) => b.blockNumber - a.blockNumber);
        setEventLogs(eventData);
        
        alert(`找到 ${eventData.length} 条合约事件记录！`);
      } else {
        setError('请安装MetaMask钱包');
      }
    } catch (err: any) {
      setError(err.message || '查询合约事件失败');
    }
  };

  return (
    <div>
      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleStoreData}>
        <div className="form-group">
          <label className="form-label">合约地址</label>
          <input
            type="text"
            className="form-input"
            placeholder="0x... (部署后填入合约地址)"
            value={contractAddress}
            onChange={(e) => setContractAddress(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">要存储的数据</label>
          <textarea
            className="form-input form-textarea"
            placeholder="输入要存储到合约的数据文本"
            value={dataText}
            onChange={(e) => setDataText(e.target.value)}
            required
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!isConnected || isLoading}
          >
            {isLoading ? (
              <>
                <span className="loading-spinner" />
                发送中...
              </>
            ) : (
              '存储数据'
            )}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={fetchData}
            style={{ background: '#28a745' }}
          >
            读取当前数据
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={fetchEventLogs}
            style={{ background: '#17a2b8' }}
          >
            查询历史事件
          </button>
        </div>
      </form>

      {/* 事件日志显示区域 */}
      {eventLogs.length > 0 && (
        <div style={{ marginTop: '30px' }}>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            marginBottom: '20px',
            paddingBottom: '10px',
            borderBottom: '2px solid #e9ecef'
          }}>
            <h3 style={{ margin: 0, color: '#2c3e50' }}>数据上链记录</h3>
            <div style={{ 
              background: '#e3f2fd',
              padding: '4px 12px',
              borderRadius: '16px',
              fontSize: '14px',
              color: '#1976d2'
            }}>
              共 {eventLogs.length} 条记录
            </div>
          </div>
          
          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {eventLogs.map((event, index) => (
              <div key={event.transactionHash} style={{ 
                background: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
                border: '1px solid #e9ecef',
                borderRadius: '12px',
                padding: '20px',
                margin: '16px 0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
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
                      <div style={{ fontWeight: 'bold', color: '#2c3e50' }}>数据存储</div>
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
                    fontSize: '12px', 
                    color: '#6c757d',
                    marginBottom: '4px'
                  }}>
                    交易哈希
                  </div>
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
    </div>
  );
};

export default ContractLogs;