import "server-only";

import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { compose, emptyBook, today, type Book } from "@/lib/desk-book";
import type { LedgerRow, Mandate, PayCurrency, Vendor } from "@/lib/signet";

const globalDb = globalThis as unknown as { signetDb?: DatabaseSync };

function migrateLedger(db: DatabaseSync) {
  for (const sql of [
    "ALTER TABLE signet_ledger ADD COLUMN from_address TEXT",
    "ALTER TABLE signet_ledger ADD COLUMN to_address TEXT",
    "ALTER TABLE signet_ledger ADD COLUMN reason TEXT",
  ]) {
    try {
      db.exec(sql);
    } catch {
      // The column is already on this database.
    }
  }
}

function database(): DatabaseSync {
  if (globalDb.signetDb) {
    migrateLedger(globalDb.signetDb);
    return globalDb.signetDb;
  }
  const directory = path.join(process.cwd(), "data");
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(path.join(directory, "signet.db"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS signet_account (
      address TEXT PRIMARY KEY,
      day TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS signet_agent (
      account TEXT NOT NULL,
      id TEXT NOT NULL,
      agent TEXT NOT NULL,
      duty TEXT NOT NULL,
      per_payment REAL NOT NULL,
      daily REAL NOT NULL,
      lifetime REAL NOT NULL,
      countersign REAL NOT NULL,
      spent_today REAL NOT NULL,
      spent_life REAL NOT NULL,
      allow_json TEXT NOT NULL,
      status TEXT NOT NULL,
      PRIMARY KEY (account, id)
    );
    CREATE TABLE IF NOT EXISTS signet_vendor (
      account TEXT NOT NULL,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      detail TEXT NOT NULL,
      currency TEXT NOT NULL,
      address TEXT NOT NULL,
      PRIMARY KEY (account, id)
    );
    CREATE TABLE IF NOT EXISTS signet_ledger (
      account TEXT NOT NULL,
      id TEXT NOT NULL,
      position INTEGER NOT NULL,
      time TEXT NOT NULL,
      agent TEXT NOT NULL,
      vendor TEXT NOT NULL,
      vendor_id TEXT,
      amount_label TEXT NOT NULL,
      usdc REAL NOT NULL,
      asset TEXT,
      asset_amount REAL,
      verdict TEXT NOT NULL,
      rule TEXT NOT NULL,
      hash TEXT,
      from_address TEXT,
      to_address TEXT,
      reason TEXT,
      PRIMARY KEY (account, id)
    );
  `);
  migrateLedger(db);
  globalDb.signetDb = db;
  return db;
}

export function readAccountBook(account: string): Book {
  const db = database();
  const owner = db.prepare("SELECT day FROM signet_account WHERE address = ?").get(account) as { day: string } | undefined;
  if (!owner) return emptyBook();
  const agents = (db.prepare("SELECT * FROM signet_agent WHERE account = ? ORDER BY agent").all(account) as AgentRow[]).map(toAgent);
  const vendorRows = db.prepare("SELECT * FROM signet_vendor WHERE account = ? ORDER BY name").all(account) as VendorRow[];
  const vendors = vendorRows.map(toVendor);
  const ledger = (db.prepare("SELECT * FROM signet_ledger WHERE account = ? ORDER BY position ASC").all(account) as LedgerSql[]).map((row) =>
    toRow(account, row, vendorRows),
  );
  const book = compose(owner.day, agents, vendors, ledger);
  if (owner.day !== today()) writeAccountBook(account, book);
  return book;
}

export function writeAccountBook(account: string, book: Book): void {
  const db = database();
  const insertAgent = db.prepare(
    `INSERT INTO signet_agent (account, id, agent, duty, per_payment, daily, lifetime, countersign, spent_today, spent_life, allow_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertVendor = db.prepare(
    `INSERT INTO signet_vendor (account, id, name, detail, currency, address) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertLedger = db.prepare(
    `INSERT INTO signet_ledger (account, id, position, time, agent, vendor, vendor_id, amount_label, usdc, asset, asset_amount, verdict, rule, hash, from_address, to_address, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO signet_account (address, day, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(address) DO UPDATE SET day = excluded.day, updated_at = excluded.updated_at`,
    ).run(account, book.day, new Date().toISOString());
    db.prepare("DELETE FROM signet_agent WHERE account = ?").run(account);
    db.prepare("DELETE FROM signet_vendor WHERE account = ?").run(account);
    db.prepare("DELETE FROM signet_ledger WHERE account = ?").run(account);
    for (const agent of book.agents) {
      insertAgent.run(
        account,
        agent.id,
        agent.agent,
        agent.duty,
        agent.perPayment,
        agent.daily,
        agent.lifetime,
        agent.countersignAbove,
        agent.spentToday,
        agent.spentLife,
        JSON.stringify(agent.allow),
        agent.status,
      );
    }
    for (const vendor of book.vendors) {
      insertVendor.run(account, vendor.id, vendor.name, vendor.detail, vendor.currency, vendor.address);
    }
    book.ledger.forEach((row, position) => {
      insertLedger.run(
        account,
        row.id,
        position,
        row.time,
        row.agent,
        row.vendor,
        row.vendorId ?? null,
        row.amountLabel,
        row.usdc,
        row.asset ?? null,
        row.assetAmount ?? null,
        row.verdict,
        row.rule,
        row.hash ?? null,
        row.fromAddress ?? account,
        row.toAddress ?? null,
        row.reason ?? null,
      );
    });
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

type AgentRow = {
  id: string;
  agent: string;
  duty: string;
  per_payment: number;
  daily: number;
  lifetime: number;
  countersign: number;
  spent_today: number;
  spent_life: number;
  allow_json: string;
  status: string;
};

type VendorRow = {
  id: string;
  name: string;
  detail: string;
  currency: string;
  address: string;
};

type LedgerSql = {
  id: string;
  time: string;
  agent: string;
  vendor: string;
  vendor_id: string | null;
  amount_label: string;
  usdc: number;
  asset: string | null;
  asset_amount: number | null;
  verdict: string;
  rule: string;
  hash: string | null;
  from_address: string | null;
  to_address: string | null;
  reason: string | null;
};

function toAgent(row: AgentRow): Mandate {
  const allow = JSON.parse(row.allow_json) as unknown;
  return {
    id: row.id,
    agent: row.agent,
    duty: row.duty,
    perPayment: row.per_payment,
    daily: row.daily,
    lifetime: row.lifetime,
    countersignAbove: row.countersign,
    spentToday: row.spent_today,
    spentLife: row.spent_life,
    allow: Array.isArray(allow) ? allow.filter((id): id is string => typeof id === "string") : [],
    status: row.status === "paused" ? "paused" : "live",
  };
}

function toVendor(row: VendorRow): Vendor {
  const currency: PayCurrency = row.currency === "EURC" || row.currency === "cirBTC" ? row.currency : "USDC";
  return { id: row.id, name: row.name, detail: row.detail, currency, address: row.address };
}

function toRow(account: string, row: LedgerSql, vendors: VendorRow[]): LedgerRow {
  const verdict = row.verdict === "hold" || row.verdict === "deny" ? row.verdict : "settle";
  const asset = row.asset === "cirBTC" || row.asset === "USDC" ? row.asset : undefined;
  const payee = vendors.find((vendor) => vendor.id === row.vendor_id) ?? vendors.find((vendor) => vendor.name === row.vendor);
  return {
    id: row.id,
    time: row.time,
    agent: row.agent,
    vendor: row.vendor,
    vendorId: row.vendor_id ?? undefined,
    amountLabel: row.amount_label,
    usdc: row.usdc,
    asset,
    assetAmount: row.asset_amount ?? undefined,
    verdict,
    rule: row.rule,
    hash: row.hash ?? undefined,
    fromAddress: row.from_address ?? account,
    toAddress: row.to_address ?? payee?.address,
    reason: row.reason ?? undefined,
  };
}
