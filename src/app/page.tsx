import Link from "next/link";
import { MaterialCard } from "@/components/material-card";
import { Mark } from "@/components/mark";
import { EURC_PER_USDC } from "@/lib/signet";

const outcomes = [
  {
    kicker: "Settle",
    title: "Under the line",
    detail: "The agent pays. USDC moves. The ledger records the vendor, the amount, and the rule that passed.",
  },
  {
    kicker: "Hold",
    title: "A person releases it",
    detail: "The payment is inside the mandate and above the countersign. It waits on the desk until you sign the release. USDC stays in the wallet until that signature.",
  },
  {
    kicker: "Deny",
    title: "The debit never starts",
    detail: "A vendor outside the allowlist, a paused signet, or a blown cap stops the payment. The treasury balance does not move.",
  },
];

const arc = [
  {
    title: "USDC is the money",
    detail: "Every mandate, cap, and receipt is denominated in USDC. The treasury does not keep a second unit of account.",
  },
  {
    title: "Arc is the settlement layer",
    detail: "Agent commerce needs finality measured in seconds, and a fee token that is the same asset being spent. On Arc, that asset is USDC.",
  },
  {
    title: "FX is a treasury function",
    detail: `A vendor can invoice in EURC. The desk quotes it at ${EURC_PER_USDC} EURC per USDC and sends USDC on Arc Testnet.`,
  },
];

const path = [
  {
    step: "01",
    title: "Connect",
    detail: "The treasury wallet connects on Arc Testnet. USDC and cirBTC are read from the network and keep refreshing.",
  },
  {
    step: "02",
    title: "Set the signet",
    detail: "You name the agent and enter the per-payment cap, daily budget, lifetime cap, and countersign line.",
  },
  {
    step: "03",
    title: "Add the vendor",
    detail: "You add the payee and the address that receives USDC, EURC quoted into USDC, or cirBTC.",
  },
  {
    step: "04",
    title: "Settle, hold, or deny",
    detail: "Under the line, the wallet sends USDC. Above the line, you sign the release. Outside the signet, nothing is sent.",
  },
];

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto grid w-full max-w-6xl items-start gap-8 px-4 pt-10 sm:px-6 md:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c6f000]">Autonomous commerce on Arc</p>
          <h1 className="mt-4 flex items-center gap-4 text-white">
            <Mark className="h-16 w-16 sm:h-20 sm:w-20" />
            <span className="font-display text-[clamp(3.2rem,10vw,6.5rem)] uppercase leading-[0.86]">Signet</span>
          </h1>
          <p className="mt-6 max-w-xl text-2xl font-semibold leading-tight text-white sm:text-3xl">Give an agent a budget, not a key.</p>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
            A signet is a USDC mandate. The agent settles inside it. A person releases anything above the line. A payment outside the mandate
            never leaves the treasury. Circle infrastructure is the core: USDC is the asset, Arc is where it clears.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/desk" className="rounded-xl bg-[#c6f000] px-6 py-3.5 text-center text-sm font-semibold text-black">
              Open the desk
            </Link>
            <Link href="/about" className="rounded-xl border border-[#c6f000]/50 px-6 py-3.5 text-center text-sm font-semibold text-[#c6f000]">
              How it runs
            </Link>
          </div>
        </div>
        <MaterialCard highlight>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Arc Testnet</p>
          <p className="mt-3 text-lg font-semibold text-white">The desk is the product.</p>
          <ol className="mt-4 grid gap-3 text-sm leading-6 text-zinc-300">
            <li>Connect the treasury wallet. USDC and cirBTC refresh from chain 5042002.</li>
            <li>Name the agent and set the per-payment cap, daily budget, lifetime cap, and countersign line.</li>
            <li>Add the vendor and the address that receives the funds.</li>
            <li>Settle sends USDC now. Hold waits for your signature. Deny sends nothing. The explorer link is the receipt.</li>
          </ol>
          <Link href="/desk" className="mt-5 flex w-full items-center justify-center rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black">
            Open the desk
          </Link>
        </MaterialCard>
      </section>

      <section id="product" className="mx-auto mt-16 w-full max-w-6xl px-4 sm:px-6 md:mt-24">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">The product</p>
        <h2 className="mt-2 max-w-2xl font-display text-4xl uppercase leading-[0.9] text-white sm:text-5xl">Three outcomes. One treasury.</h2>
        <div className="mt-6 grid gap-3 lg:grid-cols-3">
          {outcomes.map((item, index) => (
            <MaterialCard key={item.kicker} highlight={index === 0}>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">{item.kicker}</p>
              <p className="mt-2 text-lg font-semibold text-white">{item.title}</p>
              <p className="mt-3 text-sm leading-6 text-zinc-400">{item.detail}</p>
            </MaterialCard>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 w-full max-w-6xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">A signet</p>
        <h2 className="mt-2 font-display text-4xl uppercase leading-[0.9] text-white sm:text-5xl">What the agent is allowed to spend</h2>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">You name each agent on the desk and set the limits. Those limits are the signet.</p>
        <div className="mt-6 grid gap-3 lg:grid-cols-3">
          <MaterialCard>
            <p className="font-display text-3xl uppercase leading-none text-white">Per payment</p>
            <p className="mt-3 text-sm leading-6 text-zinc-400">The most one transfer from that agent can be.</p>
          </MaterialCard>
          <MaterialCard>
            <p className="font-display text-3xl uppercase leading-none text-white">Daily budget</p>
            <p className="mt-3 text-sm leading-6 text-zinc-400">The most that agent can send today. It resets at midnight UTC.</p>
          </MaterialCard>
          <MaterialCard>
            <p className="font-display text-3xl uppercase leading-none text-white">Countersign</p>
            <p className="mt-3 text-sm leading-6 text-zinc-400">Above this line, the transfer waits until you release it.</p>
          </MaterialCard>
        </div>
      </section>

      <section className="mx-auto mt-16 w-full max-w-6xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Circle at the core</p>
        <h2 className="mt-2 max-w-3xl font-display text-4xl uppercase leading-[0.9] text-white sm:text-5xl">Programmable USDC, settled for agents.</h2>
        <div className="mt-6 grid gap-3 lg:grid-cols-3">
          {arc.map((item) => (
            <MaterialCard key={item.title}>
              <p className="text-lg font-semibold text-white">{item.title}</p>
              <p className="mt-3 text-sm leading-6 text-zinc-400">{item.detail}</p>
            </MaterialCard>
          ))}
        </div>
      </section>

      <section id="path" className="mx-auto mt-16 w-full max-w-6xl px-4 pb-8 sm:px-6 md:mt-24">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Path</p>
        <h2 className="mt-2 max-w-3xl font-display text-4xl uppercase leading-[0.9] text-white sm:text-5xl">Running on Arc Testnet.</h2>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
          Connect a wallet on Arc Testnet. Settle and Release each submit a USDC transfer. Deny sends nothing. The explorer link is the receipt.
        </p>
        <ol className="mt-6 grid gap-3 md:grid-cols-2">
          {path.map((item) => (
            <li key={item.step}>
              <MaterialCard>
                <p className="font-display text-3xl uppercase leading-none text-[#c6f000]">{item.step}</p>
                <p className="mt-3 text-lg font-semibold text-white">{item.title}</p>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{item.detail}</p>
              </MaterialCard>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
