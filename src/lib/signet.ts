export type Verdict = "settle" | "hold" | "deny";

export type CheckState = "pass" | "fail" | "hold" | "skip";

export type Check = {
  label: string;
  state: CheckState;
  detail: string;
};

export type Mandate = {
  id: string;
  agent: string;
  duty: string;
  perPayment: number;
  daily: number;
  spentToday: number;
  lifetime: number;
  spentLife: number;
  countersignAbove: number;
  allow: string[];
  status: "live" | "paused";
};

export type PayCurrency = "USDC" | "EURC" | "cirBTC";

export type Vendor = {
  id: string;
  name: string;
  detail: string;
  currency: PayCurrency;
  address: string;
};

export type Decision = {
  verdict: Verdict;
  rule: string;
  detail: string;
  usdc: number;
  invoice: number;
  currency: PayCurrency;
  checks: Check[];
};

export type LedgerRow = {
  id: string;
  time: string;
  agent: string;
  vendor: string;
  amountLabel: string;
  usdc: number;
  verdict: Verdict;
  rule: string;
  hash?: string;
  vendorId?: string;
  asset?: "USDC" | "cirBTC";
  assetAmount?: number;
  fromAddress?: string;
  toAddress?: string;
  reason?: string;
};

export function ledgerReason(rule: string): string {
  if (rule === "Released by treasury") return "Released by the treasury signer.";
  if (rule === "Settled" || rule === "Settle") return "Under the countersign line.";
  if (rule === "Amount") return "No amount was entered.";
  if (rule === "Allowlist") return "The vendor is outside the allowlist.";
  if (rule === "Countersign") return "Above the countersign line.";
  if (rule === "Per payment") return "Above the per-payment cap.";
  if (rule === "Daily") return "Above today's budget.";
  if (rule === "Lifetime") return "Above the lifetime cap.";
  if (rule === "Mandate") return "The agent is paused.";
  if (rule === "cirBTC") return "cirBTC waits for a signature.";
  return rule;
}

export function paymentType(row: Pick<LedgerRow, "asset" | "amountLabel">): string {
  if (row.asset === "cirBTC" || row.amountLabel.includes("cirBTC")) return "cirBTC";
  if (row.amountLabel.includes("EURC")) return "EURC invoice, paid in USDC";
  return "USDC";
}

/** Test quote used before the USDC debit. Arc Testnet is where the debit settles. */
export const EURC_PER_USDC = 0.924;

const CHECK_LABELS = ["Amount", "Mandate", "Allowlist", "Per payment", "Daily", "Lifetime", "Countersign"] as const;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function usdcCost(amount: number, currency: "USDC" | "EURC"): number {
  if (currency === "USDC") return round2(amount);
  return round2(amount / EURC_PER_USDC);
}

export function money(value: number, currency: "USDC" | "EURC" = "USDC"): string {
  const formatted = value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${formatted} ${currency}`;
}

export function cirbtcText(value: number): string {
  const formatted = value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 8 });
  return `${formatted} cirBTC`;
}

export function initialDeskQuery(agent?: string, vendor?: string, amount?: string) {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) && numeric > 0 ? String(numeric) : "";
  return { agent: agent ?? "", vendor: vendor ?? "", amount: safeAmount };
}

function reviewCirbtc(mandate: Mandate, vendor: Vendor, amount: number): Decision {
  if (!(amount > 0)) {
    return {
      verdict: "deny",
      rule: "Amount",
      detail: "Enter an amount greater than zero.",
      usdc: 0,
      invoice: 0,
      currency: "cirBTC",
      checks: [
        { label: "Amount", state: "fail", detail: "Enter an amount greater than zero." },
        { label: "Mandate", state: "skip", detail: "Not reached" },
        { label: "Allowlist", state: "skip", detail: "Not reached" },
        { label: "Asset", state: "skip", detail: "Not reached" },
      ],
    };
  }
  if (mandate.status !== "live") {
    return {
      verdict: "deny",
      rule: "Mandate",
      detail: `${mandate.agent} is paused. cirBTC stays in the wallet.`,
      usdc: 0,
      invoice: amount,
      currency: "cirBTC",
      checks: [
        { label: "Amount", state: "pass", detail: cirbtcText(amount) },
        { label: "Mandate", state: "fail", detail: `${mandate.agent} is paused.` },
        { label: "Allowlist", state: "skip", detail: "Not reached" },
        { label: "Asset", state: "skip", detail: "Not reached" },
      ],
    };
  }
  if (!mandate.allow.includes(vendor.id)) {
    return {
      verdict: "deny",
      rule: "Allowlist",
      detail: `${vendor.name} is outside ${mandate.agent}'s allowlist. The debit never starts.`,
      usdc: 0,
      invoice: amount,
      currency: "cirBTC",
      checks: [
        { label: "Amount", state: "pass", detail: cirbtcText(amount) },
        { label: "Mandate", state: "pass", detail: `${mandate.agent} is live.` },
        { label: "Allowlist", state: "fail", detail: `${vendor.name} is not on this signet.` },
        { label: "Asset", state: "skip", detail: "Not reached" },
      ],
    };
  }
  return {
    verdict: "hold",
    rule: "cirBTC",
    detail: `${cirbtcText(amount)} waits for release. USDC caps do not price Bitcoin.`,
    usdc: 0,
    invoice: amount,
    currency: "cirBTC",
    checks: [
      { label: "Amount", state: "pass", detail: cirbtcText(amount) },
      { label: "Mandate", state: "pass", detail: `${mandate.agent} is live.` },
      { label: "Allowlist", state: "pass", detail: `${vendor.name} is on the signet.` },
      { label: "Asset", state: "hold", detail: "cirBTC moves when the treasury releases it." },
    ],
  };
}

