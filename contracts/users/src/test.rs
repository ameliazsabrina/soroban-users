#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, token, Address, Env, String};

fn setup(env: &Env) -> (TipJarContractClient<'_>, Address, Address, Address, token::Client<'_>) {
    env.mock_all_auths();

    let owner = Address::generate(env);
    let recipient = Address::generate(env);
    let donor = Address::generate(env);
    let contract_id = env.register(TipJarContract, ());
    let client = TipJarContractClient::new(env, &contract_id);
    let token_admin = Address::generate(env);
    let token_id = env.register_stellar_asset_contract_v2(token_admin).address();
    let token_client = token::Client::new(env, &token_id);
    let token_admin_client = token::StellarAssetClient::new(env, &token_id);

    token_admin_client.mint(&donor, &1_000_000_000);
    client.initialize(
        &owner,
        &recipient,
        &String::from_str(env, "Creator Tip Jar"),
        &String::from_str(env, "Thanks for supporting the project"),
    );

    (client, recipient, donor, token_id, token_client)
}

#[test]
fn initializes_tip_jar_config() {
    let env = Env::default();
    let (client, recipient, _, _, _) = setup(&env);

    let config = client.get_config();

    assert_eq!(config.recipient, recipient);
    assert_eq!(config.title, String::from_str(&env, "Creator Tip Jar"));
    assert_eq!(
        config.memo,
        String::from_str(&env, "Thanks for supporting the project")
    );
}

#[test]
fn accepts_tip_and_records_receipt() {
    let env = Env::default();
    let (client, recipient, donor, token_id, token_client) = setup(&env);

    let receipt = client.tip(
        &donor,
        &token_id,
        &250_000_000,
        &String::from_str(&env, "Great work"),
    );

    assert_eq!(receipt.id, 1);
    assert_eq!(receipt.from, donor.clone());
    assert_eq!(receipt.amount, 250_000_000);
    assert_eq!(token_client.balance(&recipient), 250_000_000);
    assert_eq!(token_client.balance(&donor), 750_000_000);

    let stats = client.get_stats();
    assert_eq!(stats.tip_count, 1);
    assert_eq!(stats.total_amount, 250_000_000);

    let tips = client.get_recent_tips();
    assert_eq!(tips.len(), 1);
    assert_eq!(tips.get(0).unwrap().message, String::from_str(&env, "Great work"));
}

#[test]
fn owner_can_update_config() {
    let env = Env::default();
    let (client, _, _, _, _) = setup(&env);
    let new_recipient = Address::generate(&env);

    let config = client.update_config(
        &new_recipient,
        &String::from_str(&env, "New Jar"),
        &String::from_str(&env, "New memo"),
    );

    assert_eq!(config.recipient, new_recipient);
    assert_eq!(config.title, String::from_str(&env, "New Jar"));
}
