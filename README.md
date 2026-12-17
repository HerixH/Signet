# Signet

<p align="center">
  <img src="public/brand/hero-mark.png" alt="Signet" width="180" />
</p>

<p align="center">
  <img src="public/brand/mark-links.svg" alt="Signet mark" width="72" />
</p>

Signet is a USDC spending mandate for an AI agent. The agent does not get a key. The connected wallet is the treasury. Signet checks each payment, then the wallet signs the transfer or nothing is sent.

USDC stays in the wallet until that wallet signs. A hold is a row on the desk. It is not an on-chain escrow.

## How a payment moves

```mermaid
flowchart LR
  Agent[Agent on the desk]
  Desk[Signet]
  Wallet[Treasury wallet]
  Arc[Arc Testnet]

  Agent -->|amount and vendor| Desk
  Desk -->|ask the wallet to sign| Wallet
  Wallet -->|USDC transfer| Arc
```

The desk never holds the USDC. Arc receives a normal ERC-20 transfer from the treasury address.

## Settle, hold, or deny

The owner names the agent and sets four limits: a per-payment cap, a daily budget, a lifetime cap, and a countersign line. The owner also adds the vendor addresses that agent may pay.

```mermaid
flowchart TD
  Start[Payment] --> Amount{Amount greater than zero?}
  Amount -->|no| Deny[Denied. Nothing is sent]
  Amount -->|yes| Live{Agent is live?}
  Live -->|no| Deny
  Live -->|yes| Allow{Vendor is on the allowlist?}
  Allow -->|no| Deny
  Allow -->|yes| Caps{Inside the per-payment, daily, and lifetime caps?}
  Caps -->|no| Deny
  Caps -->|yes| Line{At or under the countersign line?}
  Line -->|yes| Settle[Settled. The wallet signs USDC now]
  Line -->|no| Hold[Hold. USDC stays in the wallet until Release]
```

| Result | What happens |
| --- | --- |
| Settled | The payment is inside the mandate and at or under the countersign line. The wallet signs a USDC transfer on Arc. |
| Hold | The payment is inside the mandate and above the countersign line. It waits on the desk. Release is the transfer. |
| Denied | The vendor is off the allowlist, the agent is paused, or a cap is exceeded. No transaction is created. |

cirBTC payments always wait for Release. The wallet still needs USDC on Arc for gas. A euro invoice is quoted at 0.924 EURC per USDC and settled in USDC. Signet does not send EURC.

## Where each piece lives

```mermaid
flowchart TB
  subgraph browser [This browser]
    DeskUI[Desk]
    WalletExt[MetaMask, Coinbase Wallet, or another EVM wallet]
  end
  subgraph machine [This machine]
    Book[SQLite record for that wallet address]
  end
  subgraph arcnet [Arc Testnet]
    USDC[USDC contract]
    BTC[cirBTC contract]
  end

  DeskUI --> WalletExt
  DeskUI --> Book
  WalletExt --> USDC
  DeskUI -->|balance reads| USDC
  DeskUI -->|balance reads| BTC
```

The book stores the agents, vendors, caps, and ledger for the connected address. It is `data/signet.db` on the machine running the desk. That file is not in git. The owner signs a message before the desk will save that book for the address.

The ledger can be searched, and filtered by sent, received, settled, hold, or denied. View audit opens the payment on the desk: who paid, who was paid, the type, the reason, and the hash. Click a value to copy it.

## Arc Testnet

| | |
| --- | --- |
| Chain | Arc Testnet, chain id 5042002 |
| RPC | https://rpc.testnet.arc.io |
| Explorer | https://explorer.testnet.arc.io |
| USDC | `0x3600000000000000000000000000000000000000`, 6 decimals |
| cirBTC | `0xf0C4a4CE82A5746AbAAd9425360Ab04fbBA432BF`, 8 decimals |

Connect wallet in the header. Pick the wallet in this browser. Signet adds Arc Testnet to it. Gas on Arc is USDC, with 18 decimals in the chain settings. Token balances use the 6-decimal USDC contract above. Those two decimals are not the same number.

## Run the desk

```bash
npm install
npm run dev
```

Open http://localhost:3001/desk.

The desk reads USDC and cirBTC from the public Arc Testnet RPC. A transfer is sent only when you press Settled or Release and approve it in the wallet.
