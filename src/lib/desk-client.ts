import { signWalletMessage } from "@/lib/arc";
import { bookKey, compose, deskMessage, emptyBook, isEmptyBook, parseBook, today, type Book } from "@/lib/desk-book";

export async function syncDesk(account: string): Promise<Book> {
  await openSession(account);
  const remote = await readRemote();
  const local = readLocal(account);
  const merged = mergeBooks(remote, local);
  if (merged.ledger.length !== remote.ledger.length || spentDrifted(remote, merged)) await writeRemote(merged);
  writeLocal(account, merged);
  return merged;
}

function mergeBooks(remote: Book, local: Book): Book {
  if (isEmptyBook(local)) return remote;
  if (isEmptyBook(remote)) return local;
  const seen = new Set(remote.ledger.map((row) => row.id));
  const ledger = [...local.ledger.filter((row) => !seen.has(row.id)), ...remote.ledger].slice(0, 400);
  const vendorIds = new Set(remote.vendors.map((vendor) => vendor.id));
  const vendors = [...remote.vendors, ...local.vendors.filter((vendor) => !vendorIds.has(vendor.id))].slice(0, 80);
  const remoteIds = new Set(remote.agents.map((agent) => agent.id));
  const agents = [
    ...remote.agents.map((agent) => {
      const extra = local.agents.find((item) => item.id === agent.id);
      if (!extra) return agent;
      return {
        ...agent,
        spentToday: Math.max(agent.spentToday, extra.spentToday),
        spentLife: Math.max(agent.spentLife, extra.spentLife),
        allow: [...new Set([...agent.allow, ...extra.allow])],
      };
    }),
    ...local.agents.filter((agent) => !remoteIds.has(agent.id)),
  ].slice(0, 40);
  return compose(today(), agents, vendors, ledger);
}

function spentDrifted(remote: Book, merged: Book): boolean {
  return merged.agents.some((agent) => {
    const prior = remote.agents.find((item) => item.id === agent.id);
    return !prior || prior.spentToday !== agent.spentToday || prior.spentLife !== agent.spentLife;
  });
}

export async function saveDesk(account: string, book: Book): Promise<void> {
  await openSession(account);
  await writeRemote(book);
  writeLocal(account, book);
}

export async function closeDesk(): Promise<void> {
  await fetch("/api/desk/session", { method: "DELETE" });
}

export function readLocal(account: string): Book {
  try {
    const raw = window.localStorage.getItem(bookKey(account));
    if (!raw) return emptyBook();
    return parseBook(JSON.parse(raw));
  } catch {
    return emptyBook();
  }
}

async function openSession(account: string): Promise<void> {
  const current = await fetch("/api/desk");
  if (current.ok) {
    const body = (await current.json()) as { account?: string };
    if (body.account === account.toLowerCase()) return;
  }
  const signature = await signWalletMessage(account, deskMessage(account));
  const saved = await fetch("/api/desk/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ account, signature }),
  });
  if (!saved.ok) {
    const body = (await saved.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "The wallet signature was not accepted.");
  }
}

async function readRemote(): Promise<Book> {
  const response = await fetch("/api/desk");
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "The record for this wallet could not be read.");
  }
  const body = (await response.json()) as { book?: unknown };
  return parseBook(body.book);
}

async function writeRemote(book: Book): Promise<void> {
  const response = await fetch("/api/desk", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(book),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "The record for this wallet could not be saved.");
  }
}

function writeLocal(account: string, book: Book) {
  window.localStorage.setItem(bookKey(account), JSON.stringify(book));
}
