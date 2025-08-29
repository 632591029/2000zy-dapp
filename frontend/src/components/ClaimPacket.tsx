import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import RedPacketSquare from './RedPacketSquare';

const RED_PACKET_ADDRESS = '0x735e63c2183044C9fD2e9A5a2E7f413AEcfD17dF';
const RED_PACKET_ABI = [
  "function claimPacket(uint256 _packetId) external",
  "function getPacketInfo(uint256 _packetId) external view returns (address creator, uint256 totalAmount, uint256 count, uint256 remaining, uint256 createdAt, string memory message, uint256 claimedCount, uint256 claimedAmount)",
  "function canUserClaim(uint256 _packetId, address _user) external view returns (bool canClaim, uint8 reason)",
  "function getPacketClaimers(uint256 _packetId) external view returns (address[] memory claimersList, uint256[] memory amounts)",
  "event PacketClaimed(uint256 indexed packetId, address indexed claimer, uint256 amount, uint256 remaining)",
  "event PacketEmpty(uint256 indexed packetId)",
  "event AlreadyClaimed(uint256 indexed packetId, address indexed claimer)"
];

interface Props {
  isConnected: boolean;
  address: string;
  currentNetwork: string;
}

interface PacketInfo {
  creator: string;
  totalAmount: string;
  count: number;
  remaining: number;
  createdAt: number;
  message: string;
  claimedCount: number;
  claimedAmount: string;
}

interface ClaimResult {
  success: boolean;
  message: string;
  amount?: string;
}

const ClaimPacket: React.FC<Props> = ({ isConnected, address, currentNetwork }) => {
  const [activeView, setActiveView] = useState<'square' | 'manual'>('square');
  const [packetId, setPacketId] = useState<string>('');
  const [packetInfo, setPacketInfo] = useState<PacketInfo | null>(null);
  const [isClaiming, setIsClaiming] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [claimResult, setClaimResult] = useState<ClaimResult | null>(null);
  const [claimers, setClaimers] = useState<{addresses: string[], amounts: string[]} | null>(null);

  // 查询红包信息
  const queryPacketInfo = async (id: string) => {
    if (!id.trim()) {
      setPacketInfo(null);
      setClaimers(null);
      return;
    }

    setIsLoading(true);
    try {
      if (!window.ethereum) return;

      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, provider);

      // 获取红包信息
      const info = await contract.getPacketInfo(id);
      const [creator, totalAmount, count, remaining, createdAt, message, claimedCount, claimedAmount] = info;

      setPacketInfo({
        creator: creator,
        totalAmount: ethers.formatEther(totalAmount),
        count: Number(count),
        remaining: Number(remaining),
        createdAt: Number(createdAt),
        message: message,
        claimedCount: Number(claimedCount),
        claimedAmount: ethers.formatEther(claimedAmount)
      });

      // 获取领取者列表
      const claimersInfo = await contract.getPacketClaimers(id);
      const [addresses, amounts] = claimersInfo;
      
      setClaimers({
        addresses: addresses,
        amounts: amounts.map((amount: any) => ethers.formatEther(amount))
      });

    } catch (err: any) {
      console.error('查询红包失败:', err);
      setPacketInfo(null);
      setClaimers(null);
      if (!err.message.includes('Packet does not exist')) {
        setClaimResult({ success: false, message: '查询失败: ' + err.message });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 抢红包
  const handleClaimPacket = async () => {
    if (!packetId.trim()) {
      setClaimResult({ success: false, message: '请输入红包ID' });
      return;
    }

    setIsClaiming(true);
    setClaimResult(null);

    try {
      if (!window.ethereum) {
        throw new Error('请安装 MetaMask');
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, signer);

      // 检查是否可以抢红包
      const [canClaim, reason] = await contract.canUserClaim(packetId, address);
      
      if (!canClaim) {
        const reasons = [
          '可以抢红包',
          '红包不存在',
          '红包已被抢完',
          '您已经抢过这个红包',
          '不能抢自己发的红包'
        ];
        throw new Error(reasons[reason] || '无法抢红包');
      }

      console.log('开始抢红包:', packetId);

      // 设置事件监听器
      let claimedAmount = '';
      let eventReceived = false;

      const handlePacketClaimed = (eventPacketId: any, claimer: any, amount: any, remaining: any) => {
        if (eventPacketId.toString() === packetId && claimer.toLowerCase() === address.toLowerCase()) {
          claimedAmount = ethers.formatEther(amount);
          eventReceived = true;
        }
      };

      const handlePacketEmpty = (eventPacketId: any) => {
        if (eventPacketId.toString() === packetId) {
          console.log('红包已抢完');
        }
      };

      const handleAlreadyClaimed = (eventPacketId: any, claimer: any) => {
        if (eventPacketId.toString() === packetId && claimer.toLowerCase() === address.toLowerCase()) {
          throw new Error('您已经抢过这个红包了');
        }
      };

      contract.on('PacketClaimed', handlePacketClaimed);
      contract.on('PacketEmpty', handlePacketEmpty);
      contract.on('AlreadyClaimed', handleAlreadyClaimed);

      // 发送交易
      const tx = await contract.claimPacket(packetId);
      console.log('交易已提交:', tx.hash);

      // 等待确认
      const receipt = await tx.wait();
      console.log('交易已确认，区块:', receipt.blockNumber);

      // 清理事件监听器
      contract.off('PacketClaimed', handlePacketClaimed);
      contract.off('PacketEmpty', handlePacketEmpty);
      contract.off('AlreadyClaimed', handleAlreadyClaimed);

      // 检查事件结果
      if (eventReceived && claimedAmount) {
        setClaimResult({
          success: true,
          message: '🎉 抢红包成功！',
          amount: claimedAmount
        });
      } else {
        // 从交易日志中解析结果
        const claimedEvent = receipt.logs.find((log: any) => {
          try {
            const parsed = contract.interface.parseLog(log);
            return parsed?.name === 'PacketClaimed';
          } catch {
            return false;
          }
        });

        if (claimedEvent) {
          const parsed = contract.interface.parseLog(claimedEvent);
          const amount = ethers.formatEther(parsed?.args[2]);
          setClaimResult({
            success: true,
            message: '🎉 抢红包成功！',
            amount: amount
          });
        } else {
          setClaimResult({
            success: true,
            message: '✅ 抢红包交易已确认'
          });
        }
      }

      // 刷新红包信息
      setTimeout(() => queryPacketInfo(packetId), 1000);

    } catch (err: any) {
      console.error('抢红包失败:', err);
      
      let errorMsg = err.message;
      if (err.code === 'USER_REJECTED') {
        errorMsg = '用户取消了交易';
      }
      
      setClaimResult({ success: false, message: '❌ ' + errorMsg });
    } finally {
      setIsClaiming(false);
    }
  };

  // 当 packetId 改变时查询红包信息
  useEffect(() => {
    const timer = setTimeout(() => {
      queryPacketInfo(packetId);
    }, 500);
    return () => clearTimeout(timer);
  }, [packetId]);

  const getStatusColor = (remaining: number, total: number) => {
    if (remaining === 0) return '#dc3545'; // 已抢完
    if (remaining <= total * 0.3) return '#ffc107'; // 即将抢完
    return '#28a745'; // 充足
  };

  const getStatusText = (remaining: number) => {
    if (remaining === 0) return '已抢完';
    if (remaining === 1) return `最后 1 个`;
    return `剩余 ${remaining} 个`;
  };

  return (
    <div>
      {/* 视图切换 */}
      <div style={{
        display: 'flex',
        background: '#f8f9fa',
        borderRadius: '8px',
        padding: '4px',
        margin: '20px auto 0 auto',
        maxWidth: '300px'
      }}>
        <button
          onClick={() => setActiveView('square')}
          style={{
            flex: 1,
            padding: '12px 20px',
            border: 'none',
            borderRadius: '6px',
            background: activeView === 'square' ? 'white' : 'transparent',
            color: activeView === 'square' ? '#333' : '#666',
            fontSize: '14px',
            fontWeight: activeView === 'square' ? 'bold' : 'normal',
            cursor: 'pointer',
            boxShadow: activeView === 'square' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none'
          }}
        >
          🏮 红包广场
        </button>
        <button
          onClick={() => setActiveView('manual')}
          style={{
            flex: 1,
            padding: '12px 20px',
            border: 'none',
            borderRadius: '6px',
            background: activeView === 'manual' ? 'white' : 'transparent',
            color: activeView === 'manual' ? '#333' : '#666',
            fontSize: '14px',
            fontWeight: activeView === 'manual' ? 'bold' : 'normal',
            cursor: 'pointer',
            boxShadow: activeView === 'manual' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none'
          }}
        >
          🎯 手动输入
        </button>
      </div>

      {/* 红包广场视图 */}
      {activeView === 'square' && (
        <RedPacketSquare 
          isConnected={isConnected}
          address={address}
          currentNetwork={currentNetwork}
        />
      )}

      {/* 手动输入视图 */}
      {activeView === 'manual' && (
        <div style={{ padding: '30px' }}>
          <div style={{
            textAlign: 'center',
            marginBottom: '30px'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🎁</div>
            <h2 style={{ margin: '0 0 8px 0', color: '#333' }}>手动抢红包</h2>
            <p style={{ margin: 0, color: '#666' }}>输入红包ID开始抢红包</p>
          </div>

          <div style={{ maxWidth: '500px', margin: '0 auto' }}>
            {/* 红包ID输入 */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ 
                display: 'block', 
                marginBottom: '8px', 
                fontWeight: 'bold',
                color: '#333'
              }}>
                红包ID:
              </label>
              <div style={{ display: 'flex', gap: '12px' }}>
                <input
                  type="text"
                  value={packetId}
                  onChange={(e) => setPacketId(e.target.value)}
                  placeholder="请输入红包ID，如: 1"
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '8px',
                    border: '2px solid #ddd',
                    fontSize: '16px',
                    outline: 'none',
                    transition: 'border-color 0.3s ease'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#ff9a8b'}
                  onBlur={(e) => e.target.style.borderColor = '#ddd'}
                />
                <button
                  onClick={() => queryPacketInfo(packetId)}
                  disabled={isLoading}
                  style={{
                    padding: '12px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#17a2b8',
                    color: 'white',
                    fontSize: '14px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  {isLoading ? '⏳' : '🔍'}
                </button>
              </div>
            </div>

            {/* 其他组件保持不变... */}
            <div style={{ textAlign: 'center', color: '#666' }}>
              输入红包ID查看详情
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClaimPacket;