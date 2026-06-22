use anchor_lang::prelude::*;

declare_id!("EjhoLdwKGbvpp3ydY8nSFq89r4aJBswUeaXWZXX5tW8b");

pub mod instructions;
pub mod state;

pub use crate::instructions::*;
pub use crate::state::*;

#[program]
pub mod contract {

    use super::*;

    pub fn initialize(ctx: Context<InitConfig>, admin: Pubkey) -> Result<()> {
        ctx.accounts.init_config(admin, &ctx.bumps)
    }

    pub fn create_battle(
        ctx: Context<CreateBattle>,
        battle_id: [u8; 16],
        scene: u8,
        wager_lamports: u64,
        deadline_unix: i64,
    ) -> Result<()> {
        ctx.accounts
            .create_battle(battle_id, scene, wager_lamports, deadline_unix, &ctx.bumps)
    }
       pub fn join_battle(
        ctx: Context<JoinBattle>,
        battle_id: [u8; 16],
    ) -> Result<()> {
        ctx.accounts
            .join_battle(battle_id)
    }
       pub fn settle_battle(
        ctx: Context<SettleBattle>,
        battle_id: [u8; 16],
    ) -> Result<()> {
        ctx.accounts
            .settle_battle(battle_id,ctx.bumps.vault)
    }
       pub fn claim_timeout(
        ctx: Context<ClaimTimeOut>,
        battle_id: [u8; 16],
    ) -> Result<()> {
        ctx.accounts
            .claim_timeout(battle_id,ctx.bumps.vault)
    }
}