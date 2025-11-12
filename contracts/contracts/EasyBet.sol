// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

// Uncomment the line to use openzeppelin/ERC721,ERC20
// You can use this dependency directly because it has been installed by TA already
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "./ERC20.sol";

// Uncomment this line to use console.log
import "hardhat/console.sol";

// ERC721 数字资产合约
contract EasyBet is ERC721("EasyBet", "LTT") {
    //代币合约实例
    LotteryToken public lotteryToken;

    // 计数器
    uint256 public activityCount;
    uint256 public ticketCount;

    // 事件定义
    event ActivityCreated(uint256 activityId, string[] choices, address owner);
    event TicketPurchased(uint256 ticketId, uint256 price, address owner);
    event TicketListed(uint256 ticketId, uint256 price, address owner);
    event TicketSold(uint256 ticketId, uint256 price, address buyer);
    event OrderCancelled(uint256 ticketId, address owner);
    event ActivitySettled(uint256 activityId, uint256 winningChoice);
    event ActivityFinished(uint256 activityId);
    event PrizeClaimed(uint256 ticketId, uint256 prizeAmount, address claimer);

    //结构体定义
    struct Activity {
        address owner;   // 活动创建者
        uint256 createdTimestamp;
        uint256 deadline;
        uint256 totalPrize;
        string[] choices;
        uint256[] ticketIds;
        uint256 winningChoice;
        bool finished;
    }

    // 彩票结构体
    struct Ticket {
        address owner;
        uint256 activityId;
        uint256 selectedChoice;
        uint256 betAmount;
        uint256 purchasedTimestamp;
        bool isListed;
    }

    // 挂单结构体
    struct Order {
        uint256 tokenId;
        uint256 listedTimestamp;
        uint256 price;
        address owner;
    }

    // 主要数据存储映射
    mapping(uint256 => Activity) public activities;           // 活动ID => 活动信息
    mapping(uint256 => Ticket) public tickets;                // 下注ID => 下注信息
    mapping(uint256 => Order) public orders;                  // 下注ID => 挂牌信息

    // 订单簿映射
    mapping(uint256 => mapping(uint256 => Order[])) public orderBook; // 活动ID => 价格 => 挂牌列表
    mapping(uint256 => uint256[]) public priceLevels;                 // 活动ID => 价格数组（排序后）
    mapping(uint256 => mapping(uint256 => bool)) public priceLevelExists; // 活动ID => 价格 => 是否存在

    //初始化代币合约地址
    function initialize(address tokenAddress) external {
        require(tokenAddress != address(0), "Invalid token address");
        lotteryToken = LotteryToken(tokenAddress);
    }

    //获取活动选项
    function getActivityChoices(uint256 activityId) external view returns (string[] memory) {
        require(activityId < activityCount, "Activity does not exist");
        return activities[activityId].choices;
    }

    //获取活动下注ID
    function getActivityTicketIds(uint256 activityId) external view returns (uint256[] memory) {
        require(activityId < activityCount, "Activity does not exist");
        return activities[activityId].ticketIds;
    }

    //创建活动
    function createActivity(string[] memory choices, uint256 totalPrize, uint256 deadline) external {
        require(choices.length >= 2, "Minimum 2 choices required");//参数验证
        require(deadline > block.timestamp, "Deadline must be future time");
        require(totalPrize > 0, "Prize amount must be positive");

        require(
            lotteryToken.transferFrom(msg.sender, address(this), totalPrize),
            "Token transfer failed"
        );//从创建者转移代币到合约

        // 创建新活动
        activities[activityCount] = Activity({
            owner: msg.sender,
            createdTimestamp: block.timestamp,
            deadline: deadline,
            totalPrize: totalPrize,
            choices: choices,
            ticketIds: new uint256[](0),
            winningChoice: type(uint256).max,  // 使用最大值表示未设置
            finished: false
        });

        emit ActivityCreated(activityCount, choices, msg.sender);
        activityCount++;
    }

    //购买彩票
    function purchaseTicket(uint256 activityId, uint256 price, uint256 choice) external {
        Activity storage activity = activities[activityId];
        require(activity.owner != address(0), "Activity not found");
        require(!activity.finished, "Activity already finished");
        require(block.timestamp < activity.deadline, "Activity deadline passed");
        require(choice < activity.choices.length, "Invalid choice index");
        require(price > 0, "Bet amount must be positive");

        // 转移下注金额到合约
        require(
            lotteryToken.transferFrom(msg.sender, address(this), price),
            "Token transfer failed"
        );

        // 铸造NFT作为彩票凭证
        uint256 tokenId = ticketCount;
        _safeMint(msg.sender, tokenId);

        // 创建彩票记录
        tickets[ticketCount] = Ticket({
            owner: msg.sender,
            activityId: activityId,
            selectedChoice: choice,
            betAmount: price,
            purchasedTimestamp: block.timestamp,
            isListed: false
        });

        // 添加到活动彩票列表
        activity.ticketIds.push(ticketCount);

        emit TicketPurchased(ticketCount, price, msg.sender);
        ticketCount++;
    }

    //宣布活动结果
    function settleActivity(uint256 activityId, uint256 choice) external {
        Activity storage activity = activities[activityId];
        require(!activity.finished, "Activity already finished");
        require(activity.owner == msg.sender, "Only owner can declare result");
        require(choice < activity.choices.length, "Invalid choice index");

        activity.winningChoice = choice;
        emit ActivitySettled(activityId, choice);
    }

    //结束活动
    function finishActivity(uint256 activityId) external {
        Activity storage activity = activities[activityId];
        require(!activity.finished, "Activity already finished");
        require(activity.owner == msg.sender, "Only owner can finish activity");
        require(activity.winningChoice != type(uint256).max, "Result not declared");

        activity.finished = true;

        // 计算获胜者数量
        uint256 winnersCount = 0;
        for (uint256 i = 0; i < activity.ticketIds.length; i++) {
            uint256 ticketId = activity.ticketIds[i];
            Ticket storage currentTicket = tickets[ticketId];
            if (currentTicket.selectedChoice == activity.winningChoice) {
                winnersCount++;
            }
        }

        if (winnersCount > 0) {
            // 计算每个获胜者应得的奖金
            uint256 prizePerWinner = activity.totalPrize / winnersCount;

            // 分发奖金给所有获胜者
            for (uint256 i = 0; i < activity.ticketIds.length; i++) {
                uint256 ticketId = activity.ticketIds[i];
                Ticket storage currentTicket = tickets[ticketId];
                if (currentTicket.selectedChoice == activity.winningChoice) {
                    require(currentTicket.owner != address(0), "Invalid ticket owner");
                    lotteryToken.transfer(currentTicket.owner, prizePerWinner);
                    emit PrizeClaimed(ticketId, prizePerWinner, currentTicket.owner);
                }
            }
        } else {
            // 如果没有获胜者，奖金退回给活动创建者
            lotteryToken.transfer(activity.owner, activity.totalPrize);
        }

        emit ActivityFinished(activityId);
    }

    //内部函数：从订单簿中移除指定订单
    function _removeOrder(uint256 activityId, uint256 price, uint256 tokenId) internal {
        Order[] storage orderList = orderBook[activityId][price];

        // 查找要移除的订单索引
        uint256 indexToRemove = type(uint256).max;
        for (uint256 i = 0; i < orderList.length; i++) {
            if (orderList[i].tokenId == tokenId) {
                indexToRemove = i;
                break;
            }
        }

        // 移除订单
        if (indexToRemove != type(uint256).max) {
            if (indexToRemove != orderList.length - 1) {
                orderList[indexToRemove] = orderList[orderList.length - 1];
            }
            orderList.pop();

            // 如果该价格下没有订单了，移除价格级别
            if (orderList.length == 0) {
                priceLevelExists[activityId][price] = false;
                _removePriceLevel(activityId, price);
            }
        }
    }

    //内部函数：将价格插入到排序的价格级别数组中
    function _insertSortedPriceLevel(uint256 activityId, uint256 price) internal {
        uint256[] storage prices = priceLevels[activityId];

        // 如果价格已存在，则不重复插入
        if (priceLevelExists[activityId][price]) {
            return;
        }

        // 找到插入位置（保持升序排序）
        uint256 insertIndex = prices.length;
        for (uint256 i = 0; i < prices.length; i++) {
            if (price < prices[i]) {
                insertIndex = i;
                break;
            }
        }

        // 插入价格到正确位置
        prices.push(); // 增加数组长度
        for (uint256 i = prices.length - 1; i > insertIndex; i--) {
            prices[i] = prices[i - 1];
        }
        prices[insertIndex] = price;

        // 标记价格级别存在
        priceLevelExists[activityId][price] = true;
    }

    //内部函数：从价格级别数组中移除指定价格
    function _removePriceLevel(uint256 activityId, uint256 price) internal {
        uint256[] storage prices = priceLevels[activityId];

        // 查找要移除的价格索引
        uint256 indexToRemove = type(uint256).max;
        for (uint256 i = 0; i < prices.length; i++) {
            if (prices[i] == price) {
                indexToRemove = i;
                break;
            }
        }

        // 移除价格
        if (indexToRemove != type(uint256).max) {
            if (indexToRemove != prices.length - 1) {
                prices[indexToRemove] = prices[prices.length - 1];
            }
            prices.pop();
        }

        // 更新存在性映射
        priceLevelExists[activityId][price] = false;
    }

    //取消挂牌
    function cancelOrder(uint256 tokenId) external {
        Order storage order = orders[tokenId];
        Ticket storage ticket = tickets[tokenId];

        require(order.owner != address(0), "Ticket is not listed for sale");
        require(order.owner == msg.sender, "Only owner can cancel listing");

        // 从订单簿中移除
        _removeOrder(ticket.activityId, order.price, tokenId);

        // 更新彩票状态并删除挂牌记录
        ticket.isListed = false;
        delete orders[tokenId];

        emit OrderCancelled(tokenId, msg.sender);
    }

    //获取订单簿信息
    function getOrderBook(uint256 activityId) external view returns (
        uint256[] memory prices,
        uint256[] memory choiceIds,
        uint256[] memory ticketIds
    ) {
        Activity storage activity = activities[activityId];
        uint256 choicesCount = activity.choices.length;

        // 计算总挂牌数量
        uint256 totalListings = 0;
        for (uint256 i = 0; i < priceLevels[activityId].length; i++) {
            uint256 price = priceLevels[activityId][i];
            totalListings += orderBook[activityId][price].length;
        }

        // 初始化返回数组
        prices = new uint256[](totalListings);
        choiceIds = new uint256[](totalListings);
        ticketIds = new uint256[](totalListings);

        uint256 index = 0;
        // 遍历所有价格级别
        for (uint256 i = 0; i < priceLevels[activityId].length; i++) {
            uint256 price = priceLevels[activityId][i];
            Order[] storage orderList = orderBook[activityId][price];

            // 按选项分组统计
            for (uint256 choice = 0; choice < choicesCount; choice++) {
                for (uint256 j = 0; j < orderList.length; j++) {
                    uint256 currentTokenId = orderList[j].tokenId;
                    if (tickets[currentTokenId].selectedChoice == choice) {
                        prices[index] = price;
                        choiceIds[index] = choice;
                        ticketIds[index] = currentTokenId;
                        index++;
                    }
                }
            }
        }

        // 调整数组大小以匹配实际数量
        if (index < totalListings) {
            assembly {
                mstore(prices, index)
                mstore(choiceIds, index)
                mstore(ticketIds, index)
            }
        }
    }

    //挂牌出售
    function listTicket(uint256 ticketId, uint256 price) external {
        require(ownerOf(ticketId) != address(0), "Ticket does not exist");
        require(ownerOf(ticketId) == msg.sender, "Only owner can list ticket");
        require(price > 0, "Price must be positive");

        Ticket storage ticket = tickets[ticketId];
        uint256 activityId = ticket.activityId;

        // 创建挂牌记录
        orders[ticketId] = Order({
            owner: msg.sender,
            tokenId: ticketId,
            price: price,
            listedTimestamp: block.timestamp
        });

        ticket.isListed = true;

        // 添加到订单簿
        orderBook[activityId][price].push(orders[ticketId]);

        // 维护价格级别
        if (!priceLevelExists[activityId][price]) {
            _insertSortedPriceLevel(activityId, price);
        }

        emit TicketListed(ticketId, price, msg.sender);
    }

    //购买挂牌彩票
    function buyListedTicket(uint256 ticketId) external {
        Order storage order = orders[ticketId];
        require(order.owner != address(0), "Ticket is not listed for sale");

        address seller = order.owner;
        uint256 price = order.price;
        Ticket storage ticket = tickets[ticketId];
        uint256 activityId = ticket.activityId;

        // 支付代币给卖家
        require(
            lotteryToken.transferFrom(msg.sender, seller, price),
            "Token transfer failed"
        );

        // 转移NFT给买家
        _transfer(seller, msg.sender, ticketId);

        // 更新彩票所有权和状态
        ticket.owner = msg.sender;
        ticket.isListed = false;

        // 从订单簿中移除挂牌
        _removeOrder(activityId, price, ticketId);
        delete orders[ticketId];

        emit TicketSold(ticketId, price, msg.sender);
    }
}