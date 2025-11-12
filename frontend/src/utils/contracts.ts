import { ethers } from 'ethers';
import LotteryTokenArtifact from './abis/LotteryToken.json';
import EasyBetArtifact from './abis/EasyBet.json';
import contractAddresses from './contract_addresses.json';

// 网络配置
const GANACHE_CHAIN_ID = '0x539'; // 1337 的十六进制
const GANACHE_RPC_URL = 'http://127.0.0.1:8545';

// 合约实例
let lotteryTokenContract: ethers.Contract | null = null;
let easyBetContract: ethers.Contract | null = null;
let provider: ethers.providers.Web3Provider | null = null;
let signer: ethers.Signer | null = null;

// 钱包连接函数
export const connectWallet = async () => {
    // @ts-ignore
    const { ethereum } = window;

    if (!ethereum || !ethereum.isMetaMask) {
        alert('请安装 MetaMask!');
        return false;
    }

    try {
        // 切换到 Ganache 网络
        if (ethereum.chainId !== GANACHE_CHAIN_ID) {
            const chain = {
                chainId: GANACHE_CHAIN_ID,
                chainName: 'Ganache Local',
                rpcUrls: [GANACHE_RPC_URL],
            };

            try {
                await ethereum.request({
                    method: "wallet_switchEthereumChain",
                    params: [{ chainId: chain.chainId }]
                });
            } catch (switchError: any) {
                if (switchError.code === 4902) {
                    await ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [chain]
                    });
                }
            }
        }

        // 请求账户授权
        await ethereum.request({ method: 'eth_requestAccounts' });

        // 初始化 provider 和合约
        provider = new ethers.providers.Web3Provider(ethereum);
        signer = provider.getSigner();

        lotteryTokenContract = new ethers.Contract(
            contractAddresses.LotteryToken,
            LotteryTokenArtifact.abi,
            signer
        );

        easyBetContract = new ethers.Contract(
            contractAddresses.EasyBet,
            EasyBetArtifact.abi,
            signer
        );

        return true;
    } catch (error: any) {
        alert('连接钱包失败: ' + error.message);
        return false;
    }
};

// 获取当前账户
export const getAccount = async (): Promise<string | null> => {
    if (!provider) return null;
    const accounts = await provider.listAccounts();
    return accounts[0] || null;
};

// 获取代币余额
export const getBalance = async (): Promise<string> => {
    if (!lotteryTokenContract || !signer) return '0';

    const account = await getAccount();
    if (!account) return '0';

    try {
        const balance = await lotteryTokenContract.balanceOf(account);
        return ethers.utils.formatEther(balance);
    } catch (error) {
        console.error('获取余额失败:', error);
        return '0';
    }
};

// 领取代币
export const claimTokens = async (): Promise<boolean> => {
    if (!lotteryTokenContract) return false;

    try {
        const tx = await lotteryTokenContract.claimTokens();
        await tx.wait();
        return true;
    } catch (error: any) {
        alert('领取代币失败: ' + error.message);
        return false;
    }
};

// 创建活动
export const createActivity = async (
    choices: string[],
    totalPrize: string,
    deadline: number
): Promise<boolean> => {
    if (!easyBetContract || !lotteryTokenContract) return false;

    try {
        const totalPrizeWei = ethers.utils.parseEther(totalPrize);

        // 授权代币
        const approveTx = await lotteryTokenContract.approve(easyBetContract.address, totalPrizeWei);
        await approveTx.wait();

        // 创建活动
        const tx = await easyBetContract.createActivity(choices, totalPrizeWei, deadline);
        await tx.wait();

        return true;
    } catch (error: any) {
        alert('创建活动失败: ' + error.message);
        return false;
    }
};

// 购买彩票
export const purchaseTicket = async (
    activityId: number,
    amount: string,
    choice: number
): Promise<boolean> => {
    if (!easyBetContract || !lotteryTokenContract) return false;

    try {
        const amountWei = ethers.utils.parseEther(amount);

        // 授权代币
        const approveTx = await lotteryTokenContract.approve(easyBetContract.address, amountWei);
        await approveTx.wait();

        // 购买彩票
        const tx = await easyBetContract.purchaseTicket(activityId, amountWei, choice);
        await tx.wait();

        return true;
    } catch (error: any) {
        alert('购买彩票失败: ' + error.message);
        return false;
    }
};

// 获取活动数量
export const getActivityCount = async (): Promise<number> => {
    if (!easyBetContract) return 0;

    try {
        const count = await easyBetContract.activityCount();
        return count.toNumber();
    } catch (error) {
        console.error('获取活动数量失败:', error);
        return 0;
    }
};

// 获取活动信息
export const getActivity = async (activityId: number): Promise<any> => {
    if (!easyBetContract) return null;

    try {
        const activity = await easyBetContract.activities(activityId);
        const choices = await easyBetContract.getActivityChoices(activityId);

        return {
            owner: activity.owner,
            deadline: new Date(activity.deadline.toNumber() * 1000),
            totalPrize: ethers.utils.formatEther(activity.totalPrize),
            choices: choices,
            winningChoice: activity.winningChoice.toString(),
            finished: activity.finished
        };
    } catch (error) {
        console.error('获取活动信息失败:', error);
        return null;
    }
};

// 挂牌出售彩票
export const listTicket = async (ticketId: number, price: string): Promise<boolean> => {
    if (!easyBetContract) return false;

    try {
        const priceWei = ethers.utils.parseEther(price);
        const tx = await easyBetContract.listTicket(ticketId, priceWei);
        await tx.wait();
        return true;
    } catch (error: any) {
        alert('挂牌失败: ' + error.message);
        return false;
    }
};

