import type { Metadata } from "next";
import { DeskConsole } from "@/components/desk-console";
import { initialDeskQuery } from "@/lib/signet";

export const metadata: Metadata = {
  title: "Desk · Signet",
  description: "Evaluate a USDC payment against an agent mandate. Settle, hold for a person, or deny.",
};

export default async function DeskPage({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string; vendor?: string; amount?: string }>;
}) {
  const query = await searchParams;
  const initial = initialDeskQuery(query.agent, query.vendor, query.amount);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c6f000]">Treasury desk</p>
      <h1 className="mt-2 font-display text-5xl uppercase leading-[0.9] text-white sm:text-6xl">Signet</h1>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
        The wallet you connect is the treasury. Its USDC is what agents spend. Disconnect removes that wallet from the desk. Name the agent, set the limits, and add the vendor address. Under the line, that wallet sends USDC. Above the line, you sign the release. Outside the signet, nothing is sent.
      </p>
      <div className="mt-8">
        <DeskConsole initialAgent={initial.agent} initialVendor={initial.vendor} initialAmount={initial.amount} />
      </div>
    </main>
  );
}