export function review(mandate: Mandate, vendor: Vendor, rawAmount: number): Decision {
  const amount = Number.isFinite(rawAmount) ? rawAmount : 0;
  if (vendor.currency === "cirBTC") return reviewCirbtc(mandate, vendor, amount);
  const currency = vendor.currency;
  const usdc = amount > 0 ? usdcCost(amount, currency) : 0;
  const invoice = amount > 0 ? round2(amount) : 0;
  const checks: Check[] = [];

  const finish = (verdict: Verdict, rule: string, detail: string, label: string, state: CheckState, checkDetail: string, rest: string[]): Decision => {
    checks.push({ label, state, detail: checkDetail });
    for (const name of rest) checks.push({ label: name, state: "skip", detail: "Not reached" });
    return { verdict, rule, detail, usdc, invoice, currency, checks };
  };

  if (!(amount > 0)) {
    return finish("deny", "Amount", "Enter an amount greater than zero.", "Amount", "fail", "Enter an amount greater than zero.", CHECK_LABELS.slice(1));
  }
  checks.push({ label: "Amount", state: "pass", detail: currency === "EURC" ? `${money(invoice, "EURC")} quotes to ${money(usdc)} at ${EURC_PER_USDC} EURC per USDC.` : money(usdc) });

  if (mandate.status !== "live") {
    return finish("deny", "Mandate", `${mandate.agent} is paused. USDC stays in the treasury.`, "Mandate", "fail", `${mandate.agent} is paused.`, CHECK_LABELS.slice(2));
  }
  checks.push({ label: "Mandate", state: "pass", detail: `${mandate.agent} is live.` });

  if (!mandate.allow.includes(vendor.id)) {
    return finish(
      "deny",
      "Allowlist",
      `${vendor.name} is outside ${mandate.agent}'s allowlist. The debit never starts.`,
      "Allowlist",
      "fail",
      `${vendor.name} is not on this signet.`,
      CHECK_LABELS.slice(3),
    );
  }
  checks.push({ label: "Allowlist", state: "pass", detail: `${vendor.name} is on the signet.` });

  if (usdc > mandate.perPayment) {
    return finish(
      "deny",
      "Per payment",
      `${money(usdc)} is above the ${money(mandate.perPayment)} per-payment cap.`,
      "Per payment",
      "fail",
      `Cap is ${money(mandate.perPayment)}.`,
      CHECK_LABELS.slice(4),
    );
  }
  checks.push({ label: "Per payment", state: "pass", detail: `Inside the ${money(mandate.perPayment)} cap.` });

  const dailyLeft = round2(mandate.daily - mandate.spentToday);
  if (usdc > dailyLeft) {
    return finish(
      "deny",
      "Daily",
      dailyLeft <= 0 ? `Today's ${money(mandate.daily)} is used. ${money(usdc)} was not sent.` : `${money(usdc)} is above the ${money(dailyLeft)} left on today's budget.`,
      "Daily",
      "fail",
      dailyLeft <= 0 ? `Today's ${money(mandate.daily)} is used.` : `${money(dailyLeft)} remaining today.`,
      CHECK_LABELS.slice(5),
    );
  }
  checks.push({ label: "Daily", state: "pass", detail: `${money(dailyLeft)} remaining today.` });

  const lifeLeft = round2(mandate.lifetime - mandate.spentLife);
  if (usdc > lifeLeft) {
    return finish(
      "deny",
      "Lifetime",
      `${money(usdc)} is above the ${money(lifeLeft)} left on this signet.`,
      "Lifetime",
      "fail",
      `${money(lifeLeft)} remaining on the signet.`,
      CHECK_LABELS.slice(6),
    );
  }
  checks.push({ label: "Lifetime", state: "pass", detail: `${money(lifeLeft)} remaining on the signet.` });

  if (usdc > mandate.countersignAbove) {
    return finish(
      "hold",
      "Countersign",
      `${money(usdc)} is inside the mandate and above the ${money(mandate.countersignAbove)} line. A treasury signer releases it.`,
      "Countersign",
      "hold",
      `Above ${money(mandate.countersignAbove)}. Held for a person.`,
      [],
    );
  }

  checks.push({
    label: "Countersign",
    state: "pass",
    detail: `Under the ${money(mandate.countersignAbove)} line. Ready to be settled.`,
  });

  return {
    verdict: "settle",
    rule: "Settled",
    detail: `${mandate.agent} can pay ${vendor.name}. ${money(usdc)} leaves the treasury.`,
    usdc,
    invoice,
    currency,
    checks,
  };
}
