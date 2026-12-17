import Link from "next/link";
import { Logo, Mark } from "@/components/mark";

export function Footer() {
  return (
    <footer className="no-print mt-auto hidden border-t border-white/10 md:block">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-x-10 gap-y-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="inline-flex h-9 items-center">
            <Logo className="h-9 w-auto" />
          </Link>
          <p className="mt-4 text-sm leading-6 text-zinc-400">
            USDC mandates for agents. Under the line, the agent settles. Above the line, a person releases it. Outside the signet, the treasury
            does not move.
          </p>
        </div>
        <div>
          <p className="flex h-9 items-center text-xs font-semibold uppercase tracking-[0.16em] text-white">Product</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/desk">
                Treasury desk
              </Link>
            </li>
            <li>
              <a className="text-zinc-300 hover:text-white" href="/#product">
                Settle, hold, deny
              </a>
            </li>
            <li>
              <a className="text-zinc-300 hover:text-white" href="/#path">
                Arc Testnet
              </a>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/about">
                About
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="flex h-9 items-center text-xs font-semibold uppercase tracking-[0.16em] text-white">Review</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/desk">
                Connect the treasury wallet
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/desk">
                Set an agent
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/desk">
                Add a vendor address
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/desk">
                Settle on Arc Testnet
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="flex h-9 items-center text-xs font-semibold uppercase tracking-[0.16em] text-white">Circle</p>
          <p className="mt-4 text-sm leading-6 text-zinc-400">
            Aimed at the Arc and Circle ecosystems: AI agents, treasury controls, and stablecoin FX. USDC is the unit of account. Arc is the
            settlement layer.
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-5 sm:px-6">
          <div className="brand-marquee w-full">
            <div className="brand-marquee-track">
              <BrandPair />
              <BrandPair />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function BrandPair() {
  return (
    <div className="flex items-center gap-8 pr-8 text-zinc-500">
      <Link href="/" className="inline-flex items-center gap-2">
        <Mark className="h-7 w-7" />
        <span className="font-display text-sm uppercase tracking-wide">Signet</span>
      </Link>
      <span className="font-display text-sm uppercase tracking-wide">USDC mandates for Arc</span>
    </div>
  );
}
