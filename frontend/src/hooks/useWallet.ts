import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

/**
 * 钱包连接状态管理 Hook
 * 
 * 功能：
 * - 自动检查钱包连接状态
 * - 手动连接/断开钱包
 * - 记住用户的断开选择（避免刷新后自动连接）
 */
export const useWallet = () => {
  // 钱包地址
  const [address, setAddress] = useState<string>('');
  // 连接状态
  const [isConnected, setIsConnected] = useState(false);
  // Ethers.js Provider 实例
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  // 当前网络
  const [currentNetwork, setCurrentNetwork] = useState<string>('');

  // 组件加载时检查钱包连接状态
  useEffect(() => {
    checkConnection();
  }, []);

  /**
   * 检查钱包连接状态
   * - 如果用户手动断开过连接，则不自动连接
   * - 否则检查 MetaMask 是否已授权，自动连接
   */
  const checkConnection = async () => {
    // 检查是否手动断开过连接（从本地存储读取）
    const isManuallyDisconnected = localStorage.getItem('walletDisconnected') === 'true';
    if (isManuallyDisconnected) {
      return; // 用户手动断开过，不自动连接
    }

    // 检查是否安装了 MetaMask
    if (typeof window.ethereum !== 'undefined') {
      try {
        // 创建 Provider 实例
        const provider = new ethers.BrowserProvider(window.ethereum);
        // 获取已连接的账户列表
        const accounts = await provider.listAccounts();
        
        // 如果有已连接的账户，自动设置连接状态
        if (accounts.length > 0) {
          setAddress(accounts[0].address);
          setIsConnected(true);
          setProvider(provider);
          // 获取当前网络
          const networkName = await getCurrentNetworkFromProvider(provider);
          setCurrentNetwork(networkName);
          console.log('自动连接成功，当前网络:', networkName);
        }
      } catch (error) {
        console.error('检查钱包连接失败:', error);
      }
    }
  };

  /**
   * 手动连接钱包
   * - 请求用户授权访问钱包
   * - 获取钱包地址并设置连接状态
   */
  const connect = async () => {
    // 检查是否安装了 MetaMask
    if (typeof window.ethereum !== 'undefined') {
      try {
        // 请求用户授权访问钱包账户
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        
        // 创建 Provider 和 Signer 实例
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const address = await signer.getAddress();
        
        // 设置连接状态
        setAddress(address);
        setIsConnected(true);
        setProvider(provider);
        
        // 获取当前网络
        const networkName = await getCurrentNetworkFromProvider(provider);
        setCurrentNetwork(networkName);
        console.log('手动连接成功，当前网络:', networkName);
        
        // 清除之前的断开连接标记（恢复自动连接）
        localStorage.removeItem('walletDisconnected');
      } catch (error) {
        console.error('钱包连接失败:', error);
        throw error;
      }
    } else {
      throw new Error('请安装MetaMask钱包');
    }
  };

  /**
   * 断开钱包连接
   * - 清空本地连接状态
   * - 标记为手动断开（防止刷新后自动连接）
   */
  const disconnect = () => {
    // 清空连接状态
    setAddress('');
    setIsConnected(false);
    setProvider(null);
    
    // 在本地存储中标记为手动断开连接
    // 这样刷新页面后不会自动重新连接
    localStorage.setItem('walletDisconnected', 'true');
  };

  /**
   * 切换网络
   * @param targetNetwork 目标网络 ('Sepolia' | '本地')
   */
  const switchNetwork = async (targetNetwork: string) => {
    if (typeof window.ethereum === 'undefined') {
      throw new Error('请安装MetaMask钱包');
    }

    const networks: Record<string, { chainId: string; rpcUrl?: string; chainName?: string; nativeCurrency?: any }> = {
      'Ethereum 主网': {
        chainId: '0x1' // MetaMask 已有主网配置
      },
      'Sepolia': {
        chainId: '0xaa36a7', // MetaMask 已有 Sepolia 配置
        chainName: 'Sepolia Test Network' // 只有在 MetaMask 没有时才需要
      },
      '本地': {
        chainId: '0x7a69', // 31337 in hex (Hardhat default)
        rpcUrl: 'http://127.0.0.1:8545',
        chainName: 'Hardhat Local Network',
        nativeCurrency: {
          name: 'ETH',
          symbol: 'ETH',
          decimals: 18
        }
      }
    };

    const network = networks[targetNetwork];
    if (!network) return;

    try {
      // 尝试切换到目标网络
      console.log(`尝试切换到 ${targetNetwork} 网络，Chain ID: ${network.chainId}`);
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: network.chainId }],
      });
      setCurrentNetwork(targetNetwork);
      console.log(`成功切换到 ${targetNetwork} 网络`);
    } catch (switchError: any) {
      console.log(`切换失败，错误码: ${switchError.code}，尝试添加网络`);
      // 如果网络不存在，尝试添加网络
      if (switchError.code === 4902) {
        try {
          const addNetworkParams = {
            chainId: network.chainId,
            chainName: network.chainName || targetNetwork,
            rpcUrls: [network.rpcUrl],
            ...(network.nativeCurrency && { nativeCurrency: network.nativeCurrency })
          };
          console.log('添加网络参数:', addNetworkParams);
          
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [addNetworkParams],
          });
          setCurrentNetwork(targetNetwork);
          console.log(`成功添加并切换到 ${targetNetwork} 网络`);
        } catch (addError) {
          console.error('添加网络失败:', addError);
          throw new Error('网络添加失败');
        }
      } else {
        console.error('网络切换失败:', switchError);
        throw new Error(`网络切换失败: ${switchError.message}`);
      }
    }
  };

  /**
   * 获取当前网络名称 - 从指定 provider
   */
  const getCurrentNetworkFromProvider = async (provider: ethers.BrowserProvider) => {    
    try {
      const network = await provider.getNetwork();
      const chainId = network.chainId;
      console.log('检测到网络 Chain ID:', chainId.toString());
      
      switch (chainId.toString()) {
        case '11155111':
          return 'Sepolia';
        case '31337':
          return '本地';
        case '1':
          return 'Ethereum 主网';
        default:
          return `未知网络 (${chainId})`;
      }
    } catch (error) {
      console.error('获取网络失败:', error);
      return '';
    }
  };

  /**
   * 获取当前网络名称
   */
  const getCurrentNetwork = async () => {
    if (!provider) return '';
    return getCurrentNetworkFromProvider(provider);
  };

  // 监听网络变化
  useEffect(() => {
    if (provider) {
      getCurrentNetwork().then(setCurrentNetwork);
    }
  }, [provider]);

  // 返回钱包状态和操作函数
  return {
    address,         // 钱包地址
    isConnected,     // 是否已连接
    provider,        // Ethers.js Provider 实例
    currentNetwork,  // 当前网络名称
    connect,         // 连接函数
    disconnect,      // 断开连接函数
    switchNetwork,   // 切换网络函数
  };
};