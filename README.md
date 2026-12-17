# Signet

<p align="center">
  <img src="public/brand/hero-mark.png" alt="Signet mark" width="220" />
</p>

<p align="center">
  <img src="public/brand/mark-links.svg" alt="Signet links" width="88" />
</p>

Signet is a USDC spending mandate for an AI agent. The agent does not get a key. The wallet you connect is the treasury. Signet checks the payment first. The wallet signs the USDC transfer, or nothing is sent.

USDC stays in that wallet until the wallet signs. A hold is a row on the desk. It is not an on-chain escrow.

## Use the desk

```mermaid
flowchart LR
  A[Connect a wallet] --> B[Name the agent]
  B --> C[Set the caps and the countersign line]
  C --> D[Add the vendor address]
  D --> E[Enter the amount]
  E --> F{Signet decides}
  F --> G[Settled]
  F --> H[Hold]
  F --> I[Denied]
  H --> J[Release]
  G --> K[Hash on the ledger]
  J --> K
```

1. **Connect wallet** in the header. Pick MetaMask, Coinbase Wallet, or another EVM wallet in the browser. Signet adds Arc Testnet.
2. **Name the agent** and set the per-payment cap, the daily budget, the lifetime cap, and the countersign line.
3. **Add the vendor** and the address that receives the funds.
4. **Enter the amount.** Signet shows Settled, Hold, or Denied before anything moves.
5. **Approve in the wallet** only for Settled, or later for Release. Denied never opens the wallet.

## How the money moves

```mermaid
sequenceDiagram
  actor Owner
  participant Desk as Signet desk
  participant Wallet as Treasury wallet
  participant Arc as Arc Testnet

  Owner->>Desk: Amount, agent, and vendor
  Desk->>Desk: Allowlist, caps, countersign line
  alt Under the line
    Desk->>Wallet: Sign the USDC transfer
    Wallet->>Arc: ERC-20 transfer
    Arc-->>Desk: Transaction hash
  else Above the line, still inside the mandate
    Desk->>Owner: Hold. USDC stays in the wallet
    Owner->>Wallet: Release
    Wallet->>Arc: ERC-20 transfer
  else Off the allowlist or over a cap
    Desk->>Owner: Denied. Nothing is sent
  end
```

The desk never holds the USDC. Arc receives a normal transfer from the treasury address.

## Settle, hold, or deny

```mermaid
flowchart TD
  Start[Payment] --> Amount{Amount greater than zero?}
  Amount -->|No| Deny[Denied]
  Amount -->|Yes| Live{Agent is live?}
  Live -->|No| Deny
  Live -->|Yes| Allow{Vendor is on the allowlist?}
  Allow -->|No| Deny
  Allow -->|Yes| Caps{Inside the per-payment, daily, and lifetime caps?}
  Caps -->|No| Deny
  Caps -->|Yes| Line{At or under the countersign line?}
  Line -->|Yes| Settle[Settled. Wallet signs USDC now]
  Line -->|No| Hold[Hold until Release]
```

| Result | What you see | What moves |
| --- | --- | --- |
| Settled | Under the countersign line, inside every cap | The wallet signs USDC on Arc now |
| Hold | Inside the mandate, above the line | Nothing, until you press Release |
| Denied | Off the allowlist, paused agent, or over a cap | Nothing. No transaction |

cirBTC payments always wait for Release. The wallet still needs a little USDC on Arc for gas. A euro invoice is quoted at 0.924 EURC per USDC and paid in USDC. Signet does not send EURC.

## Where each piece lives

```mermaid
flowchart TB
  subgraph browser [Browser]
    DeskUI[Signet desk]
    WalletExt[Wallet extension]
  end
  subgraph machine [This machine]
    Book[Record for that wallet address]
  end
  subgraph arcnet [Arc Testnet]
    USDC[USDC]
    BTC[cirBTC]
  end

  DeskUI --> WalletExt
  DeskUI --> Book
  WalletExt -->|signed transfer| USDC
  DeskUI -->|balance read| USDC
  DeskUI -->|balance read| BTC
```

The record stores agents, vendors, caps, and the ledger for the connected address. It is `data/signet.db` on the machine running the desk, and it is not in git. The owner signs a message before the desk saves that record for the address.

The ledger has search, plus Sent, Received, Settled, Hold, and Denied. **View audit** opens the payment on the desk: who paid, who was paid, the type, the reason, and the hash. Click a value to copy it.

## Arc Testnet

| | |
| --- | --- |
| Chain | Arc Testnet, chain id 5042002 |
| RPC | https://rpc.testnet.arc.io |
| Explorer | https://explorer.testnet.arc.io |
| USDC | `0x3600000000000000000000000000000000000000`, 6 decimals |
| cirBTC | `0xf0C4a4CE82A5746AbAAd9425360Ab04fbBA432BF`, 8 decimals |

Gas on Arc is USDC with 18 decimals in the wallet's chain settings. Token balances use the 6-decimal USDC contract above. Those two decimal counts are different on purpose.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3001/desk.

Balances are read from the public Arc Testnet RPC. A transfer is sent only when you choose Settled or Release and approve it in the wallet.
