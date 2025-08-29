// The Graph subgraph endpoint
const GRAPH_ENDPOINT = 'https://api.studio.thegraph.com/query/119716/ydweb-3-subgraph/v0.0.1';

// GraphQL query
export const GET_DATA_STORED_EVENTS_QUERY = `
  query GetDataStoredEvents($first: Int = 50, $orderBy: String = "blockNumber", $orderDirection: String = "desc") {
    dataStoredEvents(
      first: $first
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      id
      sender
      data
      counter
      timestamp
      blockNumber
      transactionHash
    }
  }
`;

// Types
export interface DataStoredEvent {
  id: string;
  sender: string;
  data: string;
  counter: string;
  timestamp: string;
  blockNumber: string;
  transactionHash: string;
}

export interface GetDataStoredEventsResponse {
  dataStoredEvents: DataStoredEvent[];
}

// Simple GraphQL client using fetch
export const querySubgraph = async (query: string, variables?: any): Promise<GetDataStoredEventsResponse> => {
  try {
    const response = await fetch(GRAPH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    
    if (result.errors) {
      throw new Error(result.errors.map((e: any) => e.message).join(', '));
    }

    return result.data;
  } catch (error) {
    console.error('GraphQL query error:', error);
    throw error;
  }
};