use crate::state::*;
use anchor_lang::prelude::*;

#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct UpdateGameState<'info> {
    pub player: Signer<'info>,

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

impl<'info> UpdateGameState<'info> {
    pub fn game_update(&mut self, action: GameActions) -> Result<()> {
        require!(
            self.player.key() == self.game_updates.player_a
                || self.player.key() == self.game_updates.player_b,
            MyError::InvalidPlayer
        );

        match action {
            GameActions::Move { x, y } => {
                // Player A or B is moving
                if self.player.key() == self.game_updates.player_a {
                    self.game_updates.player_a_x = x;
                    self.game_updates.player_a_y = y;
                } else {
                    self.game_updates.player_b_x = x;
                    self.game_updates.player_b_y = y;
                }
            }
            GameActions::Attack { damage } => {
                // Player A or B is Attacking then Damage to the another
                if self.player.key() == self.game_updates.player_a {
                    self.game_updates.health_b = self.game_updates.health_b.saturating_sub(damage);
                } else {
                    self.game_updates.health_a = self.game_updates.health_a.saturating_sub(damage);
                }
            }
            GameActions::Heal { amount } => {
                // Player A or B is Healing
                if self.player.key() == self.game_updates.player_a {
                    self.game_updates.health_a = self.game_updates.health_a.saturating_add(amount);
                } else {
                    self.game_updates.health_b = self.game_updates.health_b.saturating_add(amount);
                }
            }
        }

        self.game_updates.tick += 1;

        Ok(())
    }
}
