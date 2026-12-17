"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Home", match: (path: string) => path === "/" },
  { href: "/desk", label: "Desk", match: (path: string) => path.startsWith("/desk") },
  { href: "/#path", label: "Path", match: () => false },
  { href: "/about", label: "About", match: (path: string) => path.startsWith("/about") },
] as const;

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#0b0d0a]/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      aria-label="Signet"
    >
      <div className="grid grid-cols-4">
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 px-1 py-2 text-[11px] font-semibold ${active ? "text-[#c6f000]" : "text-zinc-400"}`}
            >
              <TabIcon name={tab.label} />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function TabIcon({ name }: { name: "Home" | "Desk" | "Path" | "About" }) {
  const className = "h-6 w-6";
  if (name === "Home") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "Desk") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 7h16v11H4z" />
        <path d="M4 11h16M8 15h3" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "Path") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 18 10 6l4 8 4-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M6 19c1.2-2.6 3.2-4 6-4s4.8 1.4 6 4" strokeLinecap="round" />
    </svg>
  );
}
