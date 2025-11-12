import React, { useState, useEffect } from 'react';
import {
    createActivity,
    purchaseTicket,
    getActivityCount,
    getActivity,
    listTicket,
    buyListedTicket,
    settleActivity,
    finishActivity,
    getOrderBook,
    getTicket,
    cancelOrder,
    getAccount,
    getUserTickets
} from '../utils/contracts';
import { InputField, Button, ChoiceInput } from './common';
import OrderBookDisplay from './OrderBookDisplay';

export default function Activities() {
    const [activities, setActivities] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [account, setAccount] = useState<string | null>(null);

    // 创建活动的状态
    const [choices, setChoices] = useState<string[]>(['', '']);
    const [totalPrize, setTotalPrize] = useState('');
    const [deadline, setDeadline] = useState('');
    const [expandedActivity, setExpandedActivity] = useState<number | null>(null);

    // 我的彩票状态
    const [userTickets, setUserTickets] = useState<any[]>([]);
    const [showMyTickets, setShowMyTickets] = useState(false);
    const [loadingUserTickets, setLoadingUserTickets] = useState(false);

    // 获取账户信息
    useEffect(() => {
        const loadAccount = async () => {
            const accountAddress = await getAccount();
            setAccount(accountAddress);
        };

        loadAccount();
    }, []);

    // 加载活动列表
    const loadActivities = async () => {
        setLoading(true);
        try {
            const count = await getActivityCount();
            const activitiesData = [];

            for (let i = 0; i < count; i++) {
                const activity = await getActivity(i);
                if (activity) {
                    activitiesData.push({ ...activity, id: i });
                }
            }

            setActivities(activitiesData);
        } catch (error) {
            console.error('加载活动失败:', error);
            setMessage('加载活动失败');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadActivities();
    }, []);

    // 加载用户彩票
    const loadUserTickets = async () => {
        setLoadingUserTickets(true);
        setMessage(''); // 清空消息

        try {
            console.log('开始加载用户彩票');
            const userTicketsData = await getUserTickets();
            console.log('获取到的用户彩票:', userTicketsData);

            if (userTicketsData && userTicketsData.length > 0) {
                setUserTickets(userTicketsData);
                setMessage(`成功加载 ${userTicketsData.length} 张彩票`);
            } else {
                setUserTickets([]);
                setMessage('您还没有购买任何彩票');
            }
        } catch (error: any) {
            console.error('获取用户彩票失败:', error);
            const errorMsg = error.message || '获取用户彩票失败';
            setMessage(`加载失败: ${errorMsg}`);
            setUserTickets([]); // 失败时清空列表
        } finally {
            setLoadingUserTickets(false);
        }
    };

    useEffect(() => {
        if (account) {
            loadUserTickets();
        }
    }, [account]);

    // 创建活动的函数
    const addChoice = () => {
        setChoices([...choices, '']);
    };

    const removeChoice = (index: number) => {
        if (choices.length <= 2) {
            setMessage('至少需要2个选项');
            return;
        }
        const newChoices = [...choices];
        newChoices.splice(index, 1);
        setChoices(newChoices);
        setMessage('');
    };

    const updateChoice = (index: number, value: string) => {
        const newChoices = [...choices];
        newChoices[index] = value;
        setChoices(newChoices);
    };

    const handleCreateActivity = async (e: React.FormEvent) => {
        e.preventDefault();

        // 验证输入
        if (choices.some(choice => !choice.trim())) {
            setMessage('所有选项都必须填写');
            return;
        }

        if (!totalPrize || parseFloat(totalPrize) <= 0) {
            setMessage('奖金必须大于0');
            return;
        }

        if (!deadline) {
            setMessage('请选择截止时间');
            return;
        }

        const deadlineTimestamp = Math.floor(new Date(deadline).getTime() / 1000);
        const currentTimestamp = Math.floor(Date.now() / 1000);

        if (deadlineTimestamp <= currentTimestamp) {
            setMessage('截止时间必须在将来');
            return;
        }

        setLoading(true);
        setMessage('');

        try {
            const success = await createActivity(choices, totalPrize, deadlineTimestamp);

            if (success) {
                setMessage('活动创建成功!');
                // 重置表单
                setChoices(['', '']);
                setTotalPrize('');
                setDeadline('');
                // 刷新活动列表
                loadActivities();
            } else {
                setMessage('活动创建失败');
            }
        } catch (error: any) {
            setMessage('创建失败: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    // 购买彩票
    const handlePurchaseTicket = async (activityId: number, amount: string, choice: number) => {
        try {
            const success = await purchaseTicket(activityId, amount, choice);
            if (success) {
                setMessage('购买彩票成功!');
                loadActivities();
                loadUserTickets();
            } else {
                setMessage('购买彩票失败');
            }
        } catch (error: any) {
            setMessage('购买失败: ' + error.message);
        }
    };

    // 购买挂牌彩票
    const handleBuyListedTicket = async (ticketId: number) => {
        try {
            const success = await buyListedTicket(ticketId);
            if (success) {
                setMessage('购买挂牌彩票成功!');
                loadActivities();
                loadUserTickets();
            } else {
                setMessage('购买挂牌彩票失败');
            }
        } catch (error: any) {
            setMessage('购买失败: ' + error.message);
        }
    };

    // 挂牌出售彩票
    const handleListTicket = async (ticketId: number, price: string) => {
        try {
            const success = await listTicket(ticketId, price);
            if (success) {
                setMessage('挂牌成功!');
                loadActivities();
                loadUserTickets();
            } else {
                setMessage('挂牌失败');
            }
        } catch (error: any) {
            setMessage('挂牌失败: ' + error.message);
        }
    };

    // 取消挂牌
    const handleCancelOrder = async (ticketId: number) => {
        try {
            const success = await cancelOrder(ticketId);
            if (success) {
                setMessage('取消挂牌成功!');
                loadActivities();
                loadUserTickets();
            } else {
                setMessage('取消挂牌失败');
            }
        } catch (error: any) {
            setMessage('取消挂牌失败: ' + error.message);
        }
    };

    // 公布结果
    const handleSettleActivity = async (activityId: number, winningChoice: number) => {
        try {
            const success = await settleActivity(activityId, winningChoice);
            if (success) {
                setMessage(`公布结果成功! 获胜选项: ${winningChoice}`);
                loadActivities();
            } else {
                setMessage('公布结果失败');
            }
        } catch (error: any) {
            setMessage('公布结果失败: ' + error.message);
        }
    };

    // 结束活动
    const handleFinishActivity = async (activityId: number) => {
        try {
            const success = await finishActivity(activityId);
            if (success) {
                setMessage('结束活动成功!');
                loadActivities();
            } else {
                setMessage('结束活动失败');
            }
        } catch (error: any) {
            setMessage('结束活动失败: ' + error.message);
        }
    };

    return (
        <div className="activities-page">
            {/* 创建活动部分 */}
            <section className="section">
                <h2>创建新活动</h2>

                <form onSubmit={handleCreateActivity}>
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label>选项列表: <span style={{ color: 'red' }}>*</span></label>

                        {choices.map((choice, index) => (
                            <ChoiceInput
                                key={index}
                                index={index}
                                value={choice}
                                onChange={(value) => updateChoice(index, value)}
                                onRemove={() => removeChoice(index)}
                                canRemove={choices.length > 2}
                            />
                        ))}

                        <Button
                            type="button"
                            onClick={addChoice}
                        >
                            添加选项
                        </Button>
                    </div>

                    <InputField
                        label="总奖金 (LTT)"
                        type="number"
                        value={totalPrize}
                        onChange={setTotalPrize}
                        placeholder="输入总奖金数量"
                        min="0"
                        step="0.1"
                        required
                    />

                    <InputField
                        label="截止时间"
                        type="datetime-local"
                        value={deadline}
                        onChange={setDeadline}
                        required
                    />

                    <div style={{ marginTop: '1.5rem' }}>
                        <Button
                            type="submit"
                            disabled={loading}
                            loading={loading}
                        >
                            创建活动
                        </Button>
                    </div>
                </form>
            </section>

            {/* 我的彩票部分 - 始终显示 */}
            <section className="section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2>我的彩票</h2>
                    <div>
                        <Button onClick={() => setShowMyTickets(!showMyTickets)}>
                            {showMyTickets ? '隐藏' : '显示'}我的彩票
                        </Button>
                        <button
                            onClick={loadUserTickets}
                            style={{
                                marginLeft: '10px',
                                padding: '0.5rem 1rem',
                                backgroundColor: '#007bff',
                                color: 'white',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer'
                            }}
                        >
                            刷新
                        </button>
                    </div>
                </div>

                {showMyTickets && (
                    <div>
                        {loadingUserTickets ? (
                            <p>加载中...</p>
                        ) : userTickets.length > 0 ? (
                            userTickets.map(ticket => (
                                <div key={ticket.id} style={{
                                    border: '1px solid #ddd',
                                    padding: '10px',
                                    margin: '10px 0',
                                    borderRadius: '4px'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <div>
                                            <p><strong>彩票 ID:</strong> {ticket.id}</p>
                                            <p><strong>活动 ID:</strong> {ticket.activityId}</p>
                                            <p><strong>选择:</strong> {ticket.selectedChoice}</p>
                                            <p><strong>下注金额:</strong> {ticket.betAmount} LTT</p>
                                            <p><strong>状态:</strong> {ticket.isListed ? '已挂牌' : '未挂牌'}</p>
                                            {ticket.isListed && ticket.price && (
                                                <p><strong>挂牌价格:</strong> {ticket.price} LTT</p>
                                            )}
                                        </div>
                                        <div>
                                            {!ticket.isListed ? (
                                                <ListTicketForm
                                                    ticketId={ticket.id}
                                                    onListTicket={handleListTicket}
                                                />
                                            ) : (
                                                <Button
                                                    onClick={() => handleCancelOrder(ticket.id)}
                                                >
                                                    取消挂牌
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p>{account ? '您还没有购买任何彩票' : '请连接钱包查看您的彩票'}</p>
                        )}
                    </div>
                )}
            </section>

            {/* 活动列表部分 */}
            <section className="section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2>活动列表</h2>
                    <Button onClick={loadActivities}>刷新</Button>
                </div>

                {loading && <p>加载中...</p>}

                {message && (
                    <div style={{
                        padding: '0.75rem',
                        borderRadius: '4px',
                        backgroundColor: message.includes('成功') ? '#d4edda' : '#f8d7da',
                        color: message.includes('成功') ? '#155724' : '#721c24',
                        marginBottom: '1rem'
                    }}>
                        {message}
                    </div>
                )}

                {activities.map((activity) => (
                    <div key={activity.id} className="activity-item">
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                cursor: 'pointer'
                            }}
                            onClick={() => setExpandedActivity(
                                expandedActivity === activity.id ? null : activity.id
                            )}
                        >
                            <div>
                                <h3>活动 #{activity.id}</h3>
                                <p>选项: {activity.choices.length} 个</p>
                            </div>
                            <div>
                                <p>奖金: {activity.totalPrize} LTT</p>
                                <p>截止: {activity.deadline.toLocaleString()}</p>
                            </div>
                            <div>
                                <p>状态: {activity.finished ? '已结束' : '进行中'}</p>
                                <Button>
                                    {expandedActivity === activity.id ? '收起' : '详情'}
                                </Button>
                            </div>
                        </div>

                        {expandedActivity === activity.id && (
                            <div className="activity-details">
                                <div style={{ marginBottom: '1rem' }}>
                                    <h4>选项详情:</h4>
                                    <ul>
                                        {activity.choices.map((choice: string, index: number) => (
                                            <li key={index}>{choice}</li>
                                        ))}
                                    </ul>
                                </div>

                                {!activity.finished && (
                                    <div style={{ marginBottom: '1rem' }}>
                                        <h4>购买彩票:</h4>
                                        <PurchaseTicketForm
                                            activityId={activity.id}
                                            activity={activity}
                                            onPurchase={handlePurchaseTicket}
                                        />
                                    </div>
                                )}

                                {/* 订单簿显示 */}
                                {!activity.finished && (
                                    <OrderBookDisplay
                                        activityId={activity.id}
                                        onBuyTicket={handleBuyListedTicket}
                                    />
                                )}

                                {/* 发布者操作区域 */}
                                <div style={{ marginBottom: '1rem', padding: '1rem', backgroundColor: '#f8f9fa', borderRadius: '4px'}}>
                                    <h4>发布者操作</h4>
                                    <AdminActions
                                        activityId={activity.id}
                                        activity={activity}
                                        onSettle={handleSettleActivity}
                                        onFinish={handleFinishActivity}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </section>
        </div>
    );
}

// 购买彩票表单组件
interface PurchaseTicketFormProps {
    activityId: number;
    activity: any;
    onPurchase: (activityId: number, amount: string, choice: number) => void;
}

const PurchaseTicketForm: React.FC<PurchaseTicketFormProps> = ({
                                                                   activityId,
                                                                   activity,
                                                                   onPurchase
                                                               }) => {
    const [amount, setAmount] = useState('1');
    const [choice, setChoice] = useState(0);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await onPurchase(activityId, amount, choice);
            setAmount('1');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
            <div>
                <label>金额 (LTT):</label>
                <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    min="0.1"
                    step="0.1"
                    required
                    style={{
                        padding: '0.25rem',
                        border: '1px solid #ccc',
                        borderRadius: '4px',
                        marginLeft: '0.5rem'
                    }}
                />
            </div>

            <div>
                <label>选择:</label>
                <select
                    value={choice}
                    onChange={(e) => setChoice(parseInt(e.target.value))}
                    style={{
                        padding: '0.25rem',
                        border: '1px solid #ccc',
                        borderRadius: '4px',
                        marginLeft: '0.5rem'
                    }}
                >
                    {activity.choices.map((choice: string, index: number) => (
                        <option key={index} value={index}>
                            {choice}
                        </option>
                    ))}
                </select>
            </div>

            <Button
                type="submit"
                disabled={loading}
                loading={loading}
            >
                {loading ? '购买中...' : '购买彩票'}
            </Button>
        </form>
    );
};

// 挂牌表单组件
interface ListTicketFormProps {
    ticketId: number;
    onListTicket: (ticketId: number, price: string) => void;
}

const ListTicketForm: React.FC<ListTicketFormProps> = ({ ticketId, onListTicket }) => {
    const [price, setPrice] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!price || parseFloat(price) <= 0) {
            alert('请输入有效的价格');
            return;
        }

        setLoading(true);
        try {
            await onListTicket(ticketId, price);
            setPrice('');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="挂牌价格"
                min="0.1"
                step="0.1"
                required
                style={{
                    padding: '0.5rem',
                    border: '1px solid #ccc',
                    borderRadius: '4px',
                    width: '100px'
                }}
            />
            <Button
                type="submit"
                disabled={loading}
                loading={loading}
            >
                {loading ? '挂牌中...' : '挂牌出售'}
            </Button>
        </form>
    );
};

// 发布者操作组件
interface AdminActionsProps {
    activityId: number;
    activity: any;
    onSettle: (activityId: number, winningChoice: number) => void;
    onFinish: (activityId: number) => void;
}

const AdminActions: React.FC<AdminActionsProps> = ({
                                                       activityId,
                                                       activity,
                                                       onSettle,
                                                       onFinish
                                                   }) => {
    const [winningChoice, setWinningChoice] = useState(0);
    const [settleLoading, setSettleLoading] = useState(false);
    const [finishLoading, setFinishLoading] = useState(false);

    const handleSettleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSettleLoading(true);
        try {
            await onSettle(activityId, winningChoice);
        } finally {
            setSettleLoading(false);
        }
    };

    const handleFinishSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFinishLoading(true);
        try {
            await onFinish(activityId);
        } finally {
            setFinishLoading(false);
        }
    };

    return (
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'end' }}>
            <form onSubmit={handleSettleSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
                <div>
                    <label>获胜选项:</label>
                    <select
                        value={winningChoice}
                        onChange={(e) => setWinningChoice(parseInt(e.target.value))}
                        style={{
                            padding: '0.25rem',
                            border: '1px solid #ccc',
                            borderRadius: '4px',
                            marginLeft: '0.5rem'
                        }}
                    >
                        {activity.choices.map((choice: string, index: number) => (
                            <option key={index} value={index}>
                                {index}: {choice}
                            </option>
                        ))}
                    </select>
                </div>

                <Button
                    type="submit"
                    disabled={settleLoading}
                    loading={settleLoading}
                >
                    {settleLoading ? '公布中...' : '公布结果'}
                </Button>
            </form>

            <form onSubmit={handleFinishSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
                <Button
                    type="submit"
                    disabled={finishLoading}
                    loading={finishLoading}
                >
                    {finishLoading ? '结束中...' : '结束活动'}
                </Button>
            </form>
        </div>
    );
};