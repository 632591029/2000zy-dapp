import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const RED_PACKET_ADDRESS = '0x735e63c2183044C9fD2e9A5a2E7f413AEcfD17dF';
const RED_PACKET_ABI = [
  "function getUserCreatedPackets(address _user) external view returns (uint256[] memory)",
  "function getUserClaimedPackets(address _user) external view returns (uint256[] memory)", 
  "function getPacketInfo(uint256 _packetId) external view returns (address creator, uint256 totalAmount, uint256 count, uint256 remaining, uint256 createdAt, string memory message, uint256 claimedCount, uint256 claimedAmount)",
  "function getPacketClaimers(uint256 _packetId) external view returns (address[] memory claimersList, uint256[] memory amounts)",
  "event PacketCreated(uint256 indexed packetId, address indexed creator, uint256 totalAmount, uint256 count, string message)",
  "event PacketClaimed(uint256 indexed packetId, address indexed claimer, uint256 amount, uint256 remaining)"
];

interface Props {
  isConnected: boolean;
  address: string;
  currentNetwork: string;
}

interface PacketData {
  id: string;
  creator: string;
  totalAmount: string;
  count: number;
  remaining: number;
  createdAt: number;
  message: string;
  claimedCount: number;
  claimedAmount: string;
  myClaimedAmount?: string; // 我领取的金额
}

