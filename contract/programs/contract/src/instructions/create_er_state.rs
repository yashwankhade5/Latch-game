use anchor_lang::prelude::*;

use crate::state::*;

use anchor_lang::system_program::{transfer, Transfer};

#[derive(Accounts)]
#[instruction(battle_id: [u8; 16])]
pub struct InitGameState<'info> {
    pub config: Account<'info, Config>,

    #[account(mut,
    address = config.admin)]
    admin: Signer<'info>,

    #[account(
        mut,
        seeds = [b"battle_state", battle_id.as_ref()],
        bump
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

    #[account(
        init,
        payer = admin,
        seeds = [b"er_state", battle_id.as_ref()],
        space = 8 + GameUpdates::INIT_SPACE,
        bump,
    )]
    pub game_updates: Account<'info, GameUpdates>,

    pub system_program: Program<'info, System>,
}

impl<'info> InitGameState<'info> {
    pub fn crete_battle(
        &mut self,
        battle_id: [u8; 16],
        player_a_x: i16,
        player_a_y: i16,
        player_b_x: i16,
        player_b_y: i16,
    ) -> Result<()> {
        require!(
            self.battle_state.status == BattleStatus::Ready,
            MyError::BattleNotReady
        );

        // do create the er state game updates pda
        self.game_updates.set_inner(GameUpdates {
            battle_id: battle_id,
            bump: self.game_updates.bump,
            health_a: 100,
            health_b: 100,
            player_a: self.battle_state.player_a.key(),
            player_b: self.battle_state.player_b.unwrap().key(),
            player_a_x: player_a_x,
            player_a_y: player_a_y,
            player_b_x: player_b_x,
            player_b_y: player_b_y,
            tick: 0,
        });

        msg!("Reward is given to winner");

        Ok(())
    }
}
