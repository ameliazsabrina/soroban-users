#![cfg(test)]

use super::*;
use soroban_sdk::{Env, String};

#[test]
fn test_create_and_get_user() {
    let env = Env::default();
    let contract_id = env.register(UsersContract, ());
    let client = UsersContractClient::new(&env, &contract_id);

    client.create_user(
        &String::from_str(&env, "Budi"),
        &String::from_str(&env, "budi@example.com"),
    );

    let users = client.get_users();
    assert_eq!(users.len(), 1);
    assert_eq!(users.get(0).unwrap().name, String::from_str(&env, "Budi"));
}

#[test]
fn test_delete_user() {
    let env = Env::default();
    let contract_id = env.register(UsersContract, ());
    let client = UsersContractClient::new(&env, &contract_id);

    client.create_user(
        &String::from_str(&env, "Budi"),
        &String::from_str(&env, "budi@example.com"),
    );

    let users = client.get_users();
    let id = users.get(0).unwrap().id;

    client.delete_user(&id);
    assert_eq!(client.get_users().len(), 0);
}