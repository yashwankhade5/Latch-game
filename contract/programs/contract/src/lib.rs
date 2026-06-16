use anchor_lang::prelude::*;

declare_id!("o9Lk74U8rkWA9WBn8mfQWyCEzg7M5PA217dKVRm8NZk");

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
}