import type { Metadata } from "next";
import Link from "next/link";
import PolicyPageShell, {
  type PolicyTocItem,
} from "@/components/layout/PolicyPageShell";
import { BRAND_CONFIG } from "@/config/brand";

const TOC: readonly PolicyTocItem[] = [
  { id: "service", label: "What the service is" },
  { id: "eligibility", label: "Who can use it" },
  { id: "ownership-license", label: "Content ownership and license" },
  { id: "acceptable-use", label: "Prohibited content and conduct" },
  { id: "storage-limits", label: "Creator upload and storage limits" },
  { id: "moderation-suspension", label: "Reports and account suspension" },
  { id: "law-contact", label: "Governing law and contact" },
];

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Terms of Service · ${BRAND_CONFIG.name}`,
    description: `Plain-language terms governing accounts, creator uploads, content licenses, storage limits, and platform safety on ${BRAND_CONFIG.name}.`,
  };
}

export default function TermsPage() {
  return (
    <PolicyPageShell
      title="Terms of Service"
      summary={`These Terms explain how ${BRAND_CONFIG.name} works, what rights you keep when you upload videos, and what rules apply to everyone using the platform.`}
      toc={TOC}
    >
      <section id="service" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          1. What the service is
        </h2>
        <p>
          {BRAND_CONFIG.name} is a video-sharing platform operated by{" "}
          {BRAND_CONFIG.legalEntityName} that lets viewers discover and watch
          videos and lets creators publish MP4 videos, thumbnails, comments, and
          channel pages.
        </p>
      </section>

      <section id="eligibility" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          2. Who can use {BRAND_CONFIG.name}
        </h2>
        <p>
          You may browse public videos without an account. To upload videos,
          create a channel, subscribe, like, comment, or submit a report, you
          must sign in with an account and provide accurate profile details.
        </p>
        <p>
          Minimum age requirement: {BRAND_CONFIG.minimumAgePlaceholder}. You must
          also be legally permitted to use online video services under the laws
          that apply where you live.
        </p>
      </section>

      <section id="ownership-license" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          3. Creator content ownership and license
        </h2>
        <p>
          You keep full ownership of the videos, thumbnails, titles,
          descriptions, comments, and channel artwork you upload to{" "}
          {BRAND_CONFIG.name}. We do not claim ownership over your creative work.
        </p>
        <p>
          By uploading or posting content on {BRAND_CONFIG.name}, you grant{" "}
          {BRAND_CONFIG.legalEntityName} a non-exclusive, worldwide,
          royalty-free license to host, store, cache, copy, stream, display, and
          distribute your content solely as needed to operate, secure, and
          improve the platform—including showing thumbnails, playback streams,
          and search results in accordance with your chosen visibility settings
          (public, unlisted, or private).
        </p>
        <p>
          This license ends within a reasonable time after you delete your video
          or close your account, except for technical backups retained briefly
          for security or legal compliance. You confirm that you own or hold all
          rights, permissions, and music or footage licenses needed to publish
          everything you upload.
        </p>
      </section>

      <section id="acceptable-use" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          4. Prohibited content and conduct
        </h2>
        <p>
          You must follow our{" "}
          <Link
            href="/community-guidelines"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            Community Guidelines
          </Link>{" "}
          and{" "}
          <Link
            href="/copyright"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            Copyright Policy
          </Link>
          . In short, you may not upload or post illegal content, child sexual
          exploitation, non-consensual intimate imagery, hate speech,
          harassment, graphic violence, malware, deceptive spam, or content that
          infringes someone else&apos;s intellectual property. You also may not
          scrape, bypass access controls, automate fake engagement, or abuse
          upload and reporting tools.
        </p>
      </section>

      <section id="storage-limits" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          5. Creator upload and storage limits
        </h2>
        <p>
          To keep {BRAND_CONFIG.name} reliable for creators on everyday
          connections, each creator account includes up to{" "}
          <strong className="font-semibold text-white">2 GB</strong> of total
          video storage across active and draft uploads (including Shorts).
          Regular uploads must be{" "}
          <strong className="font-semibold text-white">MP4 (H.264)</strong>{" "}
          files up to{" "}
          <strong className="font-semibold text-white">100 MB</strong> and{" "}
          <strong className="font-semibold text-white">720p</strong> resolution;{" "}
          <strong className="font-semibold text-white">Shorts</strong> must be
          vertical or square MP4 (H.264) files up to{" "}
          <strong className="font-semibold text-white">60 seconds</strong> and{" "}
          <strong className="font-semibold text-white">50 MB</strong>; and
          custom thumbnails (JPG, PNG, or WebP) are limited to{" "}
          <strong className="font-semibold text-white">2 MB</strong>. Deleting a
          video or Short in Creator Studio frees up that space immediately.
        </p>
      </section>

      <section id="moderation-suspension" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          6. Reports, removal, and account suspension
        </h2>
        <p>
          Signed-in viewers can report videos or comments that break our rules.
          Reports are reviewed by our team rather than triggering automatic
          crowd takedowns. We may remove content, disable comments, or suspend
          or terminate accounts that violate these Terms, repeat copyright
          infringement, or create safety or legal risks for the community.
        </p>
      </section>

      <section id="law-contact" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          7. Governing law and contact
        </h2>
        <p>Governing law and venue: {BRAND_CONFIG.governingLawPlaceholder}.</p>
        <p>
          Questions about these Terms or account notices can be sent to{" "}
          <a
            href={`mailto:${BRAND_CONFIG.supportEmail}`}
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            {BRAND_CONFIG.supportEmail}
          </a>{" "}
          or via our{" "}
          <Link
            href="/contact"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            Contact and Grievance page
          </Link>
          .
        </p>
      </section>
    </PolicyPageShell>
  );
}
