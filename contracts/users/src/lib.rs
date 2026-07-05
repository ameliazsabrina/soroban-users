#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token, Address, Env, String, Symbol, Vec,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct JarConfig {
    pub owner: Address,
    pub recipient: Address,
    pub title: String,
    pub memo: String,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TipReceipt {
    pub id: u64,
    pub from: Address,
    pub token: Address,
    pub amount: i128,
    pub message: String,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct JarStats {
    pub tip_count: u64,
    pub total_amount: i128,
}

const CONFIG: Symbol = symbol_short!("CONFIG");
const TIPS: Symbol = symbol_short!("TIPS");
const STATS: Symbol = symbol_short!("STATS");
const MAX_STORED_TIPS: u32 = 20;

#[contract]
pub struct TipJarContract;

#[contractimpl]
impl TipJarContract {
    pub fn initialize(env: Env, owner: Address, recipient: Address, title: String, memo: String) {
        if env.storage().instance().has(&CONFIG) {
            panic!("tip jar already initialized");
        }

        owner.require_auth();

        env.storage().instance().set(
            &CONFIG,
            &JarConfig {
                owner,
                recipient,
                title,
                memo,
            },
        );
        env.storage().instance().set(
            &STATS,
            &JarStats {
                tip_count: 0,
                total_amount: 0,
            },
        );
        env.storage()
            .instance()
            .set(&TIPS, &Vec::<TipReceipt>::new(&env));
    }

    pub fn get_config(env: Env) -> JarConfig {
        Self::read_config(&env)
    }

    pub fn update_config(env: Env, recipient: Address, title: String, memo: String) -> JarConfig {
        let mut config = Self::read_config(&env);
        config.owner.require_auth();

        config.recipient = recipient;
        config.title = title;
        config.memo = memo;

        env.storage().instance().set(&CONFIG, &config);
        config
    }

    pub fn tip(env: Env, from: Address, token: Address, amount: i128, message: String) -> TipReceipt {
        if amount <= 0 {
            panic!("tip amount must be positive");
        }

        from.require_auth();

        let config = Self::read_config(&env);
        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&from, &config.recipient, &amount);

        let mut stats: JarStats = env.storage().instance().get(&STATS).unwrap_or(JarStats {
            tip_count: 0,
            total_amount: 0,
        });
        stats.tip_count += 1;
        stats.total_amount += amount;

        let receipt = TipReceipt {
            id: stats.tip_count,
            from,
            token,
            amount,
            message,
        };

        let mut tips: Vec<TipReceipt> = env
            .storage()
            .instance()
            .get(&TIPS)
            .unwrap_or(Vec::new(&env));
        tips.push_back(receipt.clone());

        if tips.len() > MAX_STORED_TIPS {
            tips.remove(0);
        }

        env.storage().instance().set(&STATS, &stats);
        env.storage().instance().set(&TIPS, &tips);

        receipt
    }

    pub fn get_stats(env: Env) -> JarStats {
        env.storage().instance().get(&STATS).unwrap_or(JarStats {
            tip_count: 0,
            total_amount: 0,
        })
    }

    pub fn get_recent_tips(env: Env) -> Vec<TipReceipt> {
        env.storage()
            .instance()
            .get(&TIPS)
            .unwrap_or(Vec::new(&env))
    }

    fn read_config(env: &Env) -> JarConfig {
        env.storage()
            .instance()
            .get(&CONFIG)
            .expect("tip jar not initialized")
    }
}

mod test;
