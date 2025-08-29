import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const RED_PACKET_ADDRESS = '0x735e63c2183044C9fD2e9A5a2E7f413AEcfD17dF';
const RED_PACKET_ABI = [
  "function getContractStats() external view returns (uint256 totalPackets, uint256 totalAmount, uint256 nextId)",
  "function getPacketInfo(uint256 _packetId) external view returns (address creator, uint256 totalAmount, uint256 count, uint256 remaining, uint256 createdAt, string memory message, uint256 claimedCount, uint256 claimedAmount)",
  "function canUserClaim(uint256 _packetId, address _user) external view returns (bool canClaim, uint8 reason)",
  "function claimPacket(uint256 _packetId) external",
  "event PacketCreated(uint256 indexed packetId, address indexed creator, uint256 totalAmount, uint256 count, string message)",
  "event PacketClaimed(uint256 indexed packetId, address indexed claimer, uint256 amount, uint256 remaining)",
  "event PacketEmpty(uint256 indexed packetId)"
];

interface Props {
  isConnected: boolean;
  address: string;
  currentNetwork: string;
}

interface AvailablePacket {
  id: string;
  creator: string;
  totalAmount: string;
  count: number;
  remaining: number;
  createdAt: number;
  message: string;
  canClaim: boolean;
  reason: number;
}

const RedPacketSquare: React.FC<Props> = ({ isConnected, address, currentNetwork }) => {
  const [availablePackets, setAvailablePackets] = useState<AvailablePacket[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [claimingPacket, setClaimingPacket] = useState<string>('');
  const [contractStats, setContractStats] = useState<{total: number, amount: string} | null>(null);
  const [claimResults, setClaimResults] = useState<{[key: string]: {success: boolean, message: string, amount?: string}}>({});

  useEffect(() => {
    if (isConnected && address) {
      loadAvailablePackets();
      startListening();
    }
    return () => stopListening();
  }, [isConnected, address]);

  // 启动事件监听
  const startListening = async () => {
    try {
      if (!window.ethereum) return;
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, provider);
      
      // 监听新红包创建
      contract.on('PacketCreated', (packetId, creator, totalAmount, count, message) => {
        console.log('新红包创建:', packetId.toString());
        // 延迟刷新，等待区块确认
        setTimeout(() => loadAvailablePackets(), 2000);
      });
      
      // 监听红包被抢
      contract.on('PacketClaimed', (packetId, claimer, amount, remaining) => {
        console.log('红包被抢:', packetId.toString(), '剩余:', remaining.toString());
        // 实时更新红包状态
        setTimeout(() => loadAvailablePackets(), 1000);
      });
      
      // 监听红包抢完
      contract.on('PacketEmpty', (packetId) => {
        console.log('红包抢完:', packetId.toString());
        setTimeout(() => loadAvailablePackets(), 1000);
      });
      
    } catch (err) {
      console.error('启动监听失败:', err);
    }
  };

  const stopListening = () => {
    // ethers.js 会自动清理监听器
  };

  // 加载可用红包列表
  const loadAvailablePackets = async () => {
    setIsLoading(true);
    
    try {
      if (!window.ethereum) return;
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, provider);
      
      // 获取合约统计信息
      const [totalPackets, totalAmount, nextId] = await contract.getContractStats();
      
      const currentId = Number(nextId) - 1;
      const packets: AvailablePacket[] = [];
      let availableCount = 0;
      let availableAmount = 0;
      
      // 从最新的红包开始查找，最多查找50个，但只显示有剩余的20个
      let foundCount = 0;
      let searchCount = 0;
      const maxSearch = 50; // 最多搜索50个红包
      const maxDisplay = 20; // 最多显示20个可抢红包
      
      for (let id = currentId; id >= 1 && foundCount < maxDisplay && searchCount < maxSearch; id--) {
        searchCount++;
        try {
          const info = await contract.getPacketInfo(id);
          const [creator, totalAmount, count, remaining, createdAt, message, claimedCount, claimedAmount] = info;
          
          // 只处理还有剩余的红包
          if (remaining > 0) {
            // 检查用户是否可以抢这个红包
            const [canClaim, reason] = await contract.canUserClaim(id, address);
            
            packets.push({
              id: id.toString(),
              creator: creator,
              totalAmount: ethers.formatEther(totalAmount),
              count: Number(count),
              remaining: Number(remaining),
              createdAt: Number(createdAt),
              message: message,
              canClaim: canClaim,
              reason: Number(reason)
            });
            
            // 统计可抢红包（不是自己的）
            if (canClaim) {
              availableCount++;
              availableAmount += parseFloat(ethers.formatEther(totalAmount)) * (Number(remaining) / Number(count));
            }
            
            foundCount++;
          }
        } catch (err) {
          // 红包不存在，跳过
          continue;
        }
      }
      
      // 设置统计信息（显示实际可抢的数据）
      setContractStats({
        total: Number(totalPackets),
        amount: availableAmount.toFixed(4)
      });
      
      setAvailablePackets(packets);
      console.log('加载了', packets.length, '个可用红包，其中', availableCount, '个可抢');
      
    } catch (err: any) {
      console.error('加载红包失败:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // 抢红包
  const handleClaimPacket = async (packetId: string) => {
    setClaimingPacket(packetId);
    setClaimResults(prev => ({...prev, [packetId]: {success: false, message: '抢红包中...'}}));
    
    try {
      if (!window.ethereum) throw new Error('请安装 MetaMask');
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, signer);
      
      console.log('抢红包:', packetId);
      
      // 监听事件结果
      let eventResult = '';
      const handleClaimed = (eventPacketId: any, claimer: any, amount: any) => {
        if (eventPacketId.toString() === packetId && claimer.toLowerCase() === address.toLowerCase()) {
          eventResult = ethers.formatEther(amount);
        }
      };
      
      contract.once('PacketClaimed', handleClaimed);
      
      // 发送交易
      const tx = await contract.claimPacket(packetId);
      const receipt = await tx.wait();
      
      // 等待事件结果
      setTimeout(() => {
        if (eventResult) {
          setClaimResults(prev => ({
            ...prev, 
            [packetId]: {
              success: true, 
              message: '🎉 抢红包成功！', 
              amount: eventResult
            }
          }));
        } else {
          setClaimResults(prev => ({
            ...prev, 
            [packetId]: {
              success: true, 
              message: '✅ 抢红包成功！'
            }
          }));
        }
      }, 1000);
      
    } catch (err: any) {
      console.error('抢红包失败:', err);
      
      let message = '抢红包失败: ' + err.message;
      if (err.code === 'USER_REJECTED') {
        message = '用户取消了交易';
      }
      
      setClaimResults(prev => ({
        ...prev, 
        [packetId]: {success: false, message}
      }));
    } finally {
      setClaimingPacket('');
    }
  };

  const getReasonText = (reason: number) => {
    const reasons = [
      '可以抢',
      '红包不存在',  
      '已抢完',
      '已抢过',
      '自己的红包'
    ];
    return reasons[reason] || '未知状态';
  };

  const getTimeAgo = (timestamp: number) => {
    const now = Date.now() / 1000;
    const diff = now - timestamp;
    
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
    return `${Math.floor(diff / 86400)}天前`;
  };

  return (
    <div style={{ padding: '30px' }}>
      {/* 头部统计 */}
      <div style={{
        background: 'linear-gradient(135deg, #ff9a8b 0%, #fad0c4 100%)',
        padding: '24px',
        borderRadius: '12px',
        marginBottom: '24px',
        color: 'white',
        textAlign: 'center'
      }}>
        <div style={{ fontSize: '32px', marginBottom: '12px' }}>🏮</div>
        <h2 style={{ margin: '0 0 12px 0' }}>红包广场</h2>
        <p style={{ margin: '0 0 16px 0', opacity: 0.9 }}>实时显示最新红包，快来抢吧！</p>
        
        {contractStats && (
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '32px',
            marginTop: '16px'
          }}>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                {contractStats.total}
              </div>
              <div style={{ fontSize: '14px', opacity: 0.8 }}>
                总红包数
              </div>
            </div>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                {parseFloat(contractStats.amount).toFixed(2)}
              </div>
              <div style={{ fontSize: '14px', opacity: 0.8 }}>
                总金额(ETH)
              </div>
            </div>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                {availablePackets.filter(p => p.canClaim).length}
              </div>
              <div style={{ fontSize: '14px', opacity: 0.8 }}>
                可抢红包
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 刷新按钮 */}
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <button
          onClick={loadAvailablePackets}
          disabled={isLoading}
          style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '8px',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: 'bold'
          }}
        >
          {isLoading ? '⏳ 加载中...' : '🔄 刷新红包'}
        </button>
      </div>

      {/* 红包列表 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
        gap: '20px',
        maxWidth: '1200px',
        margin: '0 auto'
      }}>
        {availablePackets.map((packet) => (
          <div
            key={packet.id}
            style={{
              background: 'linear-gradient(135deg, #fff8f0 0%, #ffe4b5 100%)',
              border: '2px solid #ffd700',
              borderRadius: '12px',
              padding: '20px',
              position: 'relative',
              boxShadow: '0 4px 15px rgba(255,215,0,0.2)',
              transition: 'transform 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {/* 红包头部 */}
            <div style={{
              textAlign: 'center',
              marginBottom: '16px',
              paddingBottom: '12px',
              borderBottom: '1px solid rgba(255,215,0,0.3)'
            }}>
              <div style={{ fontSize: '24px', marginBottom: '8px' }}>🧧</div>
              <div style={{ fontSize: '14px', color: '#b8860b', marginBottom: '4px' }}>
                红包 #{packet.id} · {getTimeAgo(packet.createdAt)}
              </div>
              <div style={{ fontSize: '12px', color: '#666' }}>
                来自 {packet.creator.slice(0,6)}...{packet.creator.slice(-4)}
              </div>
            </div>

            {/* 祝福语 */}
            <div style={{
              textAlign: 'center',
              fontSize: '14px',
              color: '#333',
              fontStyle: 'italic',
              marginBottom: '16px',
              padding: '10px',
              background: 'rgba(255,255,255,0.7)',
              borderRadius: '6px',
              minHeight: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              "{packet.message}"
            </div>

            {/* 红包信息 */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              marginBottom: '16px',
              fontSize: '13px'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 'bold', color: '#d2691e', fontSize: '16px' }}>
                  {packet.totalAmount}
                </div>
                <div style={{ color: '#666' }}>总金额(ETH)</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 'bold', color: '#d2691e', fontSize: '16px' }}>
                  {packet.remaining}/{packet.count}
                </div>
                <div style={{ color: '#666' }}>剩余/总数</div>
              </div>
            </div>

            {/* 抢红包按钮 */}
            <button
              onClick={() => handleClaimPacket(packet.id)}
              disabled={
                !packet.canClaim || 
                claimingPacket === packet.id || 
                packet.remaining === 0
              }
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                border: 'none',
                background: packet.canClaim && packet.remaining > 0 ? 
                  'linear-gradient(135deg, #ff6b6b 0%, #ffa500 100%)' : 
                  'linear-gradient(135deg, #ccc 0%, #999 100%)',
                color: 'white',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: packet.canClaim && packet.remaining > 0 && claimingPacket !== packet.id ? 
                  'pointer' : 'not-allowed',
                marginBottom: '12px'
              }}
            >
              {claimingPacket === packet.id ? '⏳ 抢红包中...' :
               packet.remaining === 0 ? '😔 已抢完' :
               !packet.canClaim ? `❌ ${getReasonText(packet.reason)}` :
               '🎁 立即抢红包'}
            </button>

            {/* 抢红包结果 */}
            {claimResults[packet.id] && (
              <div style={{
                background: claimResults[packet.id].success ? 
                  'linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%)' : 
                  'linear-gradient(135deg, #f8d7da 0%, #f5c6cb 100%)',
                color: claimResults[packet.id].success ? '#155724' : '#721c24',
                padding: '10px',
                borderRadius: '6px',
                textAlign: 'center',
                fontSize: '14px',
                border: `1px solid ${claimResults[packet.id].success ? '#c3e6cb' : '#f5c6cb'}`
              }}>
                <div style={{ fontWeight: 'bold' }}>
                  {claimResults[packet.id].message}
                </div>
                {claimResults[packet.id].amount && (
                  <div style={{ fontSize: '16px', fontWeight: 'bold', marginTop: '4px' }}>
                    +{claimResults[packet.id].amount} ETH
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 空状态 */}
      {!isLoading && availablePackets.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          color: '#666'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '20px' }}>🧧</div>
          <h3>暂无可抢的红包</h3>
          <p>等待其他用户发红包，或者你来发第一个吧！</p>
        </div>
      )}
    </div>
  );
};

export default RedPacketSquare;