import React, { useState } from 'react';
import { ethers } from 'ethers';


interface Props {
  isConnected: boolean;
  address: string;
}

const DirectTransfer: React.FC<Props> = ({ isConnected, address }) => {
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [dataText, setDataText] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (!isConnected) {
      setError('请先连接钱包');
      setIsLoading(false);
      return;
    }

    if (!ethers.isAddress(recipient)) {
      setError('请输入有效的以太坊地址');
      setIsLoading(false);
      return;
    }

    if (!amount || parseFloat(amount) <= 0) {
      setError('请输入有效的转账金额');
      setIsLoading(false);
      return;
    }

    try {
      // 获取provider和signer
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        
        // 准备交易数据
        const dataHex = dataText ? ethers.hexlify(ethers.toUtf8Bytes(dataText)) : '0x';
        
        const tx = await signer.sendTransaction({
          to: recipient,
          value: ethers.parseEther(amount),
          data: dataHex,
        });

        alert(`交易已发送！哈希: ${tx.hash}`);
        setRecipient('');
        setAmount('');
        setDataText('');
        setError('');
      } else {
        setError('请安装MetaMask钱包');
      }
    } catch (err: any) {
      setError(err.message || '交易发送失败');
    }
    
    setIsLoading(false);
  };

  return (
    <div>
      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">接收方地址</label>
          <input
            type="text"
            className="form-input"
            placeholder="0x..."
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">转账金额 (ETH)</label>
          <input
            type="number"
            step="0.000001"
            className="form-input"
            placeholder="0.001"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">数据留言 (可选)</label>
          <textarea
            className="form-input form-textarea"
            placeholder="输入要附加到交易的文本数据"
            value={dataText}
            onChange={(e) => setDataText(e.target.value)}
          />
        </div>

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
            '发起转账'
          )}
        </button>
      </form>
    </div>
  );
};

export default DirectTransfer;