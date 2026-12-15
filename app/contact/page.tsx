import type { Metadata } from "next";
import Link from "next/link";
import PolicyPageShell, {
  type PolicyTocItem,
} from "@/components/layout/PolicyPageShell";
import { BRAND_CONFIG } from "@/config/brand";

const TOC: readonly PolicyTocItem[] = [
  { id: "support", label: "General support and deletion requests" },
  { id: "copyright-contact", label: "Copyright takedowns" },
  { id: "grievance-officer", label: "Grievance officer (India)" },
  { id: "entity-details", label: "Legal entity details" },
];

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Contact & Grievance Officer · ${BRAND_CONFIG.name}`,
    description: `Support, copyright notices, account deletion requests, and Grievance Officer contact details for ${BRAND_CONFIG.name}.`,
  };
}

export default function ContactPage() {
  return (
    <PolicyPageShell
      title="Contact and Grievance Officer"
      summary={`Need help with your account, want to request account deletion, or need to reach ${BRAND_CONFIG.name} regarding a safety or copyright issue? Use the channels below.`}
      toc={TOC}
    >
      <section id="support" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          1. General support and account deletion
        </h2>
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-5 space-y-2">
          <p>
            <strong className="font-semibold text-white">Support email:</strong>{" "}
            <a
              href={`mailto:${BRAND_CONFIG.supportEmail}`}
              className="text-veyro-coral underline-offset-4 hover:underline"
            >
              {BRAND_CONFIG.supportEmail}
            </a>
          </p>
          <p className="text-xs text-veyro-muted">
            Use this address for creator upload issues, account recovery
            questions, or full account and profile deletion requests.
          </p>
        </div>
      </section>

      <section id="copyright-contact" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          2. Copyright takedown and counter-notice contact
        </h2>
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-5 space-y-2">
          <p>
            <strong className="font-semibold text-white">
              Copyright agent email:
            </strong>{" "}
            <a
              href={`mailto:${BRAND_CONFIG.copyrightEmail}`}
              className="text-veyro-coral underline-offset-4 hover:underline"
            >
              {BRAND_CONFIG.copyrightEmail}
            </a>
          </p>
          <p className="text-xs text-veyro-muted">
            Please include every item listed in our{" "}
            <Link
              href="/copyright"
              className="text-veyro-coral underline-offset-4 hover:underline"
            >
              Copyright and Takedown Policy
            </Link>{" "}
            so we can verify ownership and act promptly.
          </p>
        </div>
      </section>

      <section id="grievance-officer" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          3. Grievance Officer (India)
        </h2>
        <p>
          If you have a formal complaint regarding content on{" "}
          {BRAND_CONFIG.name}, privacy concerns, or moderation decisions, you may
          contact our Grievance Officer:
        </p>
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-5 space-y-2">
          <p>
            <strong className="font-semibold text-white">Name:</strong>{" "}
            {BRAND_CONFIG.grievanceOfficerName}
          </p>
          <p>
            <strong className="font-semibold text-white">Email:</strong>{" "}
            <a
              href={`mailto:${BRAND_CONFIG.grievanceEmail}`}
              className="text-veyro-coral underline-offset-4 hover:underline"
            >
              {BRAND_CONFIG.grievanceEmail}
            </a>
          </p>
          <p>
            <strong className="font-semibold text-white">Address:</strong>{" "}
            {BRAND_CONFIG.registeredAddress}
          </p>
          <p className="pt-1 text-xs text-veyro-muted">
            Please include the watch URL or comment details, a brief summary of
            your concern, and how we can reply to you.
          </p>
        </div>
      </section>

      <section id="entity-details" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          4. Legal entity details
        </h2>
        <p>
          <strong className="font-semibold text-white">Operator:</strong>{" "}
          {BRAND_CONFIG.legalEntityName}
        </p>
        <p>
          <strong className="font-semibold text-white">
            Registered office:
          </strong>{" "}
          {BRAND_CONFIG.registeredAddress}
        </p>
      </section>
    </PolicyPageShell>
  );
}
