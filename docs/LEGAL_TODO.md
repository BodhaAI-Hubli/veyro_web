# Legal & Compliance Pre-Launch Checklist

> **DRAFT - to be reviewed by a lawyer before launch**

The policy pages (`/terms`, `/privacy`, `/copyright`, `/community-guidelines`, `/contact`) contain plain-language first drafts wired to placeholders in [`config/brand.ts`](../config/brand.ts). **None of the placeholders below are legal advice**, and every item marked **[UNVERIFIED]** or **Placeholder** must be confirmed and replaced by qualified legal counsel before public launch or accepting creators.

---

## 1. Placeholders in `config/brand.ts` to Replace Before Launch

| Key | Current Placeholder Value | Action Needed |
| --- | --- | --- |
| `legalEntityName` | `[LEGAL ENTITY NAME TO BE CONFIRMED]` | Replace with incorporated company / LLP / sole proprietorship legal name. |
| `registeredAddress` | `[REGISTERED OFFICE ADDRESS IN INDIA TO BE CONFIRMED]` | Replace with physical registered / correspondence address in India. |
| `supportEmail` | `support@veyro.example` | Replace with monitored support inbox (including account/data deletion requests). |
| `copyrightEmail` | `copyright@veyro.example` | Replace with monitored copyright takedown & counter-notice inbox. |
| `grievanceEmail` | `grievance@veyro.example` | Replace with dedicated Grievance Officer inbox. |
| `grievanceOfficerName` | `[GRIEVANCE OFFICER NAME TO BE APPOINTED]` | Appoint real named individual & add working phone/contact channel if advised by counsel. |
| `minimumAgePlaceholder` | `[MINIMUM AGE (E.G., 18+ OR WITH PARENTAL CONSENT) TO BE CONFIRMED]` | Confirm minimum user/creator age and parental consent rules under Indian law. |
| `governingLawPlaceholder` | `[JURISDICTION & GOVERNING LAW IN INDIA TO BE CONFIRMED]` | Confirm governing law (India) and exclusive court venue (city/state). |

---

## 2. Grievance Officer Requirements for Indian Platforms (**[UNVERIFIED]**)

> **UNVERIFIED — Confirm exact applicability, wording, and deadlines under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 (and subsequent amendments) with Indian technology counsel.**

- **Prominent publication (Rule 3 / Rule 11 check needed):** Publish the Grievance Officer's full name, email address, contact number, and Indian physical/mailing address clearly in `/contact`, `/terms`, and `/privacy`.
- **Acknowledgment & resolution SLAs (check current statutory windows):**
  - Acknowledge user complaints within **24 hours** (**[UNVERIFIED]**).
  - Resolve general complaints within **15 days** from receipt (**[UNVERIFIED]**).
  - Act on urgent/severe privacy, nudity, non-consensual imagery, impersonation, or deepfake complaints within **24 hours** or stricter amended timelines (**[UNVERIFIED]**).
- **Grievance Appellate Committee (GAC) escalation notice:** Verify whether `/contact` or user resolution emails must mention the user's right to appeal Grievance Officer decisions within **30 days** at `gac.gov.in` (**[UNVERIFIED]**).
- **Threshold check (SSMI / Digital Media):** Confirm with counsel whether `VEYRO` falls under standard intermediary rules only or triggers additional Digital Media / Significant Social Media Intermediary (Chief Compliance Officer, Nodal Contact Person, monthly compliance reports) obligations as user numbers grow (**[UNVERIFIED]**).

---

## 3. Age Rules & Children's Data (**[UNVERIFIED]**)

- **Minimum age & parental consent:** Confirm minimum age under the **Digital Personal Data Protection Act, 2023 (DPDP Act)** and DPDP Rules (currently commonly flagged around under-18 verifiable parental consent thresholds in India, subject to notified rules — **[UNVERIFIED]**).
- **Creator `audience` flag (`made_for_kids` / `not_made_for_kids`):** Confirm whether additional restrictions (such as disabling comments, targeted recommendations, or creator onboarding checks) are required when videos are marked `made_for_kids` (**[UNVERIFIED]**).
- **Clerk sign-up & onboarding gate:** Add an explicit age-confirmation / Terms acceptance check in onboarding or Clerk sign-up flow once counsel confirms the exact threshold and consent language (**[UNVERIFIED]**).

