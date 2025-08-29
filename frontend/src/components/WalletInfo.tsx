import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

interface Props {
  address: string;
  isConnected: boolean;
  currentNetwork: string;
  onNetworkSwitch: (network: string) => void;
}

const WalletInfo: React.FC<Props> = ({ address, isConnected, currentNetwork, onNetworkSwitch }) => {
  const [ensName, setEnsName] = useState<string>('');
  const [balance, setBalance] = useState<string>('0');

  useEffect(() => {
    if (isConnected && address) {
      fetchEnsName();
      fetchBalance();
    }
  }, [isConnected, address]);

  const fetchEnsName = async () => {
    try {
      if (!window.ethereum) return;
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const name = await provider.lookupAddress(address);
      setEnsName(name || '');
    } catch (err) {
      console.log('ENS lookup failed:', err);
      setEnsName('');
    }
  };

  const fetchBalance = async () => {
    try {
      if (!window.ethereum) return;
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const bal = await provider.getBalance(address);
      setBalance(parseFloat(ethers.formatEther(bal)).toFixed(4));
    } catch (err) {
      console.log('Balance fetch failed:', err);
    }
  };

  const handleNetworkChange = (network: string) => {
    onNetworkSwitch(network);
  };

  const shortenAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <div style={{
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px',
      borderRadius: '12px',
      color: 'white',
      marginBottom: '20px',
      boxShadow: '0 4px 15px rgba(0,0,0,0.1)'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        {/* 左侧：钱包信息 */}
        <div style={{ flex: '1', minWidth: '200px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '8px'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              background: 'rgba(255,255,255,0.2)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px'
            }}>
              👛
            </div>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                {isConnected ? '已连接' : '未连接'}
              </div>
              <div style={{ fontSize: '12px', opacity: 0.8 }}>
                {currentNetwork}
              </div>
            </div>
          </div>

          {isConnected && (
            <div>
              <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '4px' }}>
                {ensName ? (
                  <>
                    <span style={{ fontWeight: 'bold' }}>{ensName}</span>
                    <br />
                    <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {shortenAddress(address)}
                    </span>
                  </>
                ) : (
                  <span style={{ fontFamily: 'monospace' }}>
                    {shortenAddress(address)}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                💰 {balance} ETH
              </div>
            </div>
          )}
        </div>

        {/* 右侧：网络切换 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>网络:</div>
          <select
            value={currentNetwork}
            onChange={(e) => handleNetworkChange(e.target.value)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: '6px',
              padding: '8px 12px',
              color: 'white',
              fontSize: '14px',
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option value="Sepolia" style={{ color: 'black' }}>
              Sepolia 测试网
            </option>
            <option value="Ethereum 主网" style={{ color: 'black' }}>
              Ethereum 主网
            </option>
            <option value="localhost" style={{ color: 'black' }}>
              本地网络
            </option>
          </select>

          {/* 复制地址按钮 */}
          {isConnected && (
            <button
              onClick={() => navigator.clipboard.writeText(address)}
              style={{
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '6px',
                padding: '8px 12px',
                color: 'white',
                fontSize: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="复制地址"
            >
              📋 复制
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default WalletInfo;