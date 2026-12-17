"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MaterialCard } from "@/components/material-card";
import { ARC_TESTNET, chosenWalletName, connectArc, disconnectArc, gasBuffer, isWalletPaused, readCirbtcBalance, readUsdcBalance, refreshWallets, resumeArc, sendToken, waitForWallets, walletError, watchAccounts, watchWallets, type WalletChoice } from "@/lib/arc";
import { closeDesk, readLocal, saveDesk, syncDesk } from "@/lib/desk-client";
import { bookKey, today, type Book } from "@/lib/desk-book";
import {
  EURC_PER_USDC,
  cirbtcText,
  ledgerReason,
  money,
  paymentType,
  review,
  round2,
  usdcCost,
  type LedgerRow,
  type Mandate,
  type PayCurrency,
  type Vendor,
  type Verdict,
} from "@/lib/signet";

const BLOCKED_PAYOUT = "0x70997970c51812dc3a010c7d01b50e0d17dc79c8";

type LedgerFilter = "all" | "sent" | "received" | "settled" | "hold" | "denied";

const LEDGER_FILTERS: { id: LedgerFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sent", label: "Sent" },
  { id: "received", label: "Received" },
  { id: "settled", label: "Settled" },
  { id: "hold", label: "Hold" },
  { id: "denied", label: "Denied" },
];

export function DeskConsole({
  initialAgent,
  initialVendor,
  initialAmount,
}: {
  initialAgent: string;
  initialVendor: string;
  initialAmount: string;
}) {
  const [account, setAccount] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [cirbtc, setCirbtc] = useState<number | null>(null);
  const [mandates, setMandates] = useState<Mandate[]>([]);
  const [agentOpen, setAgentOpen] = useState(false);
  const [draftAgent, setDraftAgent] = useState("");
  const [draftDuty, setDraftDuty] = useState("");
  const [draftPer, setDraftPer] = useState("");
  const [draftDaily, setDraftDaily] = useState("");
  const [draftLife, setDraftLife] = useState("");
  const [draftLine, setDraftLine] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customVendors, setCustomVendors] = useState<Vendor[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [agentId, setAgentId] = useState(initialAgent);
  const [vendorId, setVendorId] = useState(initialVendor);
  const [amount, setAmount] = useState(initialAmount);
  const [note, setNote] = useState<string | null>(null);
  const [ledgerNote, setLedgerNote] = useState<string | null>(null);
  const [openLedger, setOpenLedger] = useState<string | null>(null);
  const [ledgerQuery, setLedgerQuery] = useState("");
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>("all");
  const [walletAudit, setWalletAudit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [composer, setComposer] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftAddress, setDraftAddress] = useState("");
  const [draftCurrency, setDraftCurrency] = useState<PayCurrency>("USDC");
  const [record, setRecord] = useState<"idle" | "saving" | "saved" | "local">("idle");
  const [wallets, setWallets] = useState<WalletChoice[]>([]);
  const [walletName, setWalletName] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const opened = useRef<string | null>(null);

  useEffect(() => {
    setAgentId(initialAgent);
    setVendorId(initialVendor);
    setAmount(initialAmount);
  }, [initialAgent, initialVendor, initialAmount]);

  useEffect(() => {
    if (!account) {
      opened.current = null;
      setRecord("idle");
      return;
    }
    let alive = true;
    opened.current = null;
    setRecord("saving");
    showBook(readLocal(account));
    syncDesk(account)
      .then((book) => {
        if (!alive) return;
        showBook(book);
        opened.current = account.toLowerCase();
        setRecord("saved");
      })
      .catch((error) => {
        if (!alive) return;
        opened.current = null;
        setRecord("local");
        setNote(walletError(error));
      });
    return () => {
      alive = false;
    };
  }, [account]);

  useEffect(() => watchWallets(setWallets), []);

  useEffect(() => {
    function openPicker() {
      refreshWallets();
      setPicker(true);
      document.getElementById("treasury")?.scrollIntoView({ block: "start" });
    }
    async function connected() {
      const next = await resumeArc();
      if (!next) return;
      setAccount(next);
      setWalletName(chosenWalletName());
      setPicker(false);
      setNote(`${chosenWalletName() ?? "Wallet"} is on Arc Testnet. This wallet holds the USDC. Agents on this desk spend from it.`);
    }
    if (window.location.hash === "#connect") openPicker();
    window.addEventListener("signet-connect", openPicker);
    window.addEventListener("signet-connected", connected);
    return () => {
      window.removeEventListener("signet-connect", openPicker);
      window.removeEventListener("signet-connected", connected);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    let stop = () => {};
    waitForWallets()
      .then(() => resumeArc())
      .then((next) => {
        if (!alive) return;
        if (next) {
          setAccount(next);
          setWalletName(chosenWalletName());
        }
        stop = watchAccounts((changed) => {
          if (!alive) return;
          if (isWalletPaused()) {
            setAccount(null);
            setBalance(null);
            setCirbtc(null);
            setWalletName(null);
            return;
          }
          setAccount(changed);
          setWalletName(chosenWalletName());
          if (!changed) {
            setBalance(null);
            setCirbtc(null);
          }
        });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      stop();
    };
  }, []);

  useEffect(() => {
    if (!account) return;
    let alive = true;
    const pull = () => {
      readUsdcBalance(account)
        .then((value) => {
          if (alive) setBalance(value);
        })
        .catch(() => undefined);
      readCirbtcBalance(account)
        .then((value) => {
          if (alive) setCirbtc(value);
        })
        .catch(() => undefined);
    };
    pull();
    const timer = window.setInterval(pull, 8000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [account]);

  const catalog = customVendors;
  const mandate = mandates.find((item) => item.id === agentId) ?? mandates[0] ?? null;
  const vendor = catalog.find((item) => item.id === vendorId) ?? null;
  const adding = composer || catalog.length === 0;
  const parsed = Number(amount);
  const preview = useMemo(
    () => (vendor && Number.isFinite(parsed) && parsed > 0 && vendor.currency !== "cirBTC" ? usdcCost(parsed, vendor.currency) : 0),
    [parsed, vendor],
  );
  const openHolds = ledger.filter((row) => row.verdict === "hold" && mandates.some((item) => item.agent === row.agent));
  const reserved = round2(openHolds.reduce((sum, row) => sum + row.usdc, 0));
  const available = balance === null ? null : round2(Math.max(0, balance - reserved - gasBuffer()));
  const liveDecision = mandate && vendor && Number.isFinite(parsed) && parsed > 0 ? review(mandate, vendor, parsed) : null;
  const allowedVendors = (mandate?.allow ?? []).flatMap((id) => {
    const match = catalog.find((item) => item.id === id);
    return match ? [match.name] : [];
  });
  const allowedLabel = allowedVendors.length > 1 ? `${allowedVendors.slice(0, -1).join(", ")} and ${allowedVendors.at(-1)}` : (allowedVendors[0] ?? "no payee yet");
  const vendorAllowed = vendor && mandate ? mandate.allow.includes(vendor.id) : false;
  const visibleLedger = ledger.flatMap((row) => {
    const payee = (row.vendorId ? catalog.find((item) => item.id === row.vendorId) : undefined) ?? catalog.find((item) => item.name === row.vendor);
    const from = row.fromAddress ?? account;
    const to = row.toAddress ?? payee?.address;
    const mine = account?.toLowerCase() ?? "";
    const fromMatch = Boolean(mine && from?.toLowerCase() === mine);
    const toMatch = Boolean(mine && to?.toLowerCase() === mine);
    if (ledgerFilter === "sent" && !fromMatch) return [];
    if (ledgerFilter === "received" && !toMatch) return [];
    if (ledgerFilter === "settled" && row.verdict !== "settle") return [];
    if (ledgerFilter === "hold" && row.verdict !== "hold") return [];
    if (ledgerFilter === "denied" && row.verdict !== "deny") return [];
    const query = ledgerQuery.trim().toLowerCase();
    if (!query) return [{ row, from, to }];
    const reason = (row.reason ?? ledgerReason(row.rule)).toLowerCase();
    const haystack = [row.agent, row.vendor, row.amountLabel, row.time, row.rule, row.hash, reason, from, to, paymentType(row)].join(" ").toLowerCase();
    return haystack.includes(query) ? [{ row, from, to }] : [];
  });

  function showBook(book: Book) {
    const nextMandates = applyBook(book);
    setLedger(book.ledger);
    setCustomVendors(book.vendors);
    setMandates(nextMandates);
    const active = nextMandates.find((item) => item.id === agentId) ?? nextMandates[0];
    if (active) setAgentId(active.id);
    const first = active ? (book.vendors.find((item) => active.allow.includes(item.id)) ?? null) : null;
    if (first) setVendorId(first.id);
  }

  function remember(nextMandates: Mandate[], nextLedger: LedgerRow[], nextVendors: Vendor[] = customVendors) {
    if (!account) return;
    const book: Book = {
      day: today(),
      spent: Object.fromEntries(nextMandates.map((item) => [item.id, { today: item.spentToday, life: item.spentLife }])),
      ledger: nextLedger,
      vendors: nextVendors,
      allow: Object.fromEntries(nextMandates.map((item) => [item.id, item.allow])),
      agents: nextMandates,
    };
    window.localStorage.setItem(bookKey(account), JSON.stringify(book));
    if (opened.current !== account.toLowerCase()) return;
    const savedFor = account;
    setRecord("saving");
    saveDesk(savedFor, book)
      .then(() => {
        if (opened.current === savedFor.toLowerCase()) setRecord("saved");
      })
      .catch((error) => {
        if (opened.current !== savedFor.toLowerCase()) return;
        setRecord("local");
        setNote(walletError(error));
      });
  }

  async function keepRecord() {
    if (!account) return;
    setRecord("saving");
    setNote(null);
    try {
      const book = await syncDesk(account);
      showBook(book);
      opened.current = account.toLowerCase();
      setRecord("saved");
      setNote(`Saved for ${shortAccount(account)}. Agents, vendors, and transactions now stay with this wallet.`);
    } catch (error) {
      setRecord("local");
      setNote(walletError(error));
    }
  }

  async function refreshBalance(nextAccount = account) {
    if (!nextAccount) return;
    const [usdc, bitcoin] = await Promise.allSettled([readUsdcBalance(nextAccount), readCirbtcBalance(nextAccount)]);
    if (usdc.status === "fulfilled") setBalance(usdc.value);
    if (bitcoin.status === "fulfilled") setCirbtc(bitcoin.value);
  }

  async function connect(id: string) {
    setBusy(true);
    setNote(null);
    try {
      const next = await connectArc(id);
      const name = chosenWalletName() ?? "Wallet";
      setAccount(next);
      setWalletName(name);
      setPicker(false);
      setNote(`${name} is on Arc Testnet. This wallet holds the USDC. Agents on this desk spend from it.`);
    } catch (error) {
      setNote(walletError(error));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    await disconnectArc();
    await closeDesk();
    opened.current = null;
    setRecord("idle");
    setWalletName(null);
    setPicker(true);
    refreshWallets();
    setAccount(null);
    setBalance(null);
    setCirbtc(null);
    setMandates([]);
    setCustomVendors([]);
    setLedger([]);
    setAgentId("");
    setVendorId("");
    setNote("Wallet disconnected. Choose it again below. Signet switches that wallet back to Arc Testnet.");
    setBusy(false);
  }

  async function evaluate() {
    if (!mandate) {
      setNote("Add an agent, then add the vendor it can pay.");
      return;
    }
    if (!vendor) {
      setNote("Add a vendor and the address that receives the payment.");
      return;
    }
    const decision = review(mandate, vendor, parsed);
    if (!account && decision.verdict !== "deny") {
      setNote("Connect a wallet on Arc Testnet before sending USDC.");
      return;
    }
    if (decision.currency === "cirBTC" && decision.verdict !== "deny") {
      if (cirbtc === null) return;
      if (decision.invoice > cirbtc) {
        setNote(`${cirbtcText(decision.invoice)} is above the ${cirbtcText(cirbtc)} in the wallet.`);
        return;
      }
    } else if (decision.verdict !== "deny") {
      if (!account) return;
      let live: number;
      try {
        live = await readUsdcBalance(account);
      } catch {
        setNote("Arc Testnet did not return the USDC balance. Nothing was sent.");
        return;
      }
      setBalance(live);
      const liveAvailable = round2(Math.max(0, live - reserved - gasBuffer()));
      if (decision.usdc > liveAvailable) {
        setNote(`The wallet has ${money(live)} USDC. ${money(decision.usdc)} was not sent.`);
        return;
      }
    }

    setBusy(true);
    setNote(decision.verdict === "deny" ? decision.detail : decision.currency === "cirBTC" ? "Waiting for the wallet." : "Waiting for the wallet to approve the transfer.");
    try {
      const hash = decision.verdict === "settle" && account ? await sendToken(account, ARC_TESTNET.usdc, vendor.address, decision.usdc, ARC_TESTNET.decimals) : undefined;
      const row: LedgerRow = {
        id: `live-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        time: stamp(),
        agent: mandate.agent,
        vendor: vendor.name,
        vendorId: vendor.id,
        amountLabel: decision.currency === "cirBTC" ? cirbtcText(decision.invoice) : decision.currency === "EURC" ? `${money(decision.invoice, "EURC")} → ${money(decision.usdc)}` : money(decision.usdc),
        usdc: decision.usdc,
        asset: decision.currency === "cirBTC" ? "cirBTC" : "USDC",
        assetAmount: decision.currency === "cirBTC" ? decision.invoice : undefined,
        verdict: decision.verdict,
        rule: decision.rule,
        hash,
        fromAddress: account ?? undefined,
        toAddress: vendor.address,
        reason: decision.detail.slice(0, 180),
      };
      const nextMandates =
        decision.verdict === "settle"
          ? mandates.map((item) =>
              item.id === mandate.id
                ? { ...item, spentToday: round2(item.spentToday + decision.usdc), spentLife: round2(item.spentLife + decision.usdc) }
                : item,
            )
          : mandates;
      const nextLedger = [row, ...ledger];
      setMandates(nextMandates);
      setLedger(nextLedger);
      remember(nextMandates, nextLedger);
      if (hash) {
        setAmount("");
        await refreshBalance();
      }
      setNote(hash ? `Settled. ${money(decision.usdc)} went to ${vendor.name}. Transaction ${shortHash(hash)}.` : decision.detail);
    } catch (error) {
      setNote(walletError(error));
    } finally {
      setBusy(false);
    }
  }

  function addAgent() {
    if (!account) {
      setNote("Connect the treasury wallet, then add the agent.");
      return;
    }
    const name = draftAgent.trim();
    const per = Number(draftPer);
    const daily = Number(draftDaily);
    const life = Number(draftLife);
    const line = Number(draftLine);
    if (!name) {
      setNote("Enter the agent name.");
      return;
    }
    if (!(per > 0) || !(daily > 0) || !(life > 0) || !(line >= 0)) {
      setNote("Enter the per-payment cap, daily budget, lifetime cap, and countersign line.");
      return;
    }
    const limits = {
      agent: name,
      duty: draftDuty.trim() || "Pays the vendors you allow",
      perPayment: round2(per),
      daily: round2(daily),
      lifetime: round2(life),
      countersignAbove: round2(line),
    };
    const existing = mandates.find((item) => item.id === editingId);
    const nextMandates = existing
      ? mandates.map((item) => (item.id === existing.id ? { ...item, ...limits } : item))
      : [
          ...mandates,
          {
            id: `agent-${Date.now().toString(16)}`,
            ...limits,
            spentToday: 0,
            spentLife: 0,
            allow: [],
            status: "live" as const,
          },
        ];
    const saved = existing ? nextMandates.find((item) => item.id === existing.id) : nextMandates.at(-1);
    setMandates(nextMandates);
    if (saved) setAgentId(saved.id);
    setAgentOpen(false);
    setEditingId(null);
    setDraftAgent("");
    setDraftDuty("");
    setDraftPer("");
    setDraftDaily("");
    setDraftLife("");
    setDraftLine("");
    remember(nextMandates, ledger);
    setNote(`${name} is live with the limits you entered.`);
  }

  function editAgent(item: Mandate) {
    setEditingId(item.id);
    setAgentOpen(true);
    setDraftAgent(item.agent);
    setDraftDuty(item.duty);
    setDraftPer(String(item.perPayment));
    setDraftDaily(String(item.daily));
    setDraftLife(String(item.lifetime));
    setDraftLine(String(item.countersignAbove));
  }

  function addVendor() {
    if (!mandate) {
      setNote("Add an agent, then add the vendor it can pay.");
      return;
    }
    if (!account) {
      setNote("Connect the treasury wallet, then add the vendor.");
      return;
    }
    const name = draftName.trim();
    const address = draftAddress.trim();
    if (!name) {
      setNote("Enter the vendor name.");
      return;
    }
    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      setNote("Enter the vendor payout address.");
      return;
    }
    if (address.toLowerCase() === BLOCKED_PAYOUT) {
      setNote("That payout address cannot be added.");
      return;
    }
    const known = catalog.find((item) => item.address.toLowerCase() === address.toLowerCase());
    const id = known?.id ?? `payee-${address.slice(2, 10).toLowerCase()}`;
    const nextVendors = known ? customVendors : [...customVendors, { id, name, detail: "Payout on Arc", currency: draftCurrency, address }];
    const nextMandates = mandates.map((item) => (item.id === mandate.id && !item.allow.includes(id) ? { ...item, allow: [...item.allow, id] } : item));
    setCustomVendors(nextVendors);
    setMandates(nextMandates);
    setVendorId(id);
    setComposer(false);
    setDraftName("");
    setDraftAddress("");
    remember(nextMandates, ledger, nextVendors);
    setNote(`${known?.name ?? name} can be paid by ${mandate.agent}.`);
  }

  async function release(row: LedgerRow) {
    const payee = (row.vendorId ? catalog.find((item) => item.id === row.vendorId) : undefined) ?? catalog.find((item) => item.name === row.vendor);
    if (!account) {
      setLedgerNote("Connect the treasury wallet, then release.");
      return;
    }
    if (!payee) {
      setLedgerNote(`${row.vendor} has no payout address.`);
      return;
    }
    const bitcoin = row.asset === "cirBTC";
    const sending = bitcoin ? (row.assetAmount ?? 0) : row.usdc;
    if (bitcoin) {
      if (cirbtc !== null && sending > cirbtc) {
        setLedgerNote("The wallet does not have enough cirBTC for this release.");
        return;
      }
      if (balance !== null && balance < gasBuffer()) {
        setLedgerNote("The wallet needs USDC for Arc gas before this cirBTC transfer.");
        return;
      }
    } else if (balance !== null && sending + gasBuffer() > balance) {
      setLedgerNote("The wallet does not have enough USDC for this release and gas.");
      return;
    }
    setBusy(true);
    setLedgerNote(bitcoin ? "Waiting for the wallet to sign the cirBTC transfer." : "Waiting for the wallet to sign the USDC transfer.");
    try {
      const hash = await sendToken(
        account,
        bitcoin ? ARC_TESTNET.cirbtc : ARC_TESTNET.usdc,
        payee.address,
        sending,
        bitcoin ? ARC_TESTNET.cirbtcDecimals : ARC_TESTNET.decimals,
      );
      const match = mandates.find((item) => item.agent === row.agent);
      const nextMandates =
        match && !bitcoin
          ? mandates.map((item) =>
              item.id === match.id ? { ...item, spentToday: round2(item.spentToday + row.usdc), spentLife: round2(item.spentLife + row.usdc) } : item,
            )
          : mandates;
      const nextLedger = ledger.map((item) =>
        item.id === row.id
          ? { ...item, verdict: "settle" as const, rule: "Released by treasury", hash, toAddress: payee.address, fromAddress: account, reason: "Released by the treasury signer." }
          : item,
      );
      setMandates(nextMandates);
      setLedger(nextLedger);
      remember(nextMandates, nextLedger);
      await refreshBalance();
      const released = bitcoin ? cirbtcText(sending) : money(sending);
      setLedgerNote(`${released} released to ${row.vendor}. Transaction ${shortHash(hash)}.`);
    } catch (error) {
      setLedgerNote(walletError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="grid gap-4">
        <div id="treasury" className="scroll-mt-20">
        <MaterialCard highlight>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Treasury wallet</p>
          {account ? (
            <p className="mt-3 font-display text-3xl uppercase leading-none text-white sm:text-4xl">{shortAccount(account)}</p>
          ) : (
            <p className="mt-3 font-display text-3xl uppercase leading-none text-white sm:text-4xl">Not connected</p>
          )}
          <p className="mt-2 text-sm text-zinc-400">
            {walletName ? `${walletName} · ` : ""}Arc Testnet · chain {ARC_TESTNET.chainId}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {account ? (
              <>
                <button type="button" onClick={() => setWalletAudit((open) => !open)} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white">
                  View audit
                </button>
                <button type="button" onClick={disconnect} disabled={busy} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                  Disconnect wallet
                </button>
                <button type="button" onClick={() => refreshBalance()} disabled={busy} className="rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black disabled:opacity-60">
                  Refresh balances
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  refreshWallets();
                  setPicker((open) => !open);
                }}
                disabled={busy}
                className="rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black disabled:opacity-60"
              >
                {picker ? "Close" : "Connect wallet"}
              </button>
            )}
          </div>
          {walletAudit && account ? (
            <div className="mt-3 grid gap-1 text-sm">
              <AuditLine label="Wallet" value={account} />
              <AuditLine label="USDC" value={balance === null ? "—" : money(balance)} />
              <AuditLine label="cirBTC" value={cirbtc === null ? "—" : cirbtcText(cirbtc)} />
              <AuditLine label="Chain" value={`Arc Testnet ${ARC_TESTNET.chainId}`} />
            </div>
          ) : null}
          {!account && picker ? (
            <div className="mt-3 grid gap-2">
              <p className="text-sm leading-6 text-zinc-400">Choose MetaMask, Coinbase Wallet, or another wallet in this browser. Signet adds Arc Testnet to the one you pick.</p>
              {wallets.length === 0 ? (
                <p className="text-sm leading-6 text-zinc-300">No wallet found. Install MetaMask, Coinbase Wallet, or another EVM wallet, then open this list again.</p>
              ) : (
                wallets.map((wallet) => {
                  const icon = wallet.icon.startsWith("data:image/") || wallet.icon.startsWith("https://") ? wallet.icon : "";
                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      onClick={() => connect(wallet.id)}
                      disabled={busy}
                      className="flex items-center gap-3 rounded-xl border border-white/15 px-4 py-3 text-left text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {icon ? <img src={icon} alt="" className="h-6 w-6 rounded-md" /> : null}
                      {wallet.name}
                    </button>
                  );
                })
              )}
            </div>
          ) : null}
          <p className="mt-5 font-display text-4xl uppercase leading-none text-white sm:text-5xl">{balance === null ? "—" : money(balance)}</p>
          <p className="mt-2 text-lg font-semibold text-white">{cirbtc === null ? "— cirBTC" : cirbtcText(cirbtc)}</p>
          <dl className="mt-5 grid gap-4 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Where the funds are</dt>
              <dd className="mt-1 leading-6 text-zinc-300">
                {account
                  ? `This wallet holds the USDC and cirBTC. USDC contract ${shortAccount(ARC_TESTNET.usdc)}. cirBTC contract ${shortAccount(ARC_TESTNET.cirbtc)}. The desk reads those balances from Arc Testnet. The wallet signs every transfer.`
                  : "Connect the wallet that holds the USDC. That address is the treasury. The desk reads its balance from Arc Testnet and the wallet signs every transfer."}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Record for this wallet</dt>
              <dd className="mt-1 leading-6 text-zinc-300">
                {record === "saved" && account
                  ? `Saved. ${mandates.length} agents, ${customVendors.length} vendors, and ${ledger.length} transactions belong to ${shortAccount(account)}.`
                  : record === "saving"
                    ? "Opening the record for this wallet. Sign the request so the agents and transactions stay with this address."
                    : record === "local" && account
                      ? `Still in this browser. Sign to store the agents and transactions for ${shortAccount(account)}.`
                      : "Connect the wallet. Its agents, vendors, and transactions are stored for that address."}
              </dd>
              {record === "local" && account ? (
                <button type="button" onClick={keepRecord} disabled={busy} className="mt-3 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                  Save record for this wallet
                </button>
              ) : null}
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Agent on this wallet</dt>
              <dd className="mt-1 leading-6 text-zinc-300">
                {account && mandate
                  ? `${mandate.agent} spends from ${shortAccount(account)}. Up to ${money(mandate.perPayment)} per payment, ${money(mandate.daily)} today, ${money(mandate.lifetime)} lifetime. Countersign above ${money(mandate.countersignAbove)}. The agent has no key.`
                  : account
                    ? `No agent is saved on ${shortAccount(account)} yet. Name one below. It spends only from this wallet.`
                    : "Agents are saved on the wallet you connect. Connect to load them with that address."}
              </dd>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-zinc-500">Waiting on release</dt>
                <dd className="mt-1 font-semibold text-white">{money(reserved)}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Available to spend</dt>
                <dd className="mt-1 font-semibold text-white">{available === null ? "—" : money(available)}</dd>
              </div>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-5 text-zinc-500">
            Balances refresh from chain {ARC_TESTNET.chainId} while the wallet stays on this desk. A euro invoice quotes at {EURC_PER_USDC} EURC per USDC, then this wallet sends USDC.
          </p>
        </MaterialCard>
        </div>

        <div className="grid gap-3">
          {mandates.map((item) => {
            const selected = item.id === mandate?.id;
            const dailyLeft = round2(item.daily - item.spentToday);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setAgentId(item.id)}
                className={`rounded-[22px] border p-4 text-left ${selected ? "border-[#c6f000]/60 bg-[#141816]" : "border-white/10 bg-[#141816]/80"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-display text-2xl uppercase leading-none text-white">{item.agent}</p>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#c6f000]">Live</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{item.duty}</p>
                <p className="mt-3 text-sm text-zinc-300">
                  {account ? `Spends USDC from ${shortAccount(account)}` : "Waiting for a treasury wallet"} · {money(dailyLeft)} left today
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <div className="h-full bg-[#c6f000]" style={{ width: `${Math.min(100, (item.spentToday / item.daily) * 100)}%` }} />
                </div>
              </button>
            );
          })}
          {mandates.length === 0 || agentOpen ? (
            <div className="grid gap-3 rounded-[22px] border border-white/10 bg-[#141816] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Agent</p>
              <label className="grid gap-1.5 text-sm text-zinc-400">
                Name
                <input value={draftAgent} onChange={(event) => setDraftAgent(event.target.value)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
              </label>
              <label className="grid gap-1.5 text-sm text-zinc-400">
                What it pays for
                <input value={draftDuty} onChange={(event) => setDraftDuty(event.target.value)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
              </label>
              <label className="grid gap-1.5 text-sm text-zinc-400">
                Per payment, USDC
                <input inputMode="decimal" value={draftPer} onChange={(event) => setDraftPer(event.target.value)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
              </label>
              <label className="grid gap-1.5 text-sm text-zinc-400">
                Daily budget, USDC
                <input inputMode="decimal" value={draftDaily} onChange={(event) => setDraftDaily(event.target.value)} placeholder={balance === null ? undefined : String(balance)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
              </label>
              <label className="grid gap-1.5 text-sm text-zinc-400">
                Lifetime cap, USDC
                <input inputMode="decimal" value={draftLife} onChange={(event) => setDraftLife(event.target.value)} placeholder={balance === null ? undefined : String(balance)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
              </label>
              <label className="grid gap-1.5 text-sm text-zinc-400">
                Countersign above, USDC
                <input inputMode="decimal" value={draftLine} onChange={(event) => setDraftLine(event.target.value)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
              </label>
              <button type="button" onClick={addAgent} className="rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black">
                {editingId ? "Update limits" : "Save agent"}
              </button>
            </div>
          ) : (
            <div className="flex gap-4">
              <button type="button" onClick={() => setAgentOpen(true)} className="w-fit text-sm font-semibold text-[#c6f000]">
                Add agent
              </button>
              {mandate ? (
                <button type="button" onClick={() => editAgent(mandate)} className="w-fit text-sm font-semibold text-[#c6f000]">
                  Edit {mandate.agent} limits
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <div className="grid content-start gap-4">
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Payment</p>
          <div className="mt-4 grid gap-3">
            {catalog.length > 0 ? (
              <label className="grid gap-1.5 text-sm text-zinc-400">
                Vendor
                <select
                  value={vendor?.id ?? ""}
                  onChange={(event) => setVendorId(event.target.value)}
                  className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white"
                >
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.currency} · {shortAccount(item.address)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm leading-6 text-zinc-400">No vendors yet. Add the payee and the Arc address that receives the funds.</p>
            )}
            {catalog.length > 0 ? (
              <button type="button" onClick={() => setComposer((open) => !open)} className="w-fit text-sm font-semibold text-[#c6f000]">
                {composer ? "Close" : "Add vendor"}
              </button>
            ) : null}
            {adding ? (
              <div className="grid gap-3">
                <label className="grid gap-1.5 text-sm text-zinc-400">
                  Vendor name
                  <input value={draftName} onChange={(event) => setDraftName(event.target.value)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
                </label>
                <label className="grid gap-1.5 text-sm text-zinc-400">
                  Payout address
                  <input value={draftAddress} onChange={(event) => setDraftAddress(event.target.value)} spellCheck={false} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white" />
                </label>
                <label className="grid gap-1.5 text-sm text-zinc-400">
                  Currency
                  <select value={draftCurrency} onChange={(event) => setDraftCurrency(event.target.value as PayCurrency)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white">
                    <option value="USDC">USDC</option>
                    <option value="EURC">EURC</option>
                    <option value="cirBTC">cirBTC</option>
                  </select>
                </label>
                <button type="button" onClick={addVendor} disabled={!mandate} className="rounded-xl border border-[#c6f000]/50 px-4 py-3 text-sm font-semibold text-[#c6f000] disabled:opacity-60">
                  Allow {mandate ? mandate.agent : "the agent"} to pay this vendor
                </button>
              </div>
            ) : null}
            <label className="grid gap-1.5 text-sm text-zinc-400">
              {vendor?.currency === "EURC" ? "Invoice amount in EURC" : vendor?.currency === "cirBTC" ? "Amount in cirBTC" : "Amount in USDC"}
              <input
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-white"
              />
            </label>
          </div>
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            {vendor && mandate
              ? `${mandate.agent} may pay ${allowedLabel}. ${
                  vendorAllowed
                    ? vendor.currency === "cirBTC"
                      ? `${vendor.detail}. Release sends ${cirbtcText(Number.isFinite(parsed) ? parsed : 0)} to ${vendor.name} at ${shortAccount(vendor.address)}.`
                      : `${vendor.detail}. The wallet sends ${money(preview)} to ${vendor.name} at ${shortAccount(vendor.address)}${vendor.currency === "EURC" ? ` for ${money(Number.isFinite(parsed) ? parsed : 0, "EURC")}` : ""}.`
                    : `${vendor.name} is outside that allowlist, so this payment is denied and the wallet sends nothing.`
                }`
              : "Add the payee's name and the Arc address that receives the funds."}
          </p>
          <button type="button" onClick={evaluate} disabled={busy || !vendor || !mandate} aria-busy={busy} className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black disabled:opacity-60 ${busy ? "!opacity-100" : ""}`}>
            {busy ? (
              <>
                <WaitMark />
                Waiting for the wallet
              </>
            ) : !liveDecision ? (
              vendor && mandate ? "Enter an amount" : "Add a vendor"
            ) : liveDecision.verdict === "settle" ? (
              "Send on Arc Testnet"
            ) : liveDecision.verdict === "hold" ? (
              "Hold for release"
            ) : (
              "Record the denial"
            )}
          </button>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Send moves USDC when the wallet signs. Hold waits until Release. Denied sends nothing.</p>
          {note ? <p className="mt-4 text-sm leading-6 text-white">{note}</p> : null}
        </MaterialCard>

        <MaterialCard>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Preview</p>
            {busy ? (
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
                <WaitMark />
                Waiting
              </span>
            ) : liveDecision && liveDecision.verdict !== "settle" ? (
              <VerdictPill verdict={liveDecision.verdict} />
            ) : null}
          </div>
          <ol className="mt-4 grid gap-2">
            {liveDecision?.checks.map((check) => (
              <li key={check.label} className="grid grid-cols-[7.5rem_1fr] gap-3 text-sm sm:grid-cols-[8.5rem_1fr]">
                <span className="text-zinc-500">{check.label}</span>
                <span className={tone(check.state)}>{check.detail}</span>
              </li>
            ))}
          </ol>
        </MaterialCard>
      </div>

      <MaterialCard className="lg:col-span-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Ledger</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={ledgerQuery}
            onChange={(event) => setLedgerQuery(event.target.value)}
            placeholder="Search"
            className="min-w-36 flex-1 rounded-lg border border-white/10 bg-black/30 px-3 py-1.5 text-sm text-white"
          />
          {LEDGER_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLedgerFilter(item.id)}
              className={`rounded-lg px-2 py-1 text-xs font-medium ${ledgerFilter === item.id ? "bg-[#c6f000] text-black" : "text-zinc-400"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {ledgerNote ? <p className="mt-3 text-sm leading-6 text-white">{ledgerNote}</p> : null}
        {ledger.length === 0 ? <p className="mt-3 text-sm text-zinc-400">No transfers yet. Connect a wallet and run a payment.</p> : null}
        {ledger.length > 0 && visibleLedger.length === 0 ? <p className="mt-3 text-sm text-zinc-400">Nothing matches.</p> : null}
        <ul className="mt-2 divide-y divide-white/10">
          {visibleLedger.map(({ row, from, to }) => (
            <li key={row.id}>
              <LedgerLine
                row={row}
                from={from}
                to={to}
                busy={busy}
                open={openLedger === row.id}
                onOpen={() => setOpenLedger((current) => (current === row.id ? null : row.id))}
                onRelease={() => release(row)}
              />
            </li>
          ))}
        </ul>
      </MaterialCard>
    </div>
  );
}

function applyBook(book: Book): Mandate[] {
  const savedIds = new Set(book.vendors.map((vendor) => vendor.id));
  return book.agents.map((item) => {
    const spent = book.spent[item.id];
    const allow = (item.allow.length ? item.allow : (book.allow[item.id] ?? [])).filter((id) => savedIds.has(id));
    return {
      ...item,
      spentToday: spent?.today ?? item.spentToday,
      spentLife: spent?.life ?? item.spentLife,
      allow,
    };
  });
}

function stamp(): string {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function shortAccount(value: string): string {
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

function shortHash(value: string): string {
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function LedgerLine({
  row,
  from,
  to,
  busy,
  open,
  onOpen,
  onRelease,
}: {
  row: LedgerRow;
  from?: string | null;
  to?: string;
  busy: boolean;
  open: boolean;
  onOpen: () => void;
  onRelease: () => void;
}) {
  const reason = row.reason ?? ledgerReason(row.rule);
  const kind = paymentType(row).startsWith("EURC") ? "EURC → USDC" : paymentType(row);
  const status = row.verdict === "settle" ? "Settled" : row.verdict === "hold" ? "Hold" : "Denied";
  const route = `${from ? shortAccount(from) : row.agent} → ${to ? shortAccount(to) : row.vendor}`;
  return (
    <div className="py-1.5">
      <div className="flex items-baseline gap-3 text-xs leading-4">
        <span className="w-10 shrink-0 text-zinc-500">{row.time}</span>
        <span className="shrink-0 font-medium text-white">{row.amountLabel}</span>
        <span className="min-w-0 flex-1 truncate text-zinc-400">{`${route} · ${kind} · ${reason}`}</span>
        <span className={`shrink-0 font-medium ${row.verdict === "settle" ? "text-[#c6f000]" : row.verdict === "hold" ? "text-orange-200" : "text-[#ff8a80]"}`}>{status}</span>
        <button type="button" onClick={onOpen} className="shrink-0 font-medium text-white">
          View audit
        </button>
        {row.verdict === "hold" ? (
          <button type="button" onClick={onRelease} disabled={busy} className="shrink-0 font-medium text-[#c6f000] disabled:opacity-60">
            Release
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="mt-1 grid gap-1 pl-[3.25rem] text-xs leading-5">
          <AuditLine label="Time" value={row.time} />
          <AuditLine label="Amount" value={row.amountLabel} />
          <AuditLine label="From" value={row.agent} />
          {from ? <AuditLine label="From address" value={from} /> : null}
          <AuditLine label="Paid" value={row.vendor} />
          {to ? <AuditLine label="Paid address" value={to} /> : null}
          <AuditLine label="Type" value={kind} />
          <AuditLine label="Reason" value={reason} />
          <AuditLine label="Status" value={status} />
          {row.hash ? <AuditLine label="Hash" value={row.hash} /> : null}
        </div>
      ) : null}
    </div>
  );
}

function AuditLine({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="text-zinc-500">{label} </span>
      <span
        className="cursor-text select-all break-all text-zinc-200"
        onClick={(event) => {
          const selection = window.getSelection();
          if (!selection) return;
          const range = document.createRange();
          range.selectNodeContents(event.currentTarget);
          selection.removeAllRanges();
          selection.addRange(range);
        }}
      >
        {value}
      </span>
    </p>
  );
}

function WaitMark() {
  return <span className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current/25 border-t-current" aria-hidden="true" />;
}

function VerdictPill({ verdict }: { verdict: Verdict }) {
  const label = verdict === "settle" ? "Settled" : verdict === "hold" ? "Hold" : "Denied";
  return <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill(verdict)}`}>{label}</span>;
}

function tone(state: string) {
  if (state === "pass") return "text-[#c6f000]";
  if (state === "hold") return "text-orange-200";
  if (state === "fail") return "text-[#ff8a80]";
  return "text-zinc-600";
}

function pill(verdict: Verdict) {
  if (verdict === "settle") return "bg-[#c6f000]/15 text-[#c6f000]";
  if (verdict === "hold") return "bg-orange-200/15 text-orange-200";
  return "bg-[#ff8a80]/15 text-[#ff8a80]";
}