---

## 4. Copyright Takedown & Counter-Notice Procedure (**[UNVERIFIED]**)

- Confirm whether `/copyright` should align primarily with **Section 52(1)(c) of the Indian Copyright Act, 1957 & Copyright Rules, 2013 (Rule 75)** (for example, the 21-day court order rule — **[UNVERIFIED]**), US DMCA safe harbor (if serving US users / using US agents), or a dual notice format.
- Verify exact takedown inbox SLA, uploader notification template, repeat-infringer strike threshold, and counter-notice restoration timing with counsel.
- Operational readiness: ensure the takedown team can act quickly via Supabase/admin tooling to unpublish or remove infringing videos and delete B2 objects cleanly. See [`docs/moderation-runbook.md`](./moderation-runbook.md).
- Upload rights confirmation: `/studio/upload` requires creators to check an ownership/rights confirmation box linking to `/terms`, `/copyright`, and `/community-guidelines`, and `/api/studio/upload/initialize` rejects requests unless `rightsConfirmed === true` (`400`). Have counsel review the exact confirmation text before launch.

---

## 5. Privacy, Data Deletion & Operational Checks

- **Account deletion workflow:** Today creators can delete videos (removing rows + B2 objects) and users/owners can delete comments, watch history, saved videos, and reactions in-app, while full account deletion points to `supportEmail`. Note that `DELETE` on `public.channels` is revoked from `anon` and `authenticated` in `20261228000000_hubli_dharwad_local_first.sql`, so full account deletion requires a dedicated `SECURITY DEFINER` function or operator execution. Follow the manual checklist in [`docs/moderation-runbook.md`](./moderation-runbook.md) (Clerk user deletion + Supabase cascade + Backblaze B2 cleanup).
- **Data retention:** Confirm how long resolved `reports`, security logs, or copyright takedown records must be retained after deletion under Indian IT Rules (**[UNVERIFIED]**).
- **Watch history retention vs India's DPDP Act rules:** Confirm whether the 200-item rolling watch-history buffer requires an additional time-based retention expiry or explicit consent notice under the Digital Personal Data Protection Act, 2023 (**[UNVERIFIED]**).
- **Minimum age & date-of-birth handling:** Confirm how `profiles.date_of_birth` (plus optional `gender`, `country`, `first_name`, `last_name`) is collected, minimized, or verified against the minimum age threshold and parental-consent rules before launch (**[UNVERIFIED]**).
- **Profile media URL & username validation:** Confirm validation and sanitization rules for user-supplied `avatar_url` and `banner_url` fields on `profiles` / `channels`, and establish explicit min/max `username` length constraints in PostgreSQL (**[UNVERIFIED]**).
- **Grievance & privacy consent:** Confirm whether an explicit privacy notice / cookie banner or DPDP itemized consent notice is needed at sign-up or first visit (**[UNVERIFIED]**).
- **Hyper-local discovery (`veyro-region` & Hubli-Dharwad launch):** Verify before launch whether setting the functional `veyro-region` district slug cookie (or client-side geolocation permission prompt for on-device district matching) requires any additional consent wording under DPDP Rules (**[UNVERIFIED]**). Confirm creator-set `channels.region` / `channels.area` / `videos.region` / `videos.area` stay optional and descriptive only.
- **Hubli-Dharwad local starter list & public curation notes:** Review the editable starter area list in `config/hubli-dharwad.ts` before launch (keeping the SQL `CHECK` constraint synced and passing `config/hubli-dharwad.test.ts`). Remember that `channels.featured_note` is publicly displayed on `/creators` — never enter private contact details or internal moderation notes.
- **Shared rate-limit store:** Before running multiple server instances, migrate the 4 in-memory rate limiters (`features/videos/rate-limit.ts`, `features/channels/rate-limit.ts`, `features/comments/rate-limit.ts`, `features/reports/rate-limit.ts`) to a shared store (e.g., Upstash Redis).
