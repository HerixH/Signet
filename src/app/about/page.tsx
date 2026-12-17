import type { Metadata } from "next";
import { InfoPage, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "About · Signet",
  description: "Signet is a USDC spending mandate for AI agents, built to settle on Arc.",
};

export default function AboutPage() {
  return (
    <InfoPage eyebrow="Signet" title="About">
      <InfoSection title="What it is">
        <p>
          Signet is spending authority for autonomous commerce. A company treasury holds USDC. Each agent receives a signet: a mandate with a
          per-payment cap, a daily budget, a lifetime ceiling, a vendor allowlist, and a countersign line.
        </p>
        <p>
          Under the line, the agent settles. Above the line, and still inside the mandate, a treasury signer releases the payment. Outside the
          allowlist or over a cap, the debit never starts.
        </p>
      </InfoSection>
      <InfoSection title="Why Circle">
        <p>
          The product is denominated in USDC and designed to clear on Arc, where USDC is the asset and the gas. Agents buying compute, data, and
          vendor services need finality that keeps up with the purchase, and a fee token that does not introduce a second treasury.
        </p>
        <p>
          Invoices in another stablecoin, such as EURC, quote into a USDC debit and then follow the same rule stack. That FX lane is a treasury
          function, aimed at Arc settlement.
        </p>
      </InfoSection>
      <InfoSection title="What you can test">
        <p>
          Connect a wallet on Arc Testnet, chain 5042002. The desk reads USDC and cirBTC from the network. You name the agent, set the limits, and add the vendor address. Settle sends USDC. A hold waits until you sign the release. A denial sends nothing. Each transfer opens on the Arc testnet explorer.
        </p>
        <p>USDC stays in the wallet until the wallet signs. The caps and the allowlist are the signet on this desk.</p>
      </InfoSection>
    </InfoPage>
  );
}
