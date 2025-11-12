import React, { useState, useEffect } from 'react';
import { getOrderBook, getActivity, getTicket } from '../utils/contracts';
import { Button } from './common';

// 定义订单项的数据结构
interface OrderItem {
    price: string;
    choiceId: string;
    ticketId: string;
    owner?: string;
}

// 组件接收的属性定义
interface OrderBookDisplayProps {
    activityId: number;
    onBuyTicket?: (ticketId: number) => void;
}

export default function OrderBookDisplay({ activityId, onBuyTicket }: OrderBookDisplayProps) {
    const [orders, setOrders] = useState<OrderItem[]>([]);
    const [availableChoices, setAvailableChoices] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [statusMessage, setStatusMessage] = useState<string>('');

    // 处理票证购买操作
    const handlePurchase = async (ticketId: string) => {
        if (!onBuyTicket) return;

        try {
            await onBuyTicket(parseInt(ticketId));
            setStatusMessage('票证购买成功！');
            // 更新订单列表
            await loadOrderData();
        } catch (err: any) {
            console.error('购买过程中出现错误:', err);
            setStatusMessage(`购买失败: ${err.message}`);
        }
    };

    // 活动ID变化时重新加载数据
    useEffect(() => {
        if (activityId !== undefined) {
            loadOrderData();
        }
    }, [activityId]);

    // 加载订单数据
    const loadOrderData = async () => {
        setIsLoading(true);
        setStatusMessage('');

        try {
            // 并行获取订单簿和活动详情
            const [orderData, activityInfo] = await Promise.all([
                getOrderBook(activityId),
                getActivity(activityId)
            ]);

            // 为每个订单项补充所有者信息
            const enhancedOrders: OrderItem[] = [];
            for (const item of orderData) {
                try {
                    const ticketInfo = await getTicket(parseInt(item.ticketId));
                    enhancedOrders.push({
                        ...item,
                        owner: ticketInfo?.owner
                    });
                } catch (err) {
                    console.warn(`获取票证 ${item.ticketId} 详情时出错:`, err);
                    enhancedOrders.push(item); // 保留基础订单信息
                }
            }

            setOrders(enhancedOrders);
            if (activityInfo) {
                setAvailableChoices(activityInfo.choices);
            }
        } catch (err) {
            console.error('加载订单簿数据失败:', err);
            setStatusMessage('数据加载失败，请重试');
        } finally {
            setIsLoading(false);
        }
    };

    // 显示加载状态
    if (isLoading) return <div style={{ padding: '1rem', textAlign: 'center' }}>正在获取订单数据...</div>;

    return (
        <div style={{
            margin: '1.5rem 0',
            border: '1px solid #e8e8e8',
            borderRadius: '8px',
            padding: '1rem',
            background: '#fff'
        }}>
            {/* 标题和刷新按钮区域 */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
                paddingBottom: '0.5rem',
                borderBottom: '1px solid #f0f0f0'
            }}>
                <h4 style={{ margin: 0 }}>市场挂单</h4>
                <Button
                    onClick={loadOrderData}
                >
                    更新数据
                </Button>
            </div>

            {/* 状态提示信息 */}
            {statusMessage && (
                <div style={{
                    padding: '0.75rem',
                    borderRadius: '6px',
                    marginBottom: '1rem',
                    fontSize: '14px',
                    backgroundColor: statusMessage.includes('成功') ? '#f6ffed' : '#fff2f0',
                    border: statusMessage.includes('成功') ? '1px solid #b7eb8f' : '1px solid #ffccc7',
                    color: statusMessage.includes('成功') ? '#52c41a' : '#ff4d4f'
                }}>
                    {statusMessage}
                </div>
            )}

            {/* 订单列表展示 */}
            {orders.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {orders.map((order, index) => (
                        <div key={`order-${index}`} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '1rem',
                            border: '1px solid #f0f0f0',
                            borderRadius: '6px',
                            background: '#fafafa',
                            transition: 'all 0.2s ease'
                        }}>
                            <div style={{ flex: 1 }}>
                                <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center' }}>
                                    <span style={{ fontWeight: 600, color: '#333', minWidth: '80px', fontSize: '14px' }}>票证编号:</span>
                                    <span style={{ color: '#666', fontSize: '14px' }}>#{order.ticketId}</span>
                                </div>
                                {order.owner && (
                                    <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center' }}>
                                        <span style={{ fontWeight: 600, color: '#333', minWidth: '80px', fontSize: '14px' }}>持有人:</span>
                                        <span style={{
                                            color: '#666',
                                            fontSize: '14px',
                                            fontFamily: 'Courier New, monospace',
                                            background: '#f5f5f5',
                                            padding: '0.1rem 0.3rem',
                                            borderRadius: '3px'
                                        }}>
                                            {order.owner.substring(0, 8)}...{order.owner.substring(order.owner.length - 6)}
                                        </span>
                                    </div>
                                )}
                                <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center' }}>
                                    <span style={{ fontWeight: 600, color: '#333', minWidth: '80px', fontSize: '14px' }}>投注选项:</span>
                                    <span style={{ color: '#666', fontSize: '14px' }}>
                                        {availableChoices[parseInt(order.choiceId)] || `选项 ${order.choiceId}`}
                                    </span>
                                </div>
                                <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center' }}>
                                    <span style={{ fontWeight: 600, color: '#333', minWidth: '80px', fontSize: '14px' }}>出售价格:</span>
                                    <span style={{ color: '#f5222d', fontSize: '14px', fontWeight: 600 }}>{order.price} LTT</span>
                                </div>
                            </div>
                            <div style={{ marginLeft: '1rem' }}>
                                {onBuyTicket ? (
                                    <Button
                                        onClick={() => handlePurchase(order.ticketId)}
                                    >
                                        立即购买
                                    </Button>
                                ) : (
                                    <span style={{ color: '#666', fontSize: '14px' }}>等待购买</span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div style={{
                    textAlign: 'center',
                    padding: '2rem',
                    color: '#999',
                    fontStyle: 'italic'
                }}>
                    当前暂无可用挂单
                </div>
            )}
        </div>
    );
}