import React, { useState, useEffect } from 'react';
import { useWallet } from '../hooks/useWallet';
import DirectTransfer from './DirectTransfer';
import ContractLogs from './ContractLogs';
import USDTTransfer from './USDTTransfer';
import RedPacketSystem from './RedPacketSystem';
import TransactionHistory from './TransactionHistory';
import ContractEventListener from './ContractEventListener';

const MainApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [networkType, setNetworkType] = useState('Ethereum 主网'); // 默认匹配大多数用户的实际网络
  const [searchQuery, setSearchQuery] = useState('');
  const { address, isConnected, currentNetwork, connect, disconnect, switchNetwork } = useWallet();

  const tabs = [
    { label: 'ETH转账', component: DirectTransfer },
    { label: '智能合约', component: ContractLogs },
    { label: 'USDT转账', component: USDTTransfer },
    { label: '🧧 红包系统', component: RedPacketSystem },
    { label: '交易历史', component: TransactionHistory },
  ];

  const ActiveComponent = tabs[activeTab].component;

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleNetworkChange = async (selectedNetwork: string) => {
    setNetworkType(selectedNetwork);
    
    if (isConnected && selectedNetwork !== currentNetwork) {
      try {
        await switchNetwork(selectedNetwork);
      } catch (error: any) {
        alert(`网络切换失败: ${error.message}`);
        // 切换失败时恢复原选择
        setNetworkType(currentNetwork || 'Sepolia');
      }
    }
  };

  const handleSearch = () => {
    console.log('搜索:', searchQuery);
    // 这里可以添加搜索逻辑
  };

  // 同步当前网络状态到UI选择器
  useEffect(() => {
    if (currentNetwork && currentNetwork !== networkType) {
      setNetworkType(currentNetwork);
    }
  }, [currentNetwork]);

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title"> zyyd SPACE DAPP 🌏</h1>
        <div className="header-controls">
          <select 
            className="network-selector"
            value={networkType}
            onChange={(e) => handleNetworkChange(e.target.value)}
          >
            <option value="Ethereum 主网">Ethereum 主网 {currentNetwork === 'Ethereum 主网' ? '✓' : ''}</option>
            <option value="Sepolia">Sepolia {currentNetwork === 'Sepolia' ? '✓' : ''}</option>
            <option value="本地">本地 {currentNetwork === '本地' ? '✓' : ''}</option>
          </select>
          
          {isConnected ? (
            <div className="wallet-info">
              <div className="wallet-avatar">😊</div>
              <span>{address.substring(0, 6)}...{address.substring(address.length - 4)}</span>
              <button 
                onClick={disconnect}
                style={{ 
                  background: '#dc3545', 
                  color: 'white', 
                  border: 'none', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px'
                }}
              >
                断开
              </button>
            </div>
          ) : (
            <button 
              onClick={handleConnect}
              className="btn btn-primary"
              style={{ padding: '8px 16px', fontSize: '14px' }}
            >
              连接钱包
            </button>
          )}
        </div>
      </header>

      <div className="main-content">
        <div className="tabs-header">
          {tabs.map((tab, index) => (
            <button
              key={index}
              className={`tab-button ${activeTab === index ? 'active' : ''}`}
              onClick={() => setActiveTab(index)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        
        <div className="tab-content">
          <ActiveComponent isConnected={isConnected} address={address} />
        </div>
      </div>

      <div className="data-records-section">
        <div className="data-records-header">
          <h2 className="data-records-title">数据上链的记录</h2>
          <div className="search-box">
            <input
              type="text"
              className="search-input"
              placeholder="search（事件加上+indexed）"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="submit-btn" onClick={handleSearch}>
              提交
            </button>
          </div>
        </div>

        

        {/* 根据当前标签显示对应的数据记录 */}
        <div style={{ marginTop: '30px' }}>
          <div className="data-display">
            {activeTab === 0 && (
              <>
                <h3 className="result-title">纯 ETH 转账记录</h3>
                <div style={{ 
                  background: '#f8f9fa', 
                  padding: '12px', 
                  borderRadius: '8px', 
                  marginBottom: '16px',
                  fontSize: '14px',
                  color: '#6c757d',
                  border: '1px solid #e9ecef'
                }}>
                  ℹ️ 只显示普通的ETH转账交易（不包括代币交换、合约调用等）
                </div>
                <TransactionHistory 
                  isConnected={isConnected} 
                  address={address} 
                  filterType="eth-only"
                />
              </>
            )}
            {activeTab === 1 && (
              <ContractEventListener isConnected={isConnected} address={address} />
            )}
            {activeTab === 2 && (
              <>
                <h3 className="result-title">USDT 转账记录</h3>
                <div style={{ 
                  padding: '40px', 
                  textAlign: 'center', 
                  color: '#6b7280',
                  fontSize: '16px'
                }}>
                  🪙 USDT 交易记录将在此显示
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MainApp;