import React, { useState } from 'react';
import { ethers } from 'ethers';

// 合约配置 (需要根据实际部署地址修改)
const RED_PACKET_ADDRESS = '0x735e63c2183044C9fD2e9A5a2E7f413AEcfD17dF'; // Sepolia 测试网地址
const RED_PACKET_ABI = [
  "function createPacket(uint256 _count, string memory _message) external payable returns (uint256)",
  "event PacketCreated(uint256 indexed packetId, address indexed creator, uint256 totalAmount, uint256 count, string message)"
];

interface Props {
  isConnected: boolean;
  address: string;
  currentNetwork: string;
}

const CreatePacket: React.FC<Props> = ({ isConnected, address, currentNetwork }) => {
  const [amount, setAmount] = useState<string>('');
  const [count, setCount] = useState<string>('');
  const [message, setMessage] = useState<string>('恭喜发财，红包来啦！');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [success, setSuccess] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [createdPacketId, setCreatedPacketId] = useState<string>('');

  const handleCreatePacket = async () => {
    if (!amount || !count || !message.trim()) {
      setError('请填写完整信息');
      return;
    }

    const packetCount = parseInt(count);
    const totalAmount = parseFloat(amount);

    if (packetCount <= 0 || packetCount > 100) {
      setError('红包个数必须在 1-100 之间');
      return;
    }

    if (totalAmount <= 0) {
      setError('红包金额必须大于 0');
      return;
    }

    if (message.length > 100) {
      setError('祝福语不能超过100个字符');
      return;
    }

    setIsCreating(true);
    setError('');
    setSuccess('');
    setCreatedPacketId('');

    try {
      if (!window.ethereum) {
        throw new Error('请安装 MetaMask');
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(RED_PACKET_ADDRESS, RED_PACKET_ABI, signer);

      // 估算 gas 费用
      const amountInWei = ethers.parseEther(amount);
      const estimatedGas = await contract.createPacket.estimateGas(packetCount, message, {
        value: amountInWei
      });

      console.log('创建红包:', {
        totalAmount: amount + ' ETH',
        count: packetCount,
        message: message,
        estimatedGas: estimatedGas.toString()
      });

      // 创建红包
      const tx = await contract.createPacket(packetCount, message, {
        value: amountInWei
      });

      setSuccess(`交易已提交，哈希: ${tx.hash}`);
      console.log('交易已提交:', tx.hash);

      // 等待确认
      const receipt = await tx.wait();
      console.log('交易已确认，区块:', receipt.blockNumber);

      // 从交易收据中获取红包ID
      const packetCreatedEvent = receipt.logs.find((log: any) => {
        try {
          const parsed = contract.interface.parseLog(log);
          return parsed?.name === 'PacketCreated';
        } catch {
          return false;
        }
      });

      if (packetCreatedEvent) {
        const parsed = contract.interface.parseLog(packetCreatedEvent);
        const packetId = parsed?.args[0].toString();
        setCreatedPacketId(packetId);
        setSuccess(`🎉 红包创建成功！红包ID: ${packetId}`);
      } else {
        setSuccess('✅ 红包创建成功！');
      }

      // 清空表单
      setAmount('');
      setCount('');
      setMessage('恭喜发财，红包来啦！');

    } catch (err: any) {
      console.error('创建红包失败:', err);
      
      let errorMsg = err.message;
      if (err.code === 'INSUFFICIENT_FUNDS') {
        errorMsg = 'ETH 余额不足';
      } else if (err.code === 'USER_REJECTED') {
        errorMsg = '用户取消了交易';
      }
      
      setError(`❌ 创建失败: ${errorMsg}`);
    } finally {
      setIsCreating(false);
    }
  };

  // 计算平均每个红包的金额
  const calculateAverage = () => {
    if (!amount || !count) return '0';
    const avg = parseFloat(amount) / parseInt(count);
    return isNaN(avg) ? '0' : avg.toFixed(6);
  };

  return (
    <div style={{ padding: '30px' }}>
      <div style={{
        textAlign: 'center',
        marginBottom: '30px'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>🧧</div>
        <h2 style={{ margin: '0 0 8px 0', color: '#333' }}>发红包</h2>
        <p style={{ margin: 0, color: '#666' }}>发个红包，分享快乐</p>
      </div>

      <div style={{ maxWidth: '400px', margin: '0 auto' }}>
        {/* 红包金额 */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ 
            display: 'block', 
            marginBottom: '8px', 
            fontWeight: 'bold',
            color: '#333'
          }}>
            红包总金额 (ETH):
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.01"
            step="0.001"
            min="0"
            style={{
              width: '100%',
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
        </div>

        {/* 红包个数 */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ 
            display: 'block', 
            marginBottom: '8px', 
            fontWeight: 'bold',
            color: '#333'
          }}>
            红包个数:
          </label>
          <input
            type="number"
            value={count}
            onChange={(e) => setCount(e.target.value)}
            placeholder="5"
            min="1"
            max="100"
            style={{
              width: '100%',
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
          <small style={{ color: '#666', fontSize: '12px' }}>
            单个红包平均约 {calculateAverage()} ETH
          </small>
        </div>

        {/* 祝福语 */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ 
            display: 'block', 
            marginBottom: '8px', 
            fontWeight: 'bold',
            color: '#333'
          }}>
            祝福语:
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="恭喜发财，红包来啦！"
            maxLength={100}
            rows={3}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '2px solid #ddd',
              fontSize: '14px',
              outline: 'none',
              resize: 'vertical',
              transition: 'border-color 0.3s ease'
            }}
            onFocus={(e) => e.target.style.borderColor = '#ff9a8b'}
            onBlur={(e) => e.target.style.borderColor = '#ddd'}
          />
          <small style={{ color: '#666', fontSize: '12px' }}>
            {message.length}/100 字符
          </small>
        </div>

        {/* 预览信息 */}
        {amount && count && (
          <div style={{
            background: 'linear-gradient(135deg, #fff5f5 0%, #fed7d7 100%)',
            padding: '16px',
            borderRadius: '8px',
            marginBottom: '24px',
            border: '1px solid #fbb6ce'
          }}>
            <div style={{ fontSize: '14px', color: '#333', marginBottom: '8px', fontWeight: 'bold' }}>
              红包预览:
            </div>
            <div style={{ fontSize: '13px', color: '#666', lineHeight: '1.6' }}>
              • 总金额: <strong>{amount} ETH</strong><br/>
              • 红包个数: <strong>{count} 个</strong><br/>
              • 单个约: <strong>{calculateAverage()} ETH</strong><br/>
              • 祝福语: <strong>"{message}"</strong>
            </div>
          </div>
        )}

        {/* 创建按钮 */}
        <button
          onClick={handleCreatePacket}
          disabled={isCreating || !amount || !count}
          style={{
            width: '100%',
            padding: '16px',
            borderRadius: '8px',
            border: 'none',
            background: isCreating ? 
              'linear-gradient(135deg, #ccc 0%, #999 100%)' : 
              'linear-gradient(135deg, #ff9a8b 0%, #fad0c4 100%)',
            color: 'white',
            fontSize: '18px',
            fontWeight: 'bold',
            cursor: isCreating ? 'not-allowed' : 'pointer',
            transition: 'all 0.3s ease',
            boxShadow: '0 4px 15px rgba(0,0,0,0.1)'
          }}
        >
          {isCreating ? '⏳ 创建中...' : '🧧 发红包'}
        </button>

        {/* 状态消息 */}
        {error && (
          <div style={{
            background: '#f8d7da',
            color: '#721c24',
            padding: '12px',
            borderRadius: '8px',
            marginTop: '16px',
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
            borderRadius: '8px',
            marginTop: '16px',
            border: '1px solid #c3e6cb'
          }}>
            {success}
          </div>
        )}

        {/* 红包ID展示 */}
        {createdPacketId && (
          <div style={{
            background: 'linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%)',
            padding: '16px',
            borderRadius: '8px',
            marginTop: '16px',
            textAlign: 'center',
            border: '1px solid #2196f3'
          }}>
            <div style={{ fontSize: '14px', color: '#333', marginBottom: '8px' }}>
              🎁 分享红包ID给朋友:
            </div>
            <div style={{
              fontSize: '20px',
              fontWeight: 'bold',
              color: '#1976d2',
              fontFamily: 'monospace',
              padding: '8px',
              background: 'rgba(255,255,255,0.7)',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
            onClick={() => navigator.clipboard.writeText(createdPacketId)}
            title="点击复制"
            >
              {createdPacketId}
            </div>
            <div style={{ fontSize: '12px', color: '#666', marginTop: '8px' }}>
              点击复制红包ID
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CreatePacket;