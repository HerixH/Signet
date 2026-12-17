"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/mark";
import { useTheme } from "@/components/theme";
import { connectArc, refreshWallets, walletError, watchWallets, type WalletChoice } from "@/lib/arc";

const links = [
  { href: "/#product", label: "Product" },
  { href: "/desk", label: "Desk" },
  { href: "/#path", label: "Path" },
  { href: "/about", label: "About" },
];

export function Header() {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [wallets, setWallets] = useState<WalletChoice[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => watchWallets(setWallets), []);

  function connectWallet() {
    refreshWallets();
    setOpen((shown) => !shown);
    setNote(null);
  }

  async function choose(id: string) {
    setBusy(true);
    setNote(null);
    try {
      await connectArc(id);
      setOpen(false);
      if (pathname === "/desk") window.dispatchEvent(new Event("signet-connected"));
      else router.push("/desk");
    } catch (error) {
      setNote(walletError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/5 bg-[#0b0d0a]/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 md:h-auto md:px-6 md:py-5">
        <Link href="/" className="flex min-w-0 items-center">
          <Logo zoom className="h-8 w-auto sm:h-10" />
        </Link>
        <nav className="hidden items-center gap-4 text-sm font-medium text-zinc-300 lg:flex">
          {links.map((link) =>
            link.href.startsWith("/#") ? (
              <a key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </a>
            ) : (
              <Link key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </Link>
            ),
          )}
        </nav>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-white"
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          >
            <SunIcon />
            <MoonIcon />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={connectWallet}
              className="rounded-xl bg-[#c6f000] px-4 py-2.5 text-sm font-semibold text-black md:px-5 md:py-3 md:text-base"
            >
              Connect wallet
            </button>
            {open ? (
              <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-white/15 bg-[#141816] p-2 shadow-xl">
                {wallets.length === 0 ? (
                  <p className="px-2 py-2 text-sm leading-5 text-zinc-300">No wallet found. Install MetaMask, Coinbase Wallet, or another EVM wallet, then open this again.</p>
                ) : (
                  wallets.map((wallet) => {
                    const icon = wallet.icon.startsWith("data:image/") || wallet.icon.startsWith("https://") ? wallet.icon : "";
                    return (
                      <button
                        key={wallet.id}
                        type="button"
                        onClick={() => choose(wallet.id)}
                        disabled={busy}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-semibold text-white hover:bg-white/5 disabled:opacity-60"
                      >
                        {icon ? <img src={icon} alt="" className="h-5 w-5 rounded" /> : null}
                        {wallet.name}
                      </button>
                    );
                  })
                )}
                {note ? <p className="px-2 py-2 text-xs leading-5 text-white">{note}</p> : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon-for-dark h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon-for-light h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M16.5 13.2A6.2 6.2 0 0 1 10.8 4.5 6.5 6.5 0 1 0 19.5 13.2a6.2 6.2 0 0 1-3 0Z" strokeLinejoin="round" />
    </svg>
  );
}

