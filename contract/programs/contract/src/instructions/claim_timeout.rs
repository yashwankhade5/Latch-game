use anchor_lang::prelude::*;

use crate::state::*;

use anchor_lang::system_program::{transfer, Transfer};

#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct ClaimTimeOut<'info> {
  #[account(mut)]
    pub claimant: Signer<'info>,

    #[account(
        mut,
        seeds = [b"battle_state", battle_id.as_ref()],
        bump
    )]
    pub battle_state: Account<'info, BattleState>,

 #[account(mut)]
pub player_b: Option<SystemAccount<'info>>,

    #[account(
        mut,
        seeds = [b"vault", battle_id.as_ref()],
        bump,
        
    )]
    pub vault: SystemAccount<'info>,
    

    pub system_program: Program<'info, System>,
}

impl<'info> ClaimTimeOut<'info> {
    pub fn claim_timeout(&mut self, battle_id: [u8; 16], vault_bump: u8) -> Result<()> {
      
require!(self.claimant.key() == self.battle_state.player_a || Some(self.claimant.key()) == self.battle_state.player_b,MyError::AccountNotPlayer);
require!(self.battle_state.status == BattleStatus::Ready ||self.battle_state.status == BattleStatus::Waiting,MyError::BattleConcluded);
// require!(self.battle_state.deadline_unix > Clock::get()?.unix_timestamp,MyError::BattleExpired);



  let bump =[vault_bump];
       let signer_seeds: &[&[&[u8]]] = &[&[b"vault", battle_id.as_ref(), &bump]];

        // transfer wager sol from player a to vault
        let cpi_context = CpiContext::new(
            self.system_program.to_account_info(),
            Transfer {
                from: self.vault.to_account_info(),
                to: self.claimant.to_account_info(),
            },
        )
        .with_signer(signer_seeds);

        transfer(cpi_context, 1*self.battle_state.wager_lamports)?;
    // refund optional player_b if exists
    if let Some(player_b) = &self.player_b {

        let cpi_ctx = CpiContext::new(
            self.system_program.to_account_info(),
            Transfer {
                from: self.vault.to_account_info(),
                to: player_b.to_account_info(),
            }
        )
        .with_signer(signer_seeds);

        transfer(
            cpi_ctx,
            self.battle_state.wager_lamports
        )?;
    }
self.battle_state.status =BattleStatus::Refunded;

        msg!("claim timeout");

        Ok(())
    }
}