// 购买挂牌彩票
export const buyListedTicket = async (ticketId: number): Promise<boolean> => {
    if (!easyBetContract || !lotteryTokenContract) return false;

    try {
        // 首先获取订单信息，包括价格
        const order = await easyBetContract.orders(ticketId);
        const price = order.price;

        // 授权代币给 EasyBet 合约
        const approveTx = await lotteryTokenContract.approve(easyBetContract.address, price);
        await approveTx.wait();

        // 购买挂牌彩票
        const tx = await easyBetContract.buyListedTicket(ticketId);
        await tx.wait();
        return true;
    } catch (error: any) {
        alert('购买挂牌彩票失败: ' + error.message);
        return false;
    }
};

// 取消挂牌
export const cancelOrder = async (ticketId: number): Promise<boolean> => {
    if (!easyBetContract) return false;

    try {
        const tx = await easyBetContract.cancelOrder(ticketId);
        await tx.wait();
        return true;
    } catch (error: any) {
        alert('取消挂牌失败: ' + error.message);
        return false;
    }
};

// 公布结果
export const settleActivity = async (activityId: number, choice: number): Promise<boolean> => {
    if (!easyBetContract) return false;

    try {
        const tx = await easyBetContract.settleActivity(activityId, choice);
        await tx.wait();
        return true;
    } catch (error: any) {
        alert('公布结果失败: ' + error.message);
        return false;
    }
};

// 结束活动
export const finishActivity = async (activityId: number): Promise<boolean> => {
    if (!easyBetContract) return false;

    try {
        const tx = await easyBetContract.finishActivity(activityId);
        await tx.wait();
        return true;
    } catch (error: any) {
        alert('结束活动失败: ' + error.message);
        return false;
    }
};

// 获取订单簿
export const getOrderBook = async (activityId: number): Promise<any[]> => {
    if (!easyBetContract) return [];

    try {
        const orderBook = await easyBetContract.getOrderBook(activityId);
        // 根据合约返回的数据结构处理
        // 假设返回的是 [prices, choiceIds, ticketIds] 三个数组
        const [prices, choiceIds, ticketIds] = orderBook;

        const formattedData = [];
        for (let i = 0; i < prices.length; i++) {
            formattedData.push({
                price: ethers.utils.formatEther(prices[i]),
                choiceId: choiceIds[i].toString(),
                ticketId: ticketIds[i].toString()
            });
        }

        return formattedData;
    } catch (error) {
        console.error('获取订单簿失败:', error);
        return [];
    }
};

// 获取彩票信息
export const getTicket = async (ticketId: number): Promise<any> => {
    if (!easyBetContract) return null;

    try {
        const ticket = await easyBetContract.tickets(ticketId);
        const order = await easyBetContract.orders(ticketId);

        return {
            owner: ticket.owner,
            activityId: ticket.activityId.toString(),
            selectedChoice: ticket.selectedChoice.toString(),
            betAmount: ethers.utils.formatEther(ticket.betAmount),
            isListed: ticket.isListed,
            // 如果彩票已挂牌，获取挂牌信息
            listedPrice: order.owner !== ethers.constants.AddressZero ? ethers.utils.formatEther(order.price) : null
        };
    } catch (error) {
        console.error('获取彩票信息失败:', error);
        return null;
    }
};

// 获取用户拥有的所有彩票
export const getUserTickets = async (): Promise<any[]> => {
    if (!easyBetContract) {
        console.error('合约未初始化');
        throw new Error('合约未初始化，请先连接钱包');
    }

    try {
        const account = await getAccount();
        if (!account) {
            console.log('没有连接的账户');
            return []; // 返回空数组而不是抛出错误
        }

        console.log('开始获取用户彩票，账户:', account);

        // 获取总票证数量
        const ticketCount = await easyBetContract.ticketCount();
        console.log('总票证数量:', ticketCount.toNumber());

        const userTickets = [];

        // 遍历所有票证
        for (let i = 0; i < ticketCount.toNumber(); i++) {
            try {
                const ticket = await easyBetContract.tickets(i);

                // 检查票证所有者是否为当前用户
                if (ticket.owner.toLowerCase() === account.toLowerCase()) {
                    console.log('找到用户票证:', i);

                    // 获取挂牌信息
                    const order = await easyBetContract.orders(i);
                    const isListed = order.owner !== ethers.constants.AddressZero;

                    userTickets.push({
                        id: i,
                        activityId: ticket.activityId.toString(),
                        selectedChoice: ticket.selectedChoice.toString(),
                        betAmount: ethers.utils.formatEther(ticket.betAmount),
                        isListed: isListed,
                        price: isListed ? ethers.utils.formatEther(order.price) : null
                    });
                }
            } catch (error) {
                console.log(`获取票证 ${i} 失败:`, error);
                // 继续处理下一个票证
            }
        }

        console.log('用户彩票结果:', userTickets);
        return userTickets;
    } catch (error) {
        console.error('获取用户彩票失败:', error);
        throw error; // 重新抛出错误以便上层处理
    }
};

// 获取票证总数
export const getTicketCount = async (): Promise<number> => {
    if (!easyBetContract) return 0;

    try {
        const count = await easyBetContract.ticketCount();
        return count.toNumber();
    } catch (error) {
        console.error('获取票证总数失败:', error);
        return 0;
    }
};

// 导出合约实例供其他组件使用
export { lotteryTokenContract, easyBetContract, provider, signer };