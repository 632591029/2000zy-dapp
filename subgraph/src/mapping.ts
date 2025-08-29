import { DataStored } from "../generated/SimpleStorage/SimpleStorage"
import { DataStoredEvent } from "../generated/schema"

export function handleDataStored(event: DataStored): void {
  // 创建唯一ID：交易哈希 + 日志索引
  let id = event.transaction.hash.concatI32(event.logIndex.toI32())
  
  // 创建新的事件实体
  let entity = new DataStoredEvent(id.toHexString())
  
  // 设置事件数据
  entity.sender = event.params.sender
  entity.data = event.params.data
  entity.timestamp = event.params.timestamp
  entity.counter = event.params.counter
  
  // 设置区块和交易信息
  entity.blockNumber = event.block.number
  entity.transactionHash = event.transaction.hash
  entity.gasPrice = event.transaction.gasPrice
  entity.gasUsed = event.receipt!.gasUsed
  
  // 保存到The Graph
  entity.save()
}
// contart.stroreData("ceshi")
// emit stroreData()
// the graph - DataStoredEvent 
// handleDataStored - 存储数据
// grphqlapi - 查询数据