import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  const balance = await deployer.getBalance();
  console.log("Account balance:", ethers.utils.formatEther(balance), "ETH");

  if (balance.lt(ethers.utils.parseEther("0.1"))) {
    throw new Error("Insufficient balance for deployment");
  }

  // 部署 LotteryToken 代币合约
  const LotteryToken = await ethers.getContractFactory("LotteryToken");
  const lotteryToken = await LotteryToken.deploy();
  await lotteryToken.deployed();
  const lotteryTokenAddress = lotteryToken.address;
  console.log(`LotteryToken deployed to ${lotteryTokenAddress}`);

  // 部署 EasyBet 主合约
  const EasyBet = await ethers.getContractFactory("EasyBet");
  const easyBet = await EasyBet.deploy();
  await easyBet.deployed();
  console.log(`EasyBet deployed to ${easyBet.address}`);

  // 初始化 EasyBet 合约
  console.log("Initializing EasyBet with LotteryToken address...");
  const initTx = await easyBet.initialize(lotteryTokenAddress);
  await initTx.wait();
  console.log(`EasyBet initialized with LotteryToken at ${lotteryTokenAddress}`);
  console.log("=== 部署完成 ===");
  console.log("请手动更新以下合约地址到 contract_addresses.json:");
  console.log(`LotteryToken: ${lotteryTokenAddress}`);
  console.log(`EasyBet: ${easyBet.address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});