import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const COOKIE = "signet-desk";
const MAX_AGE = 60 * 60 * 24 * 30;

export function deskCookieName(): string {
  return COOKIE;
}

export function sealAccount(account: string): string {
  const payload = Buffer.from(JSON.stringify({ account, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  const mac = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

export function openAccount(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const body = JSON.parse(Buffer.from(payload, "base64url").toString()) as { account?: unknown; exp?: unknown };
    if (typeof body.account !== "string" || typeof body.exp !== "number" || body.exp < Date.now()) return null;
    return body.account;
  } catch {
    return null;
  }
}

export function cookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: MAX_AGE };
}

function secret(): Buffer {
  const fromEnv = process.env.SIGNET_SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 32) return Buffer.from(fromEnv);
  const file = path.join(process.cwd(), "data", "session.key");
  mkdirSync(path.dirname(file), { recursive: true });
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"), { encoding: "utf8" });
  return Buffer.from(readFileSync(file, "utf8").trim(), "hex");
}
