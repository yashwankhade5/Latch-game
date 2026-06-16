use anchor_lang::prelude::*;

use crate::state::*;

use anchor_lang::system_program::{transfer, Transfer};

#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct JoinBattle<'info> {
    #[account(mut)]
    player_b: Signer<'info>,

    #[account(
        mut,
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

impl<'info> JoinBattle<'info> {
    pub fn join_battle(
        &mut self,
        battle_id: [u8; 16],
    ) -> Result<()> {

        require!(self.battle_state.status != BattleStatus::Waiting,MyError::BattleNotWaiting);
        require!(Clock::get()?.unix_timestamp < self.battle_state.deadline_unix,MyError::BattleExpired);
       self.battle_state.player_b =Some(self.player_b.key());
       self.battle_state.status=BattleStatus::Ready;
       

        // transfer wager sol from player a to vault
        let cpi_context = CpiContext::new(
            self.system_program.to_account_info(),
            Transfer {
                from: self.player_b.to_account_info(),
                to: self.vault.to_account_info(),
            },
        );

        transfer(cpi_context,self.battle_state.wager_lamports)?;

        msg!("Both Player Joined the Match");

        Ok(())
    }
}
