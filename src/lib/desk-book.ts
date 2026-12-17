import type { LedgerRow, Mandate, PayCurrency, Vendor, Verdict } from "@/lib/signet";

export type Book = {
  day: string;
  spent: Record<string, { today: number; life: number }>;
  ledger: LedgerRow[];
  vendors: Vendor[];
  allow: Record<string, string[]>;
  agents: Mandate[];
};

const ID = /^[a-zA-Z0-9_-]{1,80}$/;
const ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const HASH = /^0x[a-fA-F0-9]{64}$/;

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function emptyBook(): Book {
  return { day: today(), spent: {}, ledger: [], vendors: [], allow: {}, agents: [] };
}

export function deskMessage(account: string): string {
  return `Signet saves agents, vendors, and transactions for ${account.toLowerCase()} on this desk.`;
}

export function isEmptyBook(book: Book): boolean {
  return book.agents.length === 0 && book.vendors.length === 0 && book.ledger.length === 0;
}

export function bookKey(account: string): string {
  return `signet-arc:${account.toLowerCase()}`;
}

export function parseBook(input: unknown): Book {
  if (!input || typeof input !== "object") throw new Error("The record was empty.");
  const raw = input as Partial<Book>;
  const agents = overlaySaved(raw, asArray(raw.agents, "Agents").slice(0, 40).map(parseAgent));
  const vendors = asArray(raw.vendors, "Vendors").slice(0, 80).map(parseVendor);
  const vendorIds = new Set(vendors.map((vendor) => vendor.id));
  const agentIds = new Set<string>();
  for (const agent of agents) {
    if (agentIds.has(agent.id)) throw new Error("Two agents share an id.");
    agentIds.add(agent.id);
    agent.allow = agent.allow.filter((id) => vendorIds.has(id));
  }
  const seen = new Set<string>();
  const ledger = asArray(raw.ledger, "Transactions")
    .slice(0, 400)
    .map(parseRow)
    .filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
  const day = typeof raw.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.day) ? raw.day : today();
  return compose(day, agents, vendors, ledger);
}

export function compose(day: string, agents: Mandate[], vendors: Vendor[], ledger: LedgerRow[]): Book {
  const current = day === today() ? day : today();
  const liveAgents = day === today() ? agents : agents.map((agent) => ({ ...agent, spentToday: 0 }));
  return {
    day: current,
    agents: liveAgents,
    vendors,
    ledger,
    spent: Object.fromEntries(liveAgents.map((agent) => [agent.id, { today: agent.spentToday, life: agent.spentLife }])),
    allow: Object.fromEntries(liveAgents.map((agent) => [agent.id, agent.allow])),
  };
}

function overlaySaved(raw: Partial<Book>, agents: Mandate[]): Mandate[] {
  const allow = raw.allow && typeof raw.allow === "object" ? raw.allow : {};
  const spent = raw.spent && typeof raw.spent === "object" ? raw.spent : {};
  const day = typeof raw.day === "string" ? raw.day : today();
  return agents.map((agent) => {
    const savedAllow = allow[agent.id];
    const savedSpent = spent[agent.id];
    return {
      ...agent,
      allow: agent.allow.length ? agent.allow : Array.isArray(savedAllow) ? savedAllow.filter((id): id is string => typeof id === "string") : [],
      spentToday: day === today() && savedSpent ? softAmount(savedSpent.today, agent.spentToday) : agent.spentToday,
      spentLife: savedSpent ? softAmount(savedSpent.life, agent.spentLife) : agent.spentLife,
    };
  });
}

function softAmount(value: unknown, fallback: number): number {
  const numeric = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1_000_000_000) return fallback;
  return Math.round(numeric * 1e8) / 1e8;
}

function asArray(value: unknown, label: string): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`${label} were not a list.`);
  return value;
}

function parseAgent(value: unknown): Mandate {
  const raw = object(value, "Agent");
  const id = text(raw.id, "Agent id", 80);
  if (!ID.test(id)) throw new Error("An agent id is not valid.");
  const status = raw.status === "paused" ? "paused" : "live";
  return {
    id,
    agent: text(raw.agent, "Agent name", 80),
    duty: optionalText(raw.duty, "Pays the vendors you allow", 200),
    perPayment: amount(raw.perPayment, "Per payment"),
    daily: amount(raw.daily, "Daily budget"),
    lifetime: amount(raw.lifetime, "Lifetime cap"),
    countersignAbove: amount(raw.countersignAbove, "Countersign"),
    spentToday: amount(raw.spentToday ?? 0, "Spent today"),
    spentLife: amount(raw.spentLife ?? 0, "Spent lifetime"),
    allow: asArray(raw.allow, "Allowlist").map((id) => {
      const vendorId = text(id, "Allowlist id", 80);
      if (!ID.test(vendorId)) throw new Error("An allowlist id is not valid.");
      return vendorId;
    }),
    status,
  };
}

function parseVendor(value: unknown): Vendor {
  const raw = object(value, "Vendor");
  const id = text(raw.id, "Vendor id", 80);
  if (!ID.test(id)) throw new Error("A vendor id is not valid.");
  const address = text(raw.address, "Vendor address", 42);
  if (!ADDRESS.test(address)) throw new Error("A vendor address is not valid.");
  if (address.toLowerCase() === "0x70997970c51812dc3a010c7d01b50e0d17dc79c8") throw new Error("That payout address cannot be saved.");
  const currency = raw.currency;
  if (currency !== "USDC" && currency !== "EURC" && currency !== "cirBTC") throw new Error("A vendor currency is not valid.");
  return {
    id,
    name: text(raw.name, "Vendor name", 80),
    detail: text(raw.detail ?? "Payout on Arc", "Vendor detail", 120),
    currency: currency as PayCurrency,
    address,
  };
}

function parseRow(value: unknown): LedgerRow {
  const raw = object(value, "Transaction");
  const id = text(raw.id, "Transaction id", 80);
  if (!ID.test(id)) throw new Error("A transaction id is not valid.");
  const verdict = raw.verdict;
  if (verdict !== "settle" && verdict !== "hold" && verdict !== "deny") throw new Error("A transaction verdict is not valid.");
  const asset = raw.asset === undefined || raw.asset === null ? undefined : raw.asset;
  if (asset !== undefined && asset !== "USDC" && asset !== "cirBTC") throw new Error("A transaction asset is not valid.");
  const hash = raw.hash === undefined || raw.hash === null || raw.hash === "" ? undefined : text(raw.hash, "Transaction hash", 66);
  if (hash && !HASH.test(hash)) throw new Error("A transaction hash is not valid.");
  const vendorId = raw.vendorId === undefined || raw.vendorId === null || raw.vendorId === "" ? undefined : text(raw.vendorId, "Transaction vendor", 80);
  if (vendorId && !ID.test(vendorId)) throw new Error("A transaction vendor id is not valid.");
  const fromAddress = optionalAddress(raw.fromAddress);
  const toAddress = optionalAddress(raw.toAddress);
  const reason = typeof raw.reason === "string" && raw.reason.trim() ? raw.reason.trim().slice(0, 180) : undefined;
  return {
    id,
    time: text(raw.time, "Transaction time", 32),
    agent: text(raw.agent, "Transaction agent", 80),
    vendor: text(raw.vendor, "Transaction vendor", 80),
    vendorId,
    amountLabel: text(raw.amountLabel, "Transaction amount", 80),
    usdc: amount(raw.usdc, "Transaction USDC"),
    asset,
    assetAmount: raw.assetAmount === undefined || raw.assetAmount === null ? undefined : amount(raw.assetAmount, "Transaction asset amount"),
    verdict: verdict as Verdict,
    rule: text(raw.rule, "Transaction rule", 120),
    hash,
    fromAddress,
    toAddress,
    reason,
  };
}

function optionalAddress(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const address = value.trim();
  if (!ADDRESS.test(address)) return undefined;
  return address;
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} was not valid.`);
  return value as Record<string, unknown>;
}

function optionalText(value: unknown, fallback: string, max: number): string {
  if (typeof value !== "string" || !value.trim()) return fallback;
  return text(value, "Text", max);
}

function text(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new Error(`${label} was not text.`);
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw new Error(`${label} was not valid.`);
  return trimmed;
}

function amount(value: unknown, label: string): number {
  const numeric = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1_000_000_000) throw new Error(`${label} was not a valid amount.`);
  return Math.round(numeric * 1e8) / 1e8;
}
