import React, { useState } from 'react';


interface Props {
  isConnected: boolean;
  address: string;
}

const USDTLogs: React.FC<Props> = ({ isConnected, address }) => {
  const [contractAddress, setContractAddress] = useState('0x7169D38820dfd117C3FA1f22a697dBA58d90BA06');
  const handleUSDTTransfer = async () => {
    alert('USDT转账功能需要集成USDT合约，这里只是演示界面');
  };

  return (
    <div>

      <div className="form-group">
        <label className="form-label">USDT 合约地址</label>
        <input
          type="text"
          className="form-input"
          value={contractAddress}
          onChange={(e) => setContractAddress(e.target.value)}
          placeholder="0x..."
        />
      </div>

      <div className="form-group">
        <label className="form-label">转账金额 (USDT)</label>
        <input
          type="number"
          className="form-input"
          placeholder="100"
        />
      </div>

      <div className="form-group">
        <label className="form-label">接收方地址</label>
        <input
          type="text"
          className="form-input"
          placeholder="0x..."
        />
      </div>

      <div className="form-group">
        <label className="form-label">数据附言 (可选)</label>
        <textarea
          className="form-input form-textarea"
          placeholder="输入附加信息"
        />
      </div>

      <button
        onClick={handleUSDTTransfer}
        className="btn btn-primary"
        disabled={!isConnected}
      >
        发送USDT
      </button>
    </div>
  );
};

export default USDTLogs;