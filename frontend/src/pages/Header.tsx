import React, { useState, useEffect } from 'react';
import { connectWallet, getAccount, getBalance, claimTokens } from '../utils/contracts';

export default function Header() {
    const [account, setAccount] = useState<string | null>(null);
    const [balance, setBalance] = useState<string>('0');
    const [loading, setLoading] = useState<boolean>(false);

    // 初始化加载账户信息
    useEffect(() => {
        const loadAccountInfo = async () => {
            try {
                // 获取当前连接的账户
                const accountAddress = await getAccount();
                setAccount(accountAddress);

                // 获取账户余额
                if (accountAddress) {
                    const balanceValue = await getBalance();
                    setBalance(balanceValue);
                }
            } catch (error) {
                console.error('加载账户信息失败:', error);
            }
        };

        loadAccountInfo();
    }, []);

    // 连接钱包函数
    const handleConnectWallet = async () => {
        // @ts-ignore
        const { ethereum } = window;

        if (!ethereum || !ethereum.isMetaMask) {
            alert('请安装 MetaMask!');
            return;
        }

        try {
            setLoading(true);

            // 调用我们在 contracts.ts 中封装的连接函数
            const connected = await connectWallet();

            if (connected) {
                // 连接成功后更新账户信息
                const accountAddress = await getAccount();
                setAccount(accountAddress);

                if (accountAddress) {
                    const balanceValue = await getBalance();
                    setBalance(balanceValue);
                }
            }
        } catch (error: any) {
            alert('连接钱包失败: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    // 领取代币函数
    const handleClaimTokens = async () => {
        if (!account) {
            alert('请先连接钱包');
            return;
        }

        setLoading(true);
        try {
            const success = await claimTokens();
            if (success) {
                // 领取成功后更新余额
                const newBalance = await getBalance();
                setBalance(newBalance);
                alert('成功领取 1000 LTT 代币!');
            } else {
                alert('领取失败');
            }
        } catch (error: any) {
            alert('领取失败: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <header style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '1rem 2rem',
            backgroundColor: '#f5f5f5',
            borderBottom: '1px solid #ddd',
            marginBottom: '20px',
            gap: '0.5rem'
        }}>
            {/* 应用标题 */}
            <h1 style={{
                margin: 0,
                fontSize: '28px',
                fontWeight: 'bold',
                textAlign: 'center'
            }}>
                EasyBet 去中心化彩票系统
            </h1>

            {/* 账户信息显示 */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.25rem'
            }}>
                <h3 style={{
                    margin: 0,
                    fontSize: '16px',
                    fontWeight: 'normal'
                }}>
                    账户
                </h3>
                <p style={{
                    margin: 0,
                    fontSize: '14px',
                    fontFamily: 'monospace'
                }}>
                    {account
                        ? `${account.substring(0, 6)}...${account.substring(account.length - 4)}`
                        : '未连接钱包'
                    }
                </p>
            </div>

            {/* 余额显示 */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.25rem'
            }}>
                <h3 style={{
                    margin: 0,
                    fontSize: '16px',
                    fontWeight: 'normal'
                }}>
                    余额
                </h3>
                <p style={{
                    margin: 0,
                    fontSize: '16px',
                    fontWeight: 'bold'
                }}>
                    {balance} LTT
                </p>
            </div>

            {/* 钱包连接按钮 - 未连接时显示 */}
            {!account && (
                <button
                    onClick={handleConnectWallet}
                    disabled={loading}
                    style={{
                        padding: '0.5rem 1.5rem',
                        backgroundColor: '#007bff',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        fontSize: '16px',
                        marginTop: '0.5rem'
                    }}
                >
                    {loading ? '连接中...' : '连接钱包'}
                </button>
            )}

            {/* 代币领取按钮 - 已连接钱包时显示 */}
            {account && (
                <button
                    onClick={handleClaimTokens}
                    disabled={loading}
                    style={{
                        padding: '0.5rem 1.5rem',
                        backgroundColor: '#28a745',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        fontSize: '16px',
                        marginTop: '0.5rem'
                    }}
                >
                    {loading ? '领取中...' : '领取 1000 LTT'}
                </button>
            )}
        </header>
    );
}