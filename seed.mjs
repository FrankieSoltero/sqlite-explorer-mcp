// Creates data.db with a tiny, neutral sample dataset (customers + orders).
// Run once with: npm run seed
import Database from "better-sqlite3";

const db = new Database("data.db");

db.exec(`
  DROP TABLE IF EXISTS orders;
  DROP TABLE IF EXISTS customers;
  CREATE TABLE customers (
    id         INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    city       TEXT,
    created_at TEXT
  );
  CREATE TABLE orders (
    id          INTEGER PRIMARY KEY,
    customer_id INTEGER REFERENCES customers(id),
    total       REAL,
    status      TEXT,
    created_at  TEXT
  );
`);

const insC = db.prepare("INSERT INTO customers (name, city, created_at) VALUES (?, ?, ?)");
insC.run("Ada Lovelace", "London", "2026-01-01");
insC.run("Alan Turing", "Manchester", "2026-01-03");
insC.run("Grace Hopper", "New York", "2026-01-05");

const insO = db.prepare("INSERT INTO orders (customer_id, total, status, created_at) VALUES (?, ?, ?, ?)");
insO.run(1, 129.99, "paid", "2026-02-01");
insO.run(1, 59.5, "pending", "2026-03-15");
insO.run(2, 999.0, "paid", "2026-02-20");
insO.run(3, 12.0, "refunded", "2026-04-01");

// console.error -> stderr (never stdout in this project; see src/index.ts).
const c = db.prepare("SELECT count(*) AS n FROM customers").get().n;
const o = db.prepare("SELECT count(*) AS n FROM orders").get().n;
console.error(`Seeded ${c} customers and ${o} orders into data.db`);
db.close();
