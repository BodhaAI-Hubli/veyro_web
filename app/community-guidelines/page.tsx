import type { Metadata } from "next";
import Link from "next/link";
import PolicyPageShell, {
  type PolicyTocItem,
} from "@/components/layout/PolicyPageShell";
import { BRAND_CONFIG } from "@/config/brand";

const TOC: readonly PolicyTocItem[] = [
  { id: "prohibited", label: "What is not allowed" },
  { id: "comments-conduct", label: "Comments and creator controls" },
  { id: "reporting", label: "How reports work" },
  { id: "enforcement", label: "Consequences and suspensions" },
];

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Community Guidelines · ${BRAND_CONFIG.name}`,
    description: `Safety rules, prohibited content, creator moderation tools, and reporting on ${BRAND_CONFIG.name}.`,
  };
}

export default function CommunityGuidelinesPage() {
  return (
    <PolicyPageShell
      title="Community Guidelines"
      summary={`These guidelines keep ${BRAND_CONFIG.name} safe, welcoming, and practical for viewers and creators. They apply to videos, Shorts, thumbnails, channel profiles, and comments.`}
      toc={TOC}
    >
      <section id="prohibited" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          1. What is not allowed
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-white">
              Child safety and exploitation:
            </strong>{" "}
            Zero tolerance for child sexual abuse material, exploitation, or
            grooming of minors.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Non-consensual sexual content and explicit pornography:
            </strong>{" "}
            Sexually explicit videos, non-consensual intimate images, and
            malicious deepfakes or impersonation are prohibited.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Harassment, hate, and threats:
            </strong>{" "}
            Targeted abuse, doxxing, threats of violence, or content attacking
            people based on protected characteristics such as religion, caste,
            gender, disability, ethnicity, or sexual orientation.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Graphic violence and dangerous acts:
            </strong>{" "}
            Gratuitous gore, incitement to real-world violence, terrorism, or
            suicide/self-harm encouragement.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Spam, scams, and malware:
            </strong>{" "}
            Phishing links, impersonation accounts, artificial engagement
            manipulation, mass repetitive uploads, or harmful software.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Copyright violations:
            </strong>{" "}
            Re-uploading content you do not own or have permission to distribute
            (see our{" "}
            <Link
              href="/copyright"
              className="text-veyro-coral underline-offset-4 hover:underline"
            >
              Copyright Policy
            </Link>
            ).
          </li>
        </ul>
      </section>

      <section id="comments-conduct" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          2. Comments and creator controls
        </h2>
        <p>
          Comments on {BRAND_CONFIG.name} are plain-text only (up to 500
          characters) with automated anti-spam limits. Video creators can turn
          comments off per video in Creator Studio and can delete any comment on
          their own videos directly from the watch page.
        </p>
      </section>

      <section id="reporting" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          3. How reports work
        </h2>
        <p>
          Signed-in viewers can report videos or comments using the{" "}
          <strong className="font-semibold text-white">Report</strong> button
          under reasons including spam, harassment, hate, sexual content,
          violence, copyright, or other. Each user can submit one report per
          item (with daily limits to prevent report harassment), and reporter
          identities are kept confidential.
        </p>
        <p>
          Reports do not automatically delete content. Our team reviews open
          reports and updates their status as we inspect and take action.
        </p>
      </section>

      <section id="enforcement" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          4. Consequences and suspensions
        </h2>
        <p>
          When content violates these guidelines, we may remove the video or
          comment, restrict visibility, disable features, or suspend or
          terminate the responsible account—immediately in severe cases such as
          child safety, threats, or non-consensual imagery. If you believe an
          enforcement action was made in error, reach out through our{" "}
          <Link
            href="/contact"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            Contact page
          </Link>
          .
        </p>
      </section>
    </PolicyPageShell>
  );
}
