use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey, // backend's settle authority
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct BattleState {
    pub battle_id: [u8; 16], // matches battles.battle_id
    pub scene: u8,           // 0 = Bridge, 1 = Dungeon
    pub player_a: Pubkey,

    pub player_b: Option<Pubkey>,
    pub wager_lamports: u64,
    pub status: BattleStatus,
    pub winner: Option<Pubkey>,
    pub deadline_unix: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, InitSpace)]
pub enum BattleStatus {
    Waiting,
    Ready,
    Resolved,
    Refunded,
}

#[account]
#[derive(InitSpace)]
pub struct GameUpdates {
    pub battle_id: [u8; 16],

    pub player_a: Pubkey,
    pub player_b: Pubkey,

    pub health_a: u8,
    pub health_b: u8,

    pub player_a_x: i16,
    pub player_a_y: i16,

    pub player_b_x: i16,
    pub player_b_y: i16,

    // pub phase: u8, // running/finished

    pub tick: u32,
    pub bump: u8,
}

#[error_code]
pub enum MyError {
    #[msg("Battle is not waiting for players")]
    BattleNotWaiting,
    #[msg("Battle expired")]
    BattleExpired,
    #[msg("Not a Live match")]
    BattleNotReady,
    #[msg("Winner dont match player")]
    WinnerAccountNotPlayer,
    #[msg("this account is not  player of this battle")]
    AccountNotPlayer,
    #[msg("Match is concluded")]
    BattleConcluded,
    #[msg("Player Mismatch")]
    InvalidPlayer,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, InitSpace)]
pub enum GameActions {
    Move { x: i16, y: i16 },
    Attack { damage: u8 },
    Heal { amount: u8 },
}
