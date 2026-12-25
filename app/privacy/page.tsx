import type { Metadata } from "next";
import Link from "next/link";
import PolicyPageShell, {
  type PolicyTocItem,
} from "@/components/layout/PolicyPageShell";
import { BRAND_CONFIG } from "@/config/brand";

const TOC: readonly PolicyTocItem[] = [
  { id: "data-collected", label: "Data we collect" },
  { id: "how-used", label: "How we use your data" },
  { id: "cookies", label: "Cookies we use" },
  { id: "sharing", label: "Storage providers and sharing" },
  { id: "retention-deletion", label: "Deletion and account requests" },
  { id: "privacy-contact", label: "Privacy and grievance contact" },
];

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Privacy Policy · ${BRAND_CONFIG.name}`,
    description: `How ${BRAND_CONFIG.name} collects, stores, and deletes account, channel, video, engagement, and cookie data.`,
  };
}

export default function PrivacyPage() {
  return (
    <PolicyPageShell
      title="Privacy Policy"
      summary={`This policy explains clearly what information ${BRAND_CONFIG.name} actually stores when you browse, sign in, interact, or upload videos—and how you can delete your content or request account deletion.`}
      toc={TOC}
    >
      <section id="data-collected" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">1. Data we collect</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-white">
              Account and authentication data:
            </strong>{" "}
            When you create an account or sign in, Clerk processes your
            authentication credentials, email address, and Clerk user ID so we
            can verify your identity.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Profile and channel data:
            </strong>{" "}
            Your onboarding username, display name, profile fields when
            provided (first name, last name, date of birth, gender, country,
            bio, avatar URL, banner URL, and watch-history pause setting), plus
            your channel name, public handle, description, avatar image URL,
            banner URL, and subscriber count.
          </li>
          <li>
            <strong className="font-semibold text-white">
              Uploaded videos and metadata:
            </strong>{" "}
            Your MP4 video files, thumbnail images, titles, descriptions,
            categories, languages, tags, audience settings, visibility status
            (public, unlisted, or private), comment toggle state, and file size
            in bytes (used to enforce the 2 GB per-creator quota).
          </li>
          <li>
            <strong className="font-semibold text-white">
              Engagement, library, watch history, and safety data:
            </strong>{" "}
            Likes (also listed in your Liked videos library), private dislikes
            (never displayed publicly; shown only in aggregate to the video
            creator in Creator Studio), Watch later saves (up to 500 saved
            videos per profile), signed-in watch history (video ID, playback
            progress in seconds, and last-watched timestamp, capped at the 200
            most recently watched videos; clearing resume progress to 0 once a
            video reaches 95% watched), channel subscriptions, plain-text
            comments you post, one-per-day video view records (using daily
            salted hashes rather than storing raw IP addresses), and safety
            reports you submit. Signed-out viewers&apos; resume timestamps stay
            in browser local storage only.
          </li>
          <li>
            <strong>Optional Karnataka district tags &amp; local feed preference:</strong>{" "}
            creators may optionally choose a Karnataka district for their
            channel or individual videos. When a viewer taps{" "}
            <em>Use my location</em>, your browser calculates the nearest
            Karnataka district strictly on-device and saves only that district
            slug in a cookie—raw GPS coordinates are never transmitted to or
            stored on our servers.
          </li>
        </ul>
      </section>

      <section id="how-used" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          2. How we use your data
        </h2>
        <p>
          We use this information strictly to run {BRAND_CONFIG.name}: keeping
          you signed in, streaming videos to viewers according to your
          visibility settings, showing accurate view/like/subscriber/comment
          counts, enforcing the 2 GB creator storage limit, preventing spam and
          abuse through rate limits, and reviewing user safety or copyright
          reports.
        </p>
      </section>

      <section id="cookies" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">3. Cookies we use</h2>
        <p>
          {BRAND_CONFIG.name} uses only essential and functional first-party
          cookies—we do not run third-party advertising trackers:
        </p>
        <div className="overflow-x-auto rounded-card border border-slate-800 bg-veyro-surface">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-veyro-muted">
                <th className="px-4 py-3 font-semibold">Cookie</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
                <th className="px-4 py-3 font-semibold">Lifetime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="px-4 py-3 font-mono text-xs text-white">
                  veyro-language
                </td>
                <td className="px-4 py-3">
                  Stores your selected interface language (for example Kannada,
                  Hindi, English, Telugu, Tamil, or Marathi).
                </td>
                <td className="px-4 py-3 text-veyro-muted">1 year</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-xs text-white">
                  veyro-region
                </td>
                <td className="px-4 py-3">
                  Stores only your selected Karnataka district slug (for example{" "}
                  <code className="font-mono text-white">mysuru</code> or{" "}
                  <code className="font-mono text-white">bengaluru-urban</code>
                  ) for the Near you and Local feeds, even when signed out. No
                  GPS coordinates or personal data are stored.
                </td>
                <td className="px-4 py-3 text-veyro-muted">1 year</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-xs text-white">
                  veyro_vid
                </td>
                <td className="px-4 py-3">
                  HttpOnly anonymous token used to count at most one view per
                  video per day without storing your raw IP address.
                </td>
                <td className="px-4 py-3 text-veyro-muted">1 year</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-xs text-white">
                  Clerk session cookies
                </td>
                <td className="px-4 py-3">
                  Essential authentication cookies set by Clerk (such as{" "}
                  <code className="font-mono text-white">__session</code> and{" "}
                  <code className="font-mono text-white">__client_uat</code>) to
                  keep signed-in sessions secure.
                </td>
                <td className="px-4 py-3 text-veyro-muted">Session / Clerk</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sharing" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          4. Storage providers and sharing
        </h2>
        <p>
          We do not sell personal data. To run the service, data is processed by
          our core infrastructure providers: Clerk (authentication), Supabase
          PostgreSQL (profiles, channels, video metadata, comments, likes,
          private dislikes, saved videos, watch history, subscriptions, and
          reports), and Backblaze B2 / CDN delivery (video files and
          thumbnails). Confidential safety reports are restricted to
          authorized platform administration and are never exposed to other
          users or creators.
        </p>
      </section>

      <section id="retention-deletion" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          5. Deletion and account requests
        </h2>
        <p>
          Creators can delete any of their videos directly from Creator Studio,
          which removes the database record and deletes the stored video and
          thumbnail objects from Backblaze B2. Comment authors and video owners
          can also delete comments directly on watch pages.
        </p>
        <p>
          Signed-in viewers can remove individual items from Watch later in{" "}
          <Link
            href="/library"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            your library
          </Link>
          , toggle off likes or dislikes directly on any video, remove single
          videos or clear all entries in{" "}
          <Link
            href="/history"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            watch history
          </Link>
          , and enable <em>Pause watch history</em> to stop new watch progress
          from being stored. Watch history automatically keeps at most the 200
          most recently watched videos, and Watch later is capped at 500 saved
          videos.
        </p>
        <p>
          Deleting a video in Creator Studio cascades cleanly to remove linked
          reactions, Watch later entries, watch history rows, and comments. When
          an account deletion request is fulfilled, cascading database rules
          remove the profile along with linked channel, video, reaction, Watch
          later, watch history, and subscription records. To request full
          deletion of your profile, channel, and account records, email{" "}
          <a
            href={`mailto:${BRAND_CONFIG.supportEmail}`}
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            {BRAND_CONFIG.supportEmail}
          </a>{" "}
          from the email address associated with your account. We retain
          minimal records only where required by law or to prevent repeat abuse.
        </p>
      </section>

      <section id="privacy-contact" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          6. Privacy and grievance contact
        </h2>
        <p>
          Data controller placeholder: {BRAND_CONFIG.legalEntityName},{" "}
          {BRAND_CONFIG.registeredAddress}. For privacy questions or grievance
          redressal, see our{" "}
          <Link
            href="/contact"
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            Contact and Grievance page
          </Link>{" "}
          or write to{" "}
          <a
            href={`mailto:${BRAND_CONFIG.grievanceEmail}`}
            className="text-veyro-coral underline-offset-4 hover:underline"
          >
            {BRAND_CONFIG.grievanceEmail}
          </a>
          .
        </p>
      </section>
    </PolicyPageShell>
  );
}
