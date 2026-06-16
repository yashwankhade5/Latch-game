# Latch Contract - Development Tasks

## Instructions Implementation

### ✅ 1. init_config
- [x] Instruction implementation
- [x] State: Config PDA
- [x] Logic: Store admin pubkey
- [x] LiteSVM test

**Signature:**
```rust
init_config(admin: Pubkey)
```
- **Signer:** deployer
- **Inits:** Config PDA
- **Effect:** Create config with admin authority

---

### ✅ 2. create_battle
- [x] Instruction implementation
- [x] State: BattleState PDA, Vault PDA
- [x] Logic: Transfer wager from player_a to vault
- [x] LiteSVM test

**Signature:**
```rust
create_battle(battle_id: [u8;16], scene: u8, wager_lamports: u64, deadline_unix: i64)
```
- **Signer:** player_a (pays wager)
- **Inits:** BattleState PDA, Vault PDA
- **Effect:** 
  - Transfer wager: player_a → vault
  - state = { player_a, status = Waiting }

---

### ⬜ 3. join_battle
- [ ] Instruction implementation
- [ ] State: Mutate BattleState, Vault
- [ ] Logic: Transfer wager from player_b to vault
- [ ] Guards: status == Waiting, now < deadline
- [ ] LiteSVM test

**Signature:**
```rust
join_battle(battle_id: [u8;16])
```
- **Signer:** player_b (pays wager)
- **Mutates:** BattleState, Vault
- **Guards:**
  - status == Waiting
  - now < deadline
- **Effect:**
  - Transfer wager: player_b → vault
  - state.player_b = Some(signer)
  - state.status = Ready

---

### ⬜ 4. settle
- [ ] Instruction implementation
- [ ] State: Mutate BattleState, Vault, winner_account
- [ ] Logic: Transfer entire vault balance to winner
- [ ] Guards: status == Ready, winner is player_a or player_b, signer is admin
- [ ] LiteSVM test

**Signature:**
```rust
settle(battle_id: [u8;16], winner: Pubkey)
```
- **Signer:** admin (must equal Config.admin)
- **Mutates:** BattleState, Vault, winner_account
- **Guards:**
  - status == Ready
  - winner == player_a || winner == player_b
  - signer == Config.admin
- **Effect:**
  - Transfer entire vault balance → winner
  - state.status = Resolved
  - state.winner = Some(winner)

---

### ⬜ 5. claim_timeout
- [ ] Instruction implementation
- [ ] State: Mutate BattleState, Vault
- [ ] Logic: Refund wagers to both players
- [ ] Guards: now >= deadline, status in { Waiting, Ready }
- [ ] LiteSVM test

**Signature:**
```rust
claim_timeout(battle_id: [u8;16])
```
- **Signer:** player_a OR player_b
- **Mutates:** BattleState, Vault
- **Guards:**
  - now >= deadline
  - status in { Waiting, Ready }
- **Effect:**
  - Return each player's wager to their wallet
  - state.status = Refunded

---

## Test Coverage Matrix

| Instruction | Unit Test | Integration Test | LiteSVM Test |
|------------|-----------|------------------|--------------|
| init_config | ✅ | ⬜ | ✅ |
| create_battle | ✅ | ⬜ | ✅ |
| join_battle | ⬜ | ⬜ | ⬜ |
| settle | ⬜ | ⬜ | ⬜ |
| claim_timeout | ⬜ | ⬜ | ⬜ |

---

## Test Scenarios

### join_battle Tests
- [ ] Successfully join waiting battle
- [ ] Fail: battle not in Waiting status
- [ ] Fail: deadline passed
- [ ] Verify vault receives correct wager
- [ ] Verify state updates to Ready

### settle Tests
- [ ] Successfully settle with player_a as winner
- [ ] Successfully settle with player_b as winner
- [ ] Fail: non-admin tries to settle
- [ ] Fail: battle not in Ready status
- [ ] Fail: invalid winner (not player_a or player_b)
- [ ] Verify full vault balance transferred to winner
- [ ] Verify state.winner set correctly

### claim_timeout Tests
- [ ] Successfully refund when deadline passed (Waiting status)
- [ ] Successfully refund when deadline passed (Ready status)
- [ ] Fail: deadline not reached
- [ ] Fail: battle already Resolved
- [ ] Verify both players receive their wagers back
- [ ] Verify only player_a refunded if status == Waiting

---

## Progress Summary

- **Completed Instructions:** 2/5 (40%)
- **Completed Tests:** 2/15 scenarios
- **Overall Progress:** ~30%

---

## Next Steps

1. Implement `join_battle` instruction
2. Write LiteSVM tests for `join_battle`
3. Implement `settle` instruction
4. Write LiteSVM tests for `settle`
5. Implement `claim_timeout` instruction
6. Write LiteSVM tests for `claim_timeout`
7. Add integration tests for full battle flow
8. Add edge case and error handling tests
