import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";

const config: HardhatUserConfig = {
  solidity: "0.8.20",
  networks: {
    ganache: {
      // rpc url, change it according to your ganache configuration
      url: 'http://localhost:8545',
      // the private key of signers, change it according to your ganache user
      accounts: [
        '0x9cb6a736ec99373f21c334857f9ce3521683ed0d991b893c68a0dbf7f41718e7',
        '0x711b4f0157a633e477c09fb9e2d3698a9c527a35a746e5527a8609745554deb3',
        '0xedfe94615d1a4f99dfb0cef800cf34bc7bfd92d7bda0fd96eff24a0939dd8acd'
      ]
    },
  },
};

export default config;
