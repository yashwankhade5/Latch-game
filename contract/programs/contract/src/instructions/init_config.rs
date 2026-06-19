use crate::state::Config;
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(
        init,
        payer = deployer,
        space = 8+Config::INIT_SPACE,
        seeds = [b"config", deployer.key().as_ref()],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub deployer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

impl<'info> InitConfig<'info> {
    pub fn init_config(&mut self, admin: Pubkey, bumps: &InitConfigBumps) -> Result<()> {
       
        self.config.set_inner(Config {
            admin,
            bump: bumps.config,
        });
        

        Ok(())
    }
}
