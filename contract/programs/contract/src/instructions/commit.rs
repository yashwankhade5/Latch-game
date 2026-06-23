use crate::state::*;
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::ephem::FoldableIntentBuilder;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;

use crate::state::*;

/// Account for the increment instruction + manual commit.
#[commit]
#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct CommitGameUpdates<'info> {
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
    )]
    pub game_updates: Account<'info, GameUpdates>,

    /// CHECK: This is not dangerous because we don't read or write from this account
    pub validator: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> CommitGameUpdates<'info> {
    pub fn update_commits(&mut self,) -> Result<()> {
        MagicIntentBundleBuilder::new(
            self.admin.to_account_info(),
            self.magic_context.to_account_info(),
            self.magic_program.to_account_info(),
        )
        .commit(&[self.game_updates.to_account_info()])
        .build_and_invoke()?;

        Ok(())
    }
}
