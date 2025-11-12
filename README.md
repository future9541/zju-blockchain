# ZJU-blockchain-course-2025

⬆ 可以️修改成你自己的项目名。

> 第二次作业要求（以下内容提交时可以删除）：
> 
> 进阶的去中心化彩票系统，参与方包括：竞猜玩家、公证人
>
> **背景**：传统的体育彩票系统（例如我国的体育彩票）一般没有彩票交易功能：例如，对于“NBA本赛季MVP为某球员/F1的赛季总冠军为某车队”这类持续时间长的事件的下注一般在赛季开始前就会买定离手，这使得一旦出现突发或不确定事件（如球员A赛季报销/球队B买入强力球星/C车队车手受伤等），很多玩家的选择便会立即失去意义，导致彩票游戏的可玩性下降。因此，一个有趣的探索方向是让彩票系统拥有合规、方便的交易功能。
>
> 建立一个进阶的去中心化彩票系统（可以是体育彩票，或其它任何比赛节目的竞猜，例如《中国好声音》《我是歌手》年度总冠军等，可以参考 [Polymarket](https://polymarket.com/) ），在网站中：
> - 公证人（你自己）可以创立许多竞猜项目：例如某场比赛的输赢、年度总冠军的得主等，每个项目应当有2个或多个可能的选项，一定的彩票总金额（由公证人提供），以及规定好的结果公布时间。
> - 玩家首先领取到测试所需以太币。在网站中，对于一个竞猜项目和多个可能的选项：
>   1. 每个竞彩玩家都可以选择其中的某个选项并购买一定金额（自己定义）的彩票，购买后该玩家会获得一张对应的彩票凭证（一个 ERC721 合约中的 Token）
>   2. 在竞彩结果公布之前，任何玩家之间可以买卖他们的彩票，以应对项目进行期间的任何突发状况。具体的买卖机制如下：一个玩家可以以指定的金额挂单出售（ERC721 Delegate）自己的彩票，其它玩家如果觉得该彩票有利可图就可以买入他的彩票。双方完成一次 ERC721 Token 交易。
>   3. 公证人可以在时间截止时（简单起见，你可以随时终止项目）输入竞猜的结果并进行结算。所有胜利的玩家可以平分奖池中的金额。
> - Bonus（最多5分，若想要完成，可以直接将功能整合进上述要求中）：
>   1. （2分）发行一个 ERC20 合约，允许用户领取 ERC20 积分，并使用ERC20积分完成上述流程。
>   2. （3分）对交易彩票的过程实现一个简单的链上订单簿：卖方用户可以以不同价格出售一种彩票，网页上显示当前订单簿的信息（多少价格有多少该彩票正在出售）。其他用户可以根据最优价格购买彩票。
> - 可以对上述需求进行合理更改和说明。请大家专注于功能实现，网站UI美观程度不纳入评分标准，能让用户能够舒适操作即可。

**以下内容为作业仓库的README.md中需要描述的内容。请根据自己的需要进行修改并提交。**

作业提交方式为：**提交视频文件**和**仓库的链接**到指定邮箱。

## 如何运行

补充如何完整运行你的应用。

1. 在本地启动ganache应用。

2. 在 `./contracts` 中安装需要的依赖，运行如下的命令：
    ```bash
    npm install
    ```
3. 在 `./contracts` 中编译合约，运行如下的命令：
    ```bash
    npx hardhat compile
    ```
4. 修改hardhat.config.ts中的配置，部署合约给ganache，运行如下的命令：
    ```bash
    npx hardhat run scripts/deploy.ts --network ganache
    ```
5. 打开./frontend文件夹，修改地址配置,并复制abi文件到合约文件夹
6. 在 `./frontend` 中安装需要的依赖，运行如下的命令：
    ```bash
    npm install
    ```
7. 在 `./frontend` 中启动前端程序，运行如下的命令：
    ```bash
    npm run start
    ```

## 功能实现分析

### 下注购买彩票
```solidity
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
```
用户选择活动、投注金额和选项进行下注

系统验证活动状态、截止时间和选项有效性

使用ERC20代币支付投注金额，转移至合约账户

铸造ERC721 NFT作为彩票凭证，记录投注信息

更新活动彩票列表和全局计数器
### 买卖彩票
```solidity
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
```
彩票所有者可设置价格挂牌出售，系统记录订单信息

订单按价格分类存入订单簿，维护排序的价格级别

买家支付代币购买挂牌彩票，代币直接转移给卖家

执行NFT所有权转移，更新彩票状态为未挂牌

从订单簿中移除已完成交易的订单
### 结算活动
```solidity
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
```
活动创建者公布获胜选项，系统记录结果

结束活动时统计选择获胜选项的彩票数量

计算每位获胜者应得奖金（总奖金/获胜者数量）

向所有获胜者分发奖金，使用整数除法可能产生微小误差

若无获胜者，奖金返还活动创建者
### ERC20货币
```solidity
contract LotteryToken is ERC20 {
    mapping(address => bool) public hasClaimed;
    constructor() ERC20("Lottery Token", "LTT") {
        // 初始发行100万代币给管理员
        _mint(msg.sender, 1000000 * 10 ** decimals());
    }
    // 点击领取1000个代币，每个账户只能领取一次
    function claimTokens() external {
        require(!hasClaimed[msg.sender], "Each account can only claim tokens once");
        _mint(msg.sender, 1000 * 10 ** decimals());
        hasClaimed[msg.sender] = true;
    }
}
```
继承OpenZeppelin ERC20标准实现代币功能

合约部署时向管理员铸造100万初始代币

用户可领取1000测试代币，每个地址限领一次

使用mapping记录领取状态防止重复领取

代币用于投注支付、彩票交易和奖金分发
### 订单簿
```solidity
mapping(uint256 => mapping(uint256 => Order[])) public orderBook;
mapping(uint256 => uint256[]) public priceLevels;
mapping(uint256 => mapping(uint256 => bool)) public priceLevelExists;
```
使用嵌套映射实现订单簿数据结构：活动ID→价格→订单列表

维护排序的价格级别数组便于前端显示

提供获取订单簿接口，返回价格、选项和票证ID数组

挂牌时自动维护价格级别，确保价格有序

支持按价格和选项分类显示挂单信息
## 项目运行截图

### 部署合约成功截图
![1](image/1.png)
### Ganache部署后的截图
![1](image/2.png)
![1](image/3.png)
### 前端页面截图
![1](image/4.png)

前端的具体细节操作请见演示视频

## 参考内容

- 课程的参考Demo见：[DEMOs](https://github.com/LBruyne/blockchain-course-demos)。

- 快速实现 ERC721 和 ERC20：[模版](https://wizard.openzeppelin.com/#erc20)。记得安装相关依赖 ``"@openzeppelin/contracts": "^5.0.0"``。

- 如何实现ETH和ERC20的兑换？ [参考讲解](https://www.wtf.academy/en/docs/solidity-103/DEX/)

如果有其它参考的内容，也请在这里陈列。
