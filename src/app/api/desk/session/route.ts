import { cookies } from "next/headers";
import { recoverAddress } from "@/lib/desk-auth";
import { deskMessage } from "@/lib/desk-book";
import { cookieOptions, deskCookieName, sealAccount } from "@/lib/desk-session";

const ADDRESS = /^0x[a-fA-F0-9]{40}$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { account?: unknown; signature?: unknown } | null;
  const account = typeof body?.account === "string" ? body.account.trim() : "";
  const signature = typeof body?.signature === "string" ? body.signature.trim() : "";
  if (!ADDRESS.test(account) || !signature) {
    return Response.json({ error: "The wallet did not provide an account." }, { status: 400 });
  }
  const recovered = recoverAddress(deskMessage(account), signature);
  if (!recovered || recovered !== account.toLowerCase()) {
    return Response.json({ error: "The signature does not match this wallet." }, { status: 401 });
  }
  const jar = await cookies();
  jar.set(deskCookieName(), sealAccount(account.toLowerCase()), cookieOptions());
  return Response.json({ account: account.toLowerCase() });
}

export async function DELETE() {
  const jar = await cookies();
  jar.set(deskCookieName(), "", { ...cookieOptions(), maxAge: 0 });
  return Response.json({ ok: true });
}
