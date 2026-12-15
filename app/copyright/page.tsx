import type { Metadata } from "next";
import Link from "next/link";
import PolicyPageShell, {
  type PolicyTocItem,
} from "@/components/layout/PolicyPageShell";
import { BRAND_CONFIG } from "@/config/brand";

const TOC: readonly PolicyTocItem[] = [
  { id: "rights-rule", label: "Upload only what you have rights to" },
  { id: "takedown-notice", label: "How to send a copyright takedown notice" },
  { id: "our-review", label: "What happens after a valid notice" },
  { id: "counter-notice", label: "Counter-notice outline" },
  { id: "repeat-infringers", label: "Repeat infringers" },
];

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Copyright & Takedown Policy · ${BRAND_CONFIG.name}`,
    description: `Copyright rules, takedown notice instructions, and counter-notice process for ${BRAND_CONFIG.name}.`,
  };
}

export default function CopyrightPage() {
  return (
    <PolicyPageShell
      title="Copyright and Takedown Policy"
      summary={`${BRAND_CONFIG.name} respects the work of filmmakers, musicians, educators, and creators. Do not upload videos, audio tracks, or thumbnails unless you own them or hold permission to share them.`}
      toc={TOC}
    >
      <section id="rights-rule" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          1. Upload only what you have rights to
        </h2>
        <p>
          Every video and thumbnail uploaded to {BRAND_CONFIG.name} must be
          original to you, licensed for online distribution, or otherwise
          permitted under applicable copyright law. When you submit a video in
          Creator Studio, you confirm that your upload complies with this rule
          and our{" "}
          <Link
            href="/terms"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            Terms of Service
          </Link>
          .
        </p>
      </section>

      <section id="takedown-notice" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          2. How to send a copyright takedown notice
        </h2>
        <p>
          If you believe a video or thumbnail on {BRAND_CONFIG.name} infringes
          your copyright, you can flag it using the in-app{" "}
          <strong className="font-semibold text-white">Report</strong> button
          (select <code className="font-mono text-white">Copyright infringement</code>
          ) and email a written takedown notice to{" "}
          <a
            href={`mailto:${BRAND_CONFIG.copyrightEmail}`}
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            {BRAND_CONFIG.copyrightEmail}
          </a>{" "}
          containing all of the following details:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Your full legal name, organization (if acting for a company or
            creator), email address, and mailing address or phone number.
          </li>
          <li>
            A clear description of the copyrighted work you claim has been
            infringed (or a link to an authorized copy).
          </li>
          <li>
            The exact {BRAND_CONFIG.name} watch URL or video ID where the
            allegedly infringing material appears.
          </li>
          <li>
            A statement that you have a good-faith belief that the disputed use
            is not authorized by the copyright owner, its agent, or the law.
          </li>
          <li>
            A statement that the information in your notice is accurate and that
            you are the copyright owner or authorized to act on the owner&apos;s
            behalf, followed by your physical or electronic signature.
          </li>
        </ul>
      </section>

      <section id="our-review" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          3. What happens after a valid notice
        </h2>
        <p>
          Upon receiving a complete and valid takedown notice,{" "}
          {BRAND_CONFIG.name} will promptly disable public access to or remove
          the reported video or thumbnail and notify the uploader with basic
          details of the claim so they can respond if the removal was in error.
        </p>
      </section>

      <section id="counter-notice" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          4. Counter-notice outline
        </h2>
        <p>
          If your video was removed due to a mistake or misidentification, you
          may reply to{" "}
          <a
            href={`mailto:${BRAND_CONFIG.copyrightEmail}`}
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            {BRAND_CONFIG.copyrightEmail}
          </a>{" "}
          with a counter-notice containing:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Your name, channel handle, email address, and physical contact
            address.
          </li>
          <li>
            The video title and URL/ID that was removed and the date of removal.
          </li>
          <li>
            A good-faith statement explaining why the material was removed by
            mistake or misidentification (for example, proof of license or
            ownership).
          </li>
          <li>
            Your consent to the applicable legal venue ({BRAND_CONFIG.governingLawPlaceholder})
            and acceptance of service from the original complainant, plus your
            physical or electronic signature.
          </li>
        </ul>
        <p>
          Wait-period and restoration procedures will follow applicable legal
          requirements once confirmed by legal counsel.
        </p>
      </section>

      <section id="repeat-infringers" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          5. Repeat infringers
        </h2>
        <p>
          Accounts that repeatedly upload infringing material or submit false
          takedown or counter-notice claims may be suspended or permanently
          terminated from {BRAND_CONFIG.name}.
        </p>
      </section>
    </PolicyPageShell>
  );
}
