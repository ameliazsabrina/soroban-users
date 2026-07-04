#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Env, String, Symbol, Vec};

// Struktur data yang akan menyimpan users
#[contracttype]
#[derive(Clone, Debug)]
pub struct User {
    id: u64,
    name: String,
    email: String,
}

// Storage key untuk data users
const USER_DATA: Symbol = symbol_short!("USER_DATA");

#[contract]
pub struct UsersContract;

#[contractimpl]
impl UsersContract {
    pub fn get_users(env: Env) -> Vec<User> {
        // 1. ambil data users dari storage
        return env.storage().instance().get(&USER_DATA).unwrap_or(Vec::new(&env));
    }

    pub fn create_user(env: Env, name: String, email: String) -> String {
        // 1. ambil data users dari storage
        let mut users: Vec<User> = env.storage().instance().get(&USER_DATA).unwrap_or(Vec::new(&env));

        // 2. Buat object user baru
        let user = User {
            id: env.prng().gen::<u64>(),
            name: name,
            email: email,
        };

        // 3. tambahkan user baru ke users lama
        users.push_back(user);

        // 4. simpan users ke storage
        env.storage().instance().set(&USER_DATA, &users);

        return String::from_str(&env, "User berhasil ditambahkan");
    }

    // Fungsi untuk menghapus user berdasarkan id
    pub fn delete_user(env: Env, id: u64) -> String {
        // 1. ambil data users dari storage
        let mut users: Vec<User> = env.storage().instance().get(&USER_DATA).unwrap_or(Vec::new(&env));

        // 2. cari index user yang akan dihapus menggunakan perulangan
        for i in 0..users.len() {
            if users.get(i).unwrap().id == id {
                users.remove(i);

                env.storage().instance().set(&USER_DATA, &users);
                return String::from_str(&env, "Berhasil hapus user");
            }
        }

        return String::from_str(&env, "User tidak ditemukan");
    }
}

mod test;