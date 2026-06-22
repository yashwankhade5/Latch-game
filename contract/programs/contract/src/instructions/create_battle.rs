use anchor_lang::prelude::*;

use crate::state::*;
use anchor_lang::system_program::{transfer, Transfer};

#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct CreateBattle<'info> {
    #[account(mut)]
    player_a: Signer<'info>,

    #[account(
        init,
        payer = player_a,
        space = 8+ BattleState::INIT_SPACE,
        seeds = [b"battle_state", battle_id.as_ref()],
        bump
    )]
    pub battle_state: Account<'info, BattleState>,

    #[account(
        mut,
        seeds = [b"vault", battle_id.as_ref()],
        bump
    )]
    pub vault: SystemAccount<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> CreateBattle<'info> {
    pub fn create_battle(
        &mut self,
        battle_id: [u8; 16],
        scene: u8,
        wager_lamports: u64,
        deadline_unix: i64,
        bump: &CreateBattleBumps,
    ) -> Result<()> {
        self.battle_state.set_inner(BattleState {
            battle_id: battle_id,
            scene: scene,
            deadline_unix: deadline_unix,
            player_a: self.player_a.key(),
            player_b: None,
            status: BattleStatus::Waiting,
            wager_lamports: wager_lamports,
            bump: bump.battle_state,
            winner: None,
        });

        // transfer wager sol from player a to vault
        let cpi_context = CpiContext::new(
            self.system_program.to_account_info(),
            Transfer {
                from: self.player_a.to_account_info(),
                to: self.vault.to_account_info(),
            },
        );

        transfer(cpi_context, wager_lamports)?;

        msg!("Vault Initialized and Match Created!");

        Ok(())
    }
}
