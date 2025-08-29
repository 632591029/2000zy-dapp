import { useState, useEffect, useCallback } from 'react';
import { querySubgraph, GET_DATA_STORED_EVENTS_QUERY, DataStoredEvent, GetDataStoredEventsResponse } from '../graphql/client';

interface EventLog {
  transactionHash: string;
  blockNumber: number;
  sender: string;
  data: string;
  timestamp: number;
  counter: number;
}

interface UseSubgraphEventsResult {
  eventLogs: EventLog[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export const useSubgraphEvents = (chainId: string): UseSubgraphEventsResult => {
  const [eventLogs, setEventLogs] = useState<EventLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const transformSubgraphData = (data: DataStoredEvent[]): EventLog[] => {
    return data.map(event => ({
      transactionHash: event.transactionHash,
      blockNumber: parseInt(event.blockNumber),
      sender: event.sender,
      data: event.data,
      timestamp: parseInt(event.timestamp),
      counter: parseInt(event.counter)
    }));
  };

  const fetchEvents = useCallback(async () => {
    // 只对测试网使用 The Graph
    if (chainId === '31337') {
      return; // 本地网络不使用 subgraph
    }

    setIsLoading(true);
    setError(null);

    try {
      const data = await querySubgraph(GET_DATA_STORED_EVENTS_QUERY, {
        first: 50,
        orderBy: "blockNumber",
        orderDirection: "desc"
      });

      if (data?.dataStoredEvents) {
        const transformedEvents = transformSubgraphData(data.dataStoredEvents);
        setEventLogs(transformedEvents);
      }
    } catch (err: any) {
      console.error('Subgraph query error:', err);
      setError(`获取链上数据失败: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [chainId]);

  useEffect(() => {
    if (chainId && chainId !== '31337') {
      fetchEvents();
    }
  }, [chainId, fetchEvents]);

  // 定期刷新数据（每30秒）
  useEffect(() => {
    if (chainId && chainId !== '31337') {
      const interval = setInterval(fetchEvents, 30000);
      return () => clearInterval(interval);
    }
  }, [chainId, fetchEvents]);

  return {
    eventLogs,
    isLoading,
    error,
    refetch: fetchEvents,
  };
};