export const ARC_TESTNET = {
  chainId: 5042002,
  rpc: "https://rpc.testnet.arc.io",
  explorer: "https://explorer.testnet.arc.io",
  name: "Arc Testnet",
  usdc: "0x3600000000000000000000000000000000000000",
  decimals: 6,
  cirbtc: "0xf0C4a4CE82A5746AbAAd9425360Ab04fbBA432BF",
  cirbtcDecimals: 8,
} as const;

const CHAIN_ID_HEX = `0x${ARC_TESTNET.chainId.toString(16)}`;
const GAS_BUFFER = 0.02;

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

export type WalletChoice = {
  id: string;
  name: string;
  icon: string;
  rdns: string;
};

type AnnouncedWallet = {
  info: WalletChoice;
  provider: EthereumProvider;
};

const announced = new Map<string, AnnouncedWallet>();
let injected: EthereumProvider | null = null;
let active: EthereumProvider | null = null;

const PAUSED_KEY = "signet-wallet-paused";
const CHOSEN_KEY = "signet-wallet-id";

export function txUrl(hash: string): string {
  return `${ARC_TESTNET.explorer}/tx/${hash}`;
}

export function accountUrl(account: string): string {
  return `${ARC_TESTNET.explorer}/address/${account}`;
}

export function isWalletPaused(): boolean {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(PAUSED_KEY) === "1";
}

export function gasBuffer(): number {
  return GAS_BUFFER;
}

function windowEthereum(): EthereumProvider | null {
  if (typeof window === "undefined") return null;
  const ethereum = (window as Window & { ethereum?: EthereumProvider }).ethereum;
  return ethereum ?? null;
}

function chosenId(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(CHOSEN_KEY);
}

export function chosenWalletName(): string | null {
  const id = chosenId();
  if (!id) return null;
  if (id === "injected") return "Browser wallet";
  return announced.get(id)?.info.name ?? null;
}

export function listWallets(): WalletChoice[] {
  const list = [...announced.values()].map((item) => item.info);
  const ethereum = windowEthereum();
  injected = ethereum;
  const known = [...announced.values()].some((item) => item.provider === ethereum);
  if (ethereum && !known) list.push({ id: "injected", name: "Browser wallet", icon: "", rdns: "injected" });
  return list.sort((left, right) => left.name.localeCompare(right.name));
}

const walletListeners = new Set<(wallets: WalletChoice[]) => void>();
let discoveryStarted = false;

function rememberWallet(event: Event) {
  const detail = (event as CustomEvent<{ info?: { uuid?: string; name?: string; icon?: string; rdns?: string }; provider?: EthereumProvider }>).detail;
  const info = detail?.info;
  const wallet = detail?.provider;
  if (!info?.uuid || !info.name || !wallet?.request) return;
  announced.set(info.uuid, {
    info: { id: info.uuid, name: info.name, icon: info.icon ?? "", rdns: info.rdns ?? "" },
    provider: wallet,
  });
  const list = listWallets();
  for (const listener of walletListeners) listener(list);
}

function startDiscovery() {
  if (typeof window === "undefined" || discoveryStarted) return;
  discoveryStarted = true;
  window.addEventListener("eip6963:announceProvider", rememberWallet);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

if (typeof window !== "undefined") startDiscovery();

export function watchWallets(onChange: (wallets: WalletChoice[]) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  startDiscovery();
  walletListeners.add(onChange);
  onChange(listWallets());
  return () => walletListeners.delete(onChange);
}

export function waitForWallets(): Promise<WalletChoice[]> {
  return new Promise((resolve) => {
    const stop = watchWallets(() => undefined);
    window.setTimeout(() => {
      stop();
      resolve(listWallets());
    }, 300);
  });
}

function provider(): EthereumProvider | null {
  if (active) return active;
  const id = chosenId();
  if (id && id !== "injected") {
    const found = announced.get(id);
    if (found) {
      active = found.provider;
      return active;
    }
  }
  if (id === "injected") {
    const ethereum = windowEthereum();
    if (ethereum) {
      injected = ethereum;
      active = ethereum;
      return active;
    }
  }
  return windowEthereum();
}

function useProvider(id: string): EthereumProvider | null {
  if (id === "injected") return windowEthereum();
  return announced.get(id)?.provider ?? null;
}

export async function signWalletMessage(account: string, message: string): Promise<string> {
  const ethereum = provider();
  if (!ethereum) throw new Error("Connect a wallet on Arc Testnet.");
  const signature = (await ethereum.request({ method: "personal_sign", params: [message, account] })) as string;
  if (!signature) throw new Error("The wallet did not sign.");
  return signature;
}

function word(value: string): string {
  return value.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

export function toUnits(amount: number, decimals: number = ARC_TESTNET.decimals): bigint {
  return BigInt(Math.round(amount * 10 ** decimals));
}

export function fromUnits(value: bigint, decimals: number = ARC_TESTNET.decimals): number {
  const base = 10 ** decimals;
  const whole = value / BigInt(base);
  const frac = value % BigInt(base);
  return Number(whole) + Number(frac) / base;
}

export function walletError(error: unknown): string {
  const coded = error as { code?: number; message?: string };
  if (coded.code === 4001) return "The wallet closed the request. Nothing was sent. Approve the transfer in the wallet.";
  if (coded.code === 4902) return "Add Arc Testnet in the wallet, then try again.";
  if (coded.code === -32002) return "The wallet already has a request open. Finish that prompt, then connect again.";
  if (coded.message?.toLowerCase().includes("websocket error")) return "The wallet relay closed. Connect again.";
  const message = coded.message?.replace(/^Error:\s*/, "").trim();
  if (message) return message;
  return "Arc Testnet did not accept the request.";
}

async function rpc(method: string, params: unknown[]): Promise<unknown> {
  const response = await fetch(ARC_TESTNET.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
  if (body.error) throw new Error(body.error.message || "Arc Testnet did not answer.");
  return body.result;
}

export async function resumeArc(): Promise<string | null> {
  if (isWalletPaused()) return null;
  const ethereum = provider();
  if (!ethereum) return null;
  const accounts = (await ethereum.request({ method: "eth_accounts" })) as string[];
  return accounts[0] ?? null;
}

export async function disconnectArc(): Promise<void> {
  window.sessionStorage.setItem(PAUSED_KEY, "1");
  active = null;
}

const watched = new WeakSet<EthereumProvider>();
let connecting = false;

function bindProvider(ethereum: EthereumProvider | null) {
  if (!ethereum?.on || watched.has(ethereum)) return;
  watched.add(ethereum);
  const handler = (accounts: unknown) => {
    if (active !== ethereum) return;
    const list = Array.isArray(accounts) ? accounts : [];
    const next = typeof list[0] === "string" ? list[0] : null;
    if (!next && connecting) return;
    for (const listener of accountListeners) listener(next);
  };
  ethereum.on("accountsChanged", handler);
}

const accountListeners = new Set<(account: string | null) => void>();

export function watchAccounts(onChange: (account: string | null) => void): () => void {
  accountListeners.add(onChange);
  bindProvider(provider());
  for (const item of announced.values()) bindProvider(item.provider);
  bindProvider(injected);
  return () => accountListeners.delete(onChange);
}

export function refreshWallets(): void {
  if (typeof window === "undefined") return;
  startDiscovery();
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

export async function connectArc(id: string): Promise<string> {
  window.sessionStorage.removeItem(PAUSED_KEY);
  refreshWallets();
  const ethereum = useProvider(id);
  if (!ethereum) throw new Error("Install MetaMask, Coinbase Wallet, or another EVM wallet, then choose it here.");
  active = ethereum;
  bindProvider(ethereum);
  window.sessionStorage.setItem(CHOSEN_KEY, id);
  connecting = true;
  try {
    const account = await requestAccount(ethereum);
    await ensureChain(ethereum);
    return account;
  } finally {
    window.setTimeout(() => {
      connecting = false;
    }, 2500);
  }
}

async function requestAccount(ethereum: EthereumProvider): Promise<string> {
  const existing = (await ethereum.request({ method: "eth_accounts" })) as string[];
  if (existing?.[0]) return existing[0];
  try {
    await ethereum.request({
      method: "wallet_requestPermissions",
      params: [{ eth_accounts: {} }],
    });
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code === 4001 || code === -32002) throw error;
  }
  const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as string[];
  const account = accounts?.[0];
  if (!account) throw new Error("The wallet did not return an account. Open it and approve Signet.");
  return account;
}

async function ensureChain(ethereum: EthereumProvider) {
  const current = (await ethereum.request({ method: "eth_chainId" })) as string;
  if (typeof current === "string" && current.toLowerCase() === CHAIN_ID_HEX) return;
  try {
    await ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAIN_ID_HEX }],
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 4902) throw error;
    await ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: CHAIN_ID_HEX,
          chainName: ARC_TESTNET.name,
          nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
          rpcUrls: [ARC_TESTNET.rpc],
          blockExplorerUrls: [ARC_TESTNET.explorer],
        },
      ],
    });
  }
}

export async function readTokenBalance(account: string, token: string, decimals: number): Promise<number> {
  const data = `0x70a08231${word(account)}`;
  const raw = (await rpc("eth_call", [{ to: token, data }, "latest"])) as string;
  return fromUnits(BigInt(raw || "0x0"), decimals);
}

export async function readUsdcBalance(account: string): Promise<number> {
  return readTokenBalance(account, ARC_TESTNET.usdc, ARC_TESTNET.decimals);
}

export async function readCirbtcBalance(account: string): Promise<number> {
  return readTokenBalance(account, ARC_TESTNET.cirbtc, ARC_TESTNET.cirbtcDecimals);
}

export async function sendToken(from: string, token: string, to: string, amount: number, decimals: number): Promise<string> {
  const ethereum = provider();
  if (!ethereum) throw new Error("Connect a wallet on Arc Testnet.");
  await ensureChain(ethereum);
  const data = `0xa9059cbb${word(to)}${toUnits(amount, decimals).toString(16).padStart(64, "0")}`;
  const hash = (await ethereum.request({
    method: "eth_sendTransaction",
    params: [{ from, to: token, data, value: "0x0" }],
  })) as string;
  await waitForReceipt(ethereum, hash);
  return hash;
}

export async function sendUsdc(from: string, to: string, amount: number): Promise<string> {
  return sendToken(from, ARC_TESTNET.usdc, to, amount, ARC_TESTNET.decimals);
}

async function waitForReceipt(ethereum: EthereumProvider, hash: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const receipt = (await ethereum.request({
      method: "eth_getTransactionReceipt",
      params: [hash],
    })) as { status?: string } | null;
    if (receipt?.status) {
      if (receipt.status === "0x0") throw new Error("Arc reverted the USDC transfer.");
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
}
