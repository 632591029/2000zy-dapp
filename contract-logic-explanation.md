# 合约事件监听逻辑解释

## 1. 你自己的 SimpleStorage 合约 ✅

```mermaid
graph TD
    A[你的 SimpleStorage 合约] --> B[emit DataStored事件]
    B --> C[The Graph 索引你的合约]
    C --> D[前端查询 The Graph]
    D --> E[显示你的合约数据]
```

### 代码流程：
```solidity
// 你的合约 SimpleStorage.sol
contract SimpleStorage {
    event DataStored(address sender, string data, uint256 timestamp, uint256 counter);
    
    function storeData(string memory _data) public {
        // ... 逻辑
        emit DataStored(msg.sender, _data, block.timestamp, counter);
    }
}
```

```yaml
# 你的 subgraph.yaml
dataSources:
  - name: SimpleStorage
    source:
      address: "0xb6b9e954604db7939781458D006934D4038f3479"  # 你的合约地址
      abi: SimpleStorage
```

## 2. USDT 转账监听 🏦

```mermaid
graph TD
    A[USDT 官方合约] --> B[emit Transfer事件]
    B --> C[The Graph 索引 USDT 合约]
    C --> D[前端查询 USDT 数据]
    D --> E[显示 USDT 转账记录]
```

### 关键区别：

| 项目 | 你的合约 | USDT 合约 |
|-----|---------|----------|
| **合约地址** | 你部署的地址 | USDT 官方地址 |
| **合约控制权** | 你拥有 | Tether 公司拥有 |
| **事件** | `DataStored` | `Transfer` |
| **Subgraph** | 监听你的合约 | 监听 USDT 合约 |

### USDT 转账流程：
```javascript
// 1. 用户在你的前端输入转账信息
const recipient = "0x...";
const amount = "100"; // 用户输入 100 USDT

// 2. 前端调用 USDT 合约
const usdtContract = new ethers.Contract(USDT_ADDRESS, ERC20_ABI, signer);
await usdtContract.transfer(recipient, parseUnits(amount, 6));

// 3. USDT 合约自动发出 Transfer 事件
// event Transfer(address indexed from, address indexed to, uint256 value);

// 4. The Graph 索引这个 Transfer 事件

// 5. 前端查询 The Graph 显示转账记录
```

## 3. 两个 Subgraph 的区别

### 你的 SimpleStorage Subgraph：
```graphql
type DataStoredEvent @entity {
  id: ID!
  sender: Bytes!
  data: String!
  timestamp: BigInt!
  counter: BigInt!
}
```

### USDT Transfer Subgraph：
```graphql  
type Transfer @entity {
  id: ID!
  from: Bytes!
  to: Bytes!
  value: BigInt!
  blockNumber: BigInt!
  transactionHash: Bytes!
}
```

## 4. 实际应用场景

### 场景 A: 用户使用你的 DApp 存储数据
```
用户 → 你的前端 → 你的 SimpleStorage 合约 → emit DataStored → 你的 Subgraph
```

### 场景 B: 用户使用你的 DApp 转账 USDT  
```
用户 → 你的前端 → USDT 官方合约 → emit Transfer → USDT Subgraph
```

## 5. 核心理解 🎯

**你的合约**：
- 你写代码，你部署，你控制
- `emit DataStored(...)` 是你写的
- Subgraph 监听你的合约地址

**USDT 转账**：
- USDT 公司的合约，你只是调用
- `emit Transfer(...)` 是 USDT 合约自带的
- Subgraph 监听 USDT 合约地址

两者都通过链上事件工作，但监听的是不同的合约！