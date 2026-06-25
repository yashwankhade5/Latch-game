use anchor_lang::{prelude::*, Bumps};

use crate::state::*;

use anchor_lang::system_program::{transfer, Transfer};

#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct SettleBattle<'info> {
    pub config: Account<'info, Config>,

    #[account(mut,
    address = config.admin)]
    admin: Signer<'info>,

    #[account(
        mut,
        seeds = [b"battle_state", battle_id.as_ref()],
        bump,close=winner
    )]
    pub battle_state: Account<'info, BattleState>,

    #[account(mut)]
pub winner: SystemAccount<'info>,
    #[account(
        mut,
        seeds = [b"vault", battle_id.as_ref()],
        bump,
        
        
    )]
    pub vault: SystemAccount<'info>,
    

    pub system_program: Program<'info, System>,
}

impl<'info> SettleBattle<'info> {
    pub fn settle_battle(&mut self, battle_id: [u8; 16], vault_bump: u8) -> Result<()> {
        require!(
            self.battle_state.status == BattleStatus::Ready,
            MyError::BattleNotReady
        );
        require!(
            self.winner.key() == self.battle_state.player_a
                || Some(self.winner.key()) == self.battle_state.player_b,
            MyError::WinnerAccountNotPlayer
        );
        self.battle_state.winner = Some(self.winner.key());
        self.battle_state.status = BattleStatus::Resolved;
        let bump =[vault_bump];
        let signer_seeds: &[&[&[u8]]] = &[&[b"vault", battle_id.as_ref(), &bump]];

        // transfer wager sol from player a to vault
        let cpi_context = CpiContext::new(
            self.system_program.to_account_info(),
            Transfer {
                from: self.vault.to_account_info(),
                to: self.winner.to_account_info(),
            },
        )
        .with_signer(signer_seeds);

        transfer(cpi_context, self.vault.lamports())?;

        msg!("Reward is given to winner");

        Ok(())
    }
}
