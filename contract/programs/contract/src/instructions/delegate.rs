use crate::state::*;
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::delegate;
use ephemeral_rollups_sdk::cpi::DelegateConfig;

use crate::state::*;

/// Add delegate function to the context
#[delegate]
#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct DelegateGameUpdate<'info> {
    pub config: Account<'info, Config>,

    #[account(mut,
    address = config.admin)]
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [b"battle_state", battle_id.as_ref()],
        bump
    )]
    pub battle_state: Account<'info, BattleState>,

    /// CHECK The pda to delegate
    #[account(
        mut,
        seeds = [b"er_state", battle_id.as_ref()],
        bump,
        del
    )]
    pub game_updates: Account<'info, GameUpdates>,

    /// CHECK: This is not dangerous because we don't read or write from this account
    pub validator: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> DelegateGameUpdate<'info> {
    pub fn delegate_game(&mut self, battle_id: [u8; 16]) -> Result<()> {
        require!(
            self.battle_state.status == BattleStatus::Ready,
            MyError::BattleNotReady
        );

        let seeds: &[&[u8]] = &[b"er_state", battle_id.as_ref()];

        self.delegate_game_updates(
            &self.admin,
            seeds,
            DelegateConfig {
                validator: Some(self.validator.key()),
                ..DelegateConfig::default()
            },
        )?;
        Ok(())
    }
}
