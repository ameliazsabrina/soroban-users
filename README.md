# Stellar Tip Jar Page

A static donation page backed by a Soroban smart contract on Stellar testnet. The React frontend connects to Freighter, prepares a contract call through Stellar RPC, asks the donor to sign, and submits the tip transaction.

## What is included

- Soroban smart contract: `contracts/users`
- React + Vite frontend: `src`
- Freighter wallet integration
- Stellar testnet RPC transaction flow
- QR code for the configured tip jar payload

## Contract

The contract exposes these methods:

- `initialize(owner, recipient, title, memo)`
- `update_config(recipient, title, memo)`
- `tip(from, token, amount, message)`
- `get_config()`
- `get_stats()`
- `get_recent_tips()`

`tip` transfers the configured token from the donor to the recipient using Stellar's token contract interface, then stores a small on-chain receipt history.

## Frontend setup

Install dependencies:

```bash
pnpm install
```

Create local environment config:

```bash
cp .env.example .env
```

Set these values in `.env` after deploying and initializing the contract:

```bash
VITE_STELLAR_RPC_URL=https://soroban-testnet.stellar.org
VITE_TIP_JAR_CONTRACT_ID=<your deployed Soroban contract id>
VITE_TIP_TOKEN_CONTRACT_ID=<testnet token contract id>
VITE_RECIPIENT_ADDRESS=<recipient Stellar public key>
VITE_JAR_TITLE=Open Source Tip Jar
VITE_JAR_MEMO=Thanks for supporting this project on Stellar testnet.
```

Run the frontend:

```bash
pnpm run dev
```

Build the static site:

```bash
pnpm run build
```

## Soroban testnet flow

Build and test the contract:

```bash
cargo test
cargo build --target wasm32-unknown-unknown --release
```

Deploy the optimized WASM with the Stellar CLI, then call `initialize` with the owner address, recipient address, page title, and memo. The frontend expects the deployed contract id in `VITE_TIP_JAR_CONTRACT_ID`.

The frontend is configured for testnet only through `Networks.TESTNET` in [src/stellar.ts](/Users/mac/soroban-users/src/stellar.ts).
