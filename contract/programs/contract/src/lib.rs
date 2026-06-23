use anchor_lang::prelude::*;

declare_id!("4FJan3Nun52hmTp1JGFcLMZ3LHmp9pNDehWW91GKnsvD");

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
    pub fn join_battle(ctx: Context<JoinBattle>, battle_id: [u8; 16]) -> Result<()> {
        ctx.accounts.join_battle(battle_id)
    }
    pub fn settle_battle(ctx: Context<SettleBattle>, battle_id: [u8; 16]) -> Result<()> {
        ctx.accounts.settle_battle(battle_id, ctx.bumps.vault)
    }
    pub fn claim_timeout(ctx: Context<ClaimTimeOut>, battle_id: [u8; 16]) -> Result<()> {
        ctx.accounts.claim_timeout(battle_id, ctx.bumps.vault)
    }

    // ephemeral rollups imtegration
    pub fn create_er_state(
        ctx: Context<InitGameState>,
        battle_id: [u8; 16],
        player_a_x: i16,
        player_a_y: i16,
        player_b_x: i16,
        player_b_y: i16,
    ) -> Result<()> {
        ctx.accounts
            .crete_battle(battle_id, player_a_x, player_a_y, player_b_x, player_b_y)
    }

    pub fn delegate_game_state(
        ctx: Context<DelegateGameUpdate>,
        battle_id: [u8; 16],
    ) -> Result<()> {
        ctx.accounts.delegate_game(battle_id)
    }

    pub fn change_game_states(ctx: Context<UpdateGameState>, action: GameActions) -> Result<()> {
        ctx.accounts.game_update(action)
    }

    pub fn commit_updates(ctx: Context<CommitGameUpdates>) -> Result<()> {
        ctx.accounts.update_commits()
    }

    pub fn undelegate_game_state(ctx: Context<UnDelegateGameUpdate>) -> Result<()> {
        ctx.accounts.undelegate_game()
    }
}
