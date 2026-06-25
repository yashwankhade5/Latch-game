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
        bump,
        close = claimant,
    )]
    pub battle_state: Account<'info, BattleState>,

    /// CHECK: Player A account for refund
    #[account(mut)]
    pub player_a: UncheckedAccount<'info>,

    #[account(mut)]
    pub player_b: Option<SystemAccount<'info>>,

    #[account(
        mut,
        seeds = [b"vault", battle_id.as_ref()],
        bump
    )]
    /// CHECK: Vault PDA used to hold wagers
    pub vault: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> ClaimTimeOut<'info> {
    pub fn claim_timeout(&mut self, battle_id: [u8; 16], vault_bump: u8) -> Result<()> {
        require!(
            self.claimant.key() == self.battle_state.player_a
                || Some(self.claimant.key()) == self.battle_state.player_b,
            MyError::AccountNotPlayer
        );
        require!(
            self.battle_state.status == BattleStatus::Ready
                || self.battle_state.status == BattleStatus::Waiting,
            MyError::BattleConcluded
        );

        let bump = [vault_bump];
        let signer_seeds: &[&[&[u8]]] = &[&[b"vault", battle_id.as_ref(), &bump]];

        // Refund player_a
        let cpi_context = CpiContext::new(
            self.system_program.to_account_info(),
            Transfer {
                from: self.vault.to_account_info(),
                to: self.player_a.to_account_info(),
            },
        )
        .with_signer(signer_seeds);

         if self.player_a.key() == self.battle_state.player_a && self.battle_state.status==BattleStatus::Ready {
                    transfer(cpi_context, self.vault.lamports()-self.battle_state.wager_lamports)?;
                } else if self.battle_state.status ==BattleStatus::Waiting {
                    transfer(cpi_context, self.vault.lamports())?;
                }

        // Refund player_b only if battle is Ready
        if self.battle_state.status == BattleStatus::Ready {
            if let Some(player_b) = &self.player_b {
                let cpi_ctx = CpiContext::new(
                    self.system_program.to_account_info(),
                    Transfer {
                        from: self.vault.to_account_info(),
                        to: player_b.to_account_info(),
                    },
                )
                .with_signer(signer_seeds);
                if player_b.key() == self.battle_state.player_a {
                    transfer(cpi_ctx, self.vault.lamports())?;
                } else {
                    transfer(cpi_ctx, self.battle_state.wager_lamports)?;
                }
            }
        }

        self.battle_state.status = BattleStatus::Refunded;

        msg!("claim timeout");

        Ok(())
    }
}