const PacketHistory: React.FC<Props> = ({ isConnected, address, currentNetwork }) => {
  const [activeTab, setActiveTab] = useState<'created' | 'claimed'>('created');
  const [createdPackets, setCreatedPackets] = useState<PacketData[]>([]);
  const [claimedPackets, setClaimedPackets] = useState<PacketData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (isConnected && address) {
      loadPacketHistory();
    }
  }, [isConnected, address]);

  const loadPacketHistory = async () => {
    setIsLoading(true);
    setError('');

    try {
      if (!window.ethereum) return;

      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, provider);

      // 获取我创建的红包ID列表
      const createdIds = await contract.getUserCreatedPackets(address);
      console.log('我创建的红包IDs:', createdIds);

      // 获取我领取的红包ID列表
      const claimedIds = await contract.getUserClaimedPackets(address);
      console.log('我领取的红包IDs:', claimedIds);

      // 获取创建的红包详细信息
      const createdData = await Promise.all(
        createdIds.map(async (id: any) => {
          const info = await contract.getPacketInfo(id);
          const [creator, totalAmount, count, remaining, createdAt, message, claimedCount, claimedAmount] = info;
          
          return {
            id: id.toString(),
            creator: creator,
            totalAmount: ethers.formatEther(totalAmount),
            count: Number(count),
            remaining: Number(remaining),
            createdAt: Number(createdAt),
            message: message,
            claimedCount: Number(claimedCount),
            claimedAmount: ethers.formatEther(claimedAmount)
          };
        })
      );

      // 获取领取的红包详细信息
      const claimedData = await Promise.all(
        claimedIds.map(async (id: any) => {
          const info = await contract.getPacketInfo(id);
          const [creator, totalAmount, count, remaining, createdAt, message, claimedCount, claimedAmount] = info;
          
          // 获取领取者列表，找出我领取的金额
          const claimersInfo = await contract.getPacketClaimers(id);
          const [addresses, amounts] = claimersInfo;
          
          let myClaimedAmount = '0';
          const myIndex = addresses.findIndex((addr: string) => addr.toLowerCase() === address.toLowerCase());
          if (myIndex !== -1) {
            myClaimedAmount = ethers.formatEther(amounts[myIndex]);
          }
          
          return {
            id: id.toString(),
            creator: creator,
            totalAmount: ethers.formatEther(totalAmount),
            count: Number(count),
            remaining: Number(remaining),
            createdAt: Number(createdAt),
            message: message,
            claimedCount: Number(claimedCount),
            claimedAmount: ethers.formatEther(claimedAmount),
            myClaimedAmount: myClaimedAmount
          };
        })
      );

      // 按创建时间倒序排列
      createdData.sort((a, b) => b.createdAt - a.createdAt);
      claimedData.sort((a, b) => b.createdAt - a.createdAt);

      setCreatedPackets(createdData);
      setClaimedPackets(claimedData);

      console.log('创建的红包:', createdData);
      console.log('领取的红包:', claimedData);

    } catch (err: any) {
      console.error('加载红包历史失败:', err);
      setError('加载失败: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (remaining: number, total: number) => {
    if (remaining === 0) {
      return (
        <span style={{
          background: '#dc3545',
          color: 'white',
          padding: '4px 8px',
          borderRadius: '12px',
          fontSize: '12px',
          fontWeight: 'bold'
        }}>
          已抢完
        </span>
      );
    } else {
      return (
        <span style={{
          background: '#28a745',
          color: 'white',
          padding: '4px 8px',
          borderRadius: '12px',
          fontSize: '12px',
          fontWeight: 'bold'
        }}>
          剩余 {remaining}
        </span>
      );
    }
  };

  const calculateStats = (packets: PacketData[]) => {
    const total = packets.length;
    let totalAmount = 0;
    
    if (activeTab === 'created') {
      totalAmount = packets.reduce((sum, packet) => sum + parseFloat(packet.totalAmount), 0);
    } else {
      totalAmount = packets.reduce((sum, packet) => sum + parseFloat(packet.myClaimedAmount || '0'), 0);
    }
    
    return { total, totalAmount };
  };

  const renderPacketCard = (packet: PacketData, isCreated: boolean) => (
    <div
      key={packet.id}
      style={{
        background: 'linear-gradient(135deg, #fff 0%, #f8f9fa 100%)',
        border: '1px solid #e9ecef',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '16px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
        transition: 'transform 0.2s ease',
        cursor: 'pointer'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.1)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)';
      }}
    >
      {/* 头部信息 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '16px',
        paddingBottom: '12px',
        borderBottom: '1px solid #eee'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <div style={{
            fontSize: '24px',
            background: isCreated ? 'linear-gradient(135deg, #ff9a8b, #fad0c4)' : 'linear-gradient(135deg, #a8edea, #fed6e3)',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            {isCreated ? '🧧' : '🎁'}
          </div>
          <div>
            <div style={{ fontWeight: 'bold', fontSize: '16px', color: '#333' }}>
              红包 #{packet.id}
            </div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              {new Date(packet.createdAt * 1000).toLocaleString()}
            </div>
          </div>
        </div>
        
        <div style={{ textAlign: 'right' }}>
          {getStatusBadge(packet.remaining, packet.count)}
          <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
            {packet.claimedCount}/{packet.count} 已领取
          </div>
        </div>
      </div>

      {/* 祝福语 */}
      <div style={{
        background: 'rgba(255,215,0,0.1)',
        padding: '12px',
        borderRadius: '8px',
        marginBottom: '16px',
        fontSize: '14px',
        fontStyle: 'italic',
        color: '#333',
        textAlign: 'center',
        border: '1px solid rgba(255,215,0,0.2)'
      }}>
        "{packet.message}"
      </div>

      {/* 统计信息 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: isCreated ? '1fr 1fr 1fr' : '1fr 1fr 1fr 1fr',
        gap: '16px',
        textAlign: 'center'
      }}>
        <div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#d2691e' }}>
            {packet.totalAmount}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>总金额(ETH)</div>
        </div>
        <div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#d2691e' }}>
            {packet.count}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>红包个数</div>
        </div>
        <div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#28a745' }}>
            {packet.claimedAmount}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>已分发(ETH)</div>
        </div>
        {!isCreated && packet.myClaimedAmount && (
          <div>
            <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#007bff' }}>
              {packet.myClaimedAmount}
            </div>
            <div style={{ fontSize: '12px', color: '#666' }}>我的收益(ETH)</div>
          </div>
        )}
      </div>

      {/* 创建者信息 */}
      {!isCreated && (
        <div style={{
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid #eee',
          fontSize: '12px',
          color: '#666',
          textAlign: 'center'
        }}>
          来自: {packet.creator.slice(0, 8)}...{packet.creator.slice(-6)}
        </div>
      )}
    </div>
  );

  if (!isConnected) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '60px 20px',
        color: '#666'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>📋</div>
        <p>请先连接钱包查看红包历史</p>
      </div>
    );
  }

  const createdStats = calculateStats(createdPackets);
  const claimedStats = calculateStats(claimedPackets);

  return (
    <div style={{ padding: '30px' }}>
      {/* 标签页切换 */}
      <div style={{
        display: 'flex',
        background: '#f8f9fa',
        borderRadius: '8px',
        padding: '4px',
        marginBottom: '24px',
        maxWidth: '400px',
        margin: '0 auto 24px auto'
      }}>
        <button
          onClick={() => setActiveTab('created')}
          style={{
            flex: 1,
            padding: '12px 20px',
            border: 'none',
            borderRadius: '6px',
            background: activeTab === 'created' ? 'white' : 'transparent',
            color: activeTab === 'created' ? '#333' : '#666',
            fontSize: '14px',
            fontWeight: activeTab === 'created' ? 'bold' : 'normal',
            cursor: 'pointer',
            boxShadow: activeTab === 'created' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
            transition: 'all 0.2s ease'
          }}
        >
          🧧 我发的红包 ({createdPackets.length})
        </button>
        <button
          onClick={() => setActiveTab('claimed')}
          style={{
            flex: 1,
            padding: '12px 20px',
            border: 'none',
            borderRadius: '6px',
            background: activeTab === 'claimed' ? 'white' : 'transparent',
            color: activeTab === 'claimed' ? '#333' : '#666',
            fontSize: '14px',
            fontWeight: activeTab === 'claimed' ? 'bold' : 'normal',
            cursor: 'pointer',
            boxShadow: activeTab === 'claimed' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
            transition: 'all 0.2s ease'
          }}
        >
          🎁 我抢的红包 ({claimedPackets.length})
        </button>
      </div>

      {/* 统计信息 */}
      <div style={{
        background: activeTab === 'created' ? 
          'linear-gradient(135deg, #ff9a8b 0%, #fad0c4 100%)' :
          'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
        padding: '20px',
        borderRadius: '12px',
        marginBottom: '24px',
        color: 'white',
        textAlign: 'center'
      }}>
        <div style={{ fontSize: '24px', marginBottom: '12px' }}>
          {activeTab === 'created' ? '🧧' : '🎁'}
        </div>
        <div style={{ fontSize: '32px', fontWeight: 'bold', marginBottom: '8px' }}>
          {activeTab === 'created' ? createdStats.total : claimedStats.total}
        </div>
        <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '12px' }}>
          {activeTab === 'created' ? '总共发出的红包' : '总共抢到的红包'}
        </div>
        <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
          💰 {activeTab === 'created' ? 
            createdStats.totalAmount.toFixed(6) : 
            claimedStats.totalAmount.toFixed(6)
          } ETH
        </div>
        <div style={{ fontSize: '12px', opacity: 0.8 }}>
          {activeTab === 'created' ? '总发放金额' : '总收益金额'}
        </div>
      </div>

      {/* 加载状态 */}
      {isLoading && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
          <div style={{ fontSize: '24px', marginBottom: '16px' }}>⏳</div>
          <p>加载红包历史中...</p>
        </div>
      )}

      {/* 错误信息 */}
      {error && (
        <div style={{
          background: '#f8d7da',
          color: '#721c24',
          padding: '16px',
          borderRadius: '8px',
          marginBottom: '20px',
          textAlign: 'center'
        }}>
          {error}
          <div style={{ marginTop: '12px' }}>
            <button
              onClick={loadPacketHistory}
              style={{
                background: '#dc3545',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              重试
            </button>
          </div>
        </div>
      )}

      {/* 红包列表 */}
      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        {!isLoading && !error && (
          <>
            {activeTab === 'created' ? (
              createdPackets.length > 0 ? (
                createdPackets.map(packet => renderPacketCard(packet, true))
              ) : (
                <div style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  background: '#f8f9fa',
                  borderRadius: '12px',
                  color: '#666'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>🧧</div>
                  <p>您还没有发过红包</p>
                  <p style={{ fontSize: '14px', opacity: 0.8 }}>
                    去发个红包分享快乐吧！
                  </p>
                </div>
              )
            ) : (
              claimedPackets.length > 0 ? (
                claimedPackets.map(packet => renderPacketCard(packet, false))
              ) : (
                <div style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  background: '#f8f9fa',
                  borderRadius: '12px',
                  color: '#666'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>🎁</div>
                  <p>您还没有抢过红包</p>
                  <p style={{ fontSize: '14px', opacity: 0.8 }}>
                    去抢个红包试试运气吧！
                  </p>
                </div>
              )
            )}
          </>
        )}
      </div>

      {/* 刷新按钮 */}
      {!isLoading && !error && (
        <div style={{ textAlign: 'center', marginTop: '30px' }}>
          <button
            onClick={loadPacketHistory}
            style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            🔄 刷新历史记录
          </button>
        </div>
      )}
    </div>
  );
};

export default PacketHistory;