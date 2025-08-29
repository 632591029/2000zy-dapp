import React, { useState } from 'react';
import CreatePacket from './CreatePacket';
import ClaimPacket from './ClaimPacket';
import PacketHistory from './PacketHistory';

interface Props {
  isConnected: boolean;
  address: string;
}

const RedPacketSystem: React.FC<Props> = ({ isConnected, address }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [currentNetwork, setCurrentNetwork] = useState('Sepolia');
  
  const tabs = [
    { label: '🧧 发红包', component: CreatePacket },
    { label: '🎁 抢红包', component: ClaimPacket },
    { label: '📋 红包历史', component: PacketHistory },
  ];

  const ActiveComponent = tabs[activeTab].component;

  const handleNetworkSwitch = (network: string) => {
    setCurrentNetwork(network);
    // 这里可以添加实际的网络切换逻辑
  };

  if (!isConnected) {
    return (
      <div style={{ 
        textAlign: 'center', 
        padding: '60px 20px',
        background: 'linear-gradient(135deg, #ff9a8b 0%, #fad0c4 100%)',
        borderRadius: '12px',
        color: '#333'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>🧧</div>
        <h2 style={{ margin: '0 0 12px 0' }}>链上红包系统</h2>
        <p style={{ margin: '0 0 24px 0', opacity: 0.8 }}>
          发红包、抢红包，体验区块链的魅力
        </p>
        <div style={{
          background: 'rgba(255,255,255,0.2)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(255,255,255,0.3)'
        }}>
          请先连接钱包开始使用红包功能
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px' }}>
      {/* 功能标签页 */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
        overflow: 'hidden'
      }}>
        {/* 标签头 */}
        <div style={{
          display: 'flex',
          background: 'linear-gradient(90deg, #ff9a8b 0%, #fad0c4 100%)',
          borderBottom: '1px solid #eee'
        }}>
          {tabs.map((tab, index) => (
            <button
              key={index}
              onClick={() => setActiveTab(index)}
              style={{
                flex: 1,
                padding: '16px 20px',
                border: 'none',
                background: activeTab === index ? 'rgba(255,255,255,0.3)' : 'transparent',
                color: activeTab === index ? '#333' : 'rgba(255,255,255,0.9)',
                fontSize: '16px',
                fontWeight: activeTab === index ? 'bold' : 'normal',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                borderBottom: activeTab === index ? '3px solid #fff' : '3px solid transparent'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 内容区域 */}
        <div style={{ padding: '0' }}>
          <ActiveComponent 
            isConnected={isConnected} 
            address={address}
            currentNetwork={currentNetwork}
          />
        </div>
      </div>

      {/* 底部说明 */}
      <div style={{
        marginTop: '24px',
        padding: '20px',
        background: '#fff3cd',
        border: '1px solid #ffeaa7',
        borderRadius: '8px',
        fontSize: '14px',
        color: '#856404'
      }}>
        <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
          🎯 红包系统说明:
        </div>
        <ul style={{ margin: 0, paddingLeft: '20px' }}>
          <li>发红包：设置总金额和个数，系统自动随机分配</li>
          <li>抢红包：输入红包ID即可参与，先到先得</li>
          <li>历史记录：查看发送和领取的红包记录</li>
          <li>测试网络：使用测试币，不会产生真实费用</li>
        </ul>
      </div>
    </div>
  );
};

export default RedPacketSystem;