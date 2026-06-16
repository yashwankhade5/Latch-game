# Latch

**A real-time PvP wagering game powered by Solana.**

Latch combines competitive multiplayer gameplay with blockchain-backed prize settlement. Players stake cryptocurrency, battle in real-time arenas, and receive automated payouts directly through Solana smart contracts.

---

## Why Latch?

Traditional online gaming platforms often rely on centralized systems to manage entry fees, match outcomes, and rewards. This creates trust issues because players must rely entirely on the platform to handle funds fairly.

Latch addresses this problem by using blockchain technology for wager custody and payouts while keeping gameplay fast through a traditional game server architecture.

With Latch:

* Players maintain ownership of their funds until they enter a match.
* Wagers are locked in a transparent on-chain escrow.
* Match outcomes are validated by the game server.
* Prize payouts are executed automatically through Solana smart contracts.
* Players can verify transactions directly on-chain.

---

## What Does Latch Do?

Latch allows players to:

1. Connect a Solana wallet.
2. Join or create a wager-based match.
3. Deposit funds into a secure on-chain vault.
4. Compete in a real-time multiplayer battle.
5. Win the match and receive the combined prize pool.

The platform combines the speed of modern multiplayer gaming with the transparency and security of blockchain settlement.

---

## How It Works

### Step 1: Wallet Connection

Players connect a supported Solana wallet such as:

* Phantom
* Backpack
* Solflare

The wallet serves as the player's identity and enables secure transaction signing.

---

### Step 2: Authentication

Instead of using usernames and passwords, players authenticate by signing a unique message with their wallet.

This proves ownership of the wallet without exposing private keys.

---

### Step 3: Create or Join a Battle

A player can:

* Create a new battle with a chosen wager amount.
* Join an existing battle created by another player.

Once two players are matched, the battle begins.

---

### Step 4: Deposit Wagers

Before entering the arena:

* Each player deposits their wager.
* Funds are sent directly to a Solana smart contract.
* The smart contract locks the funds in a secure escrow vault.

Neither player nor the backend can withdraw these funds during the match.

---

### Step 5: Real-Time Combat

The game runs in the browser using Phaser 3 and communicates with the backend through WebSockets.

The backend acts as the authoritative game server and is responsible for:

* Synchronizing player actions
* Validating combat events
* Preventing common cheating attempts
* Determining the final winner

This ensures fair gameplay and consistent match results.

---

### Step 6: Match Resolution

When the battle ends:

* The backend verifies the winner.
* A settlement request is triggered.
* The Solana program validates the battle state.

Only valid matches can be settled.

---

### Step 7: Prize Distribution

After successful validation:

* The entire prize pool is released from escrow.
* Funds are transferred directly to the winner's wallet.
* The transaction is recorded permanently on-chain.

Players can independently verify the payout using a Solana explorer.

---

## System Architecture

### Frontend

Responsible for:

* Game rendering
* Player controls
* Wallet integration
* Transaction signing
* Real-time communication

**Technology**

* Phaser 3
* React
* Solana Wallet Adapter
* Socket.io Client

---

### Backend

Responsible for:

* Authentication
* Matchmaking
* Game state management
* Combat validation
* Database operations
* Settlement orchestration

**Technology**

* Node.js
* Express
* Socket.io
* PostgreSQL

---

### Solana Program

Responsible for:

* Escrow management
* Battle state storage
* Payout execution
* Refund handling

**Technology**

* Solana
* Anchor Framework
* Program Derived Addresses (PDAs)

---

## Security Design

### On-Chain Escrow

Player funds are stored inside program-controlled vault accounts rather than backend wallets.

This removes the need to trust the platform with custody of funds.

### Wallet-Based Authentication

Users authenticate through cryptographic signatures instead of passwords.

### Server-Authoritative Gameplay

The backend validates all critical gameplay events to reduce cheating and manipulation.

### Transparent Settlement

Every deposit, refund, and payout can be verified directly on the Solana blockchain.

---

## Typical User Journey

```text
Connect Wallet
       │
       ▼
Authenticate
       │
       ▼
Create / Join Match
       │
       ▼
Deposit Wager
       │
       ▼
Real-Time Battle
       │
       ▼
Winner Determined
       │
       ▼
Smart Contract Settlement
       │
       ▼
Prize Sent To Winner
```

---

## Project Goal

Latch demonstrates how blockchain technology can be integrated into multiplayer gaming without sacrificing gameplay speed or user experience.

The project explores a model where:

* Competitive games become trust-minimized.
* Prize pools are managed transparently.
* Players retain visibility into how funds move.
* Match outcomes can be settled securely and automatically.

By combining real-time multiplayer infrastructure with Solana smart contracts, Latch creates a foundation for skill-based gaming with verifiable rewards.
