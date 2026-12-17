import { cookies } from "next/headers";
import { parseBook } from "@/lib/desk-book";
import { readAccountBook, writeAccountBook } from "@/lib/desk-db";
import { deskCookieName, openAccount } from "@/lib/desk-session";

export async function GET() {
  const account = await signedAccount();
  if (!account) return Response.json({ error: "Sign the wallet to open this record." }, { status: 401 });
  return Response.json({ account, book: readAccountBook(account) });
}

export async function PUT(request: Request) {
  const account = await signedAccount();
  if (!account) return Response.json({ error: "Sign the wallet to save this record." }, { status: 401 });
  try {
    const book = parseBook(await request.json());
    writeAccountBook(account, book);
    return Response.json({ account, book: readAccountBook(account) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The record was not saved.";
    return Response.json({ error: message }, { status: 400 });
  }
}

async function signedAccount(): Promise<string | null> {
  const jar = await cookies();
  return openAccount(jar.get(deskCookieName())?.value);
}
