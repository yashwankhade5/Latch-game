use anchor_lang::prelude::*;

use crate::state::*;
use ephemeral_rollups_sdk::anchor::commit;

use ephemeral_rollups_sdk::ephem::FoldableIntentBuilder;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;

/// Add delegate function to the context
#[commit]
#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct UnDelegateGameUpdate<'info> {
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

impl<'info> UnDelegateGameUpdate<'info> {
    /// Undelegate the account from the delegation program
    pub fn undelegate_game(&mut self) -> Result<()> {
        require!(
            self.battle_state.status == BattleStatus::Ready,
            MyError::BattleNotReady
        );

        MagicIntentBundleBuilder::new(
            self.admin.to_account_info(),
            self.magic_context.to_account_info(),
            self.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[self.game_updates.to_account_info()])
        .build_and_invoke()?;

        Ok(())
    }
}
