export interface PolicyLink {
  label: string;
  href:
    | "/terms"
    | "/privacy"
    | "/copyright"
    | "/community-guidelines"
    | "/contact";
}

export const BRAND_CONFIG = {
  name: "VEYRO",
  tagline: "Watch. Create. Belong.",
  supportEmail: "support@veyro.example",
  grievanceEmail: "grievance@veyro.example",
  copyrightEmail: "copyright@veyro.example",
  legalEntityName: "[LEGAL ENTITY NAME TO BE CONFIRMED]",
  registeredAddress: "[REGISTERED OFFICE ADDRESS IN INDIA TO BE CONFIRMED]",
  grievanceOfficerName: "[GRIEVANCE OFFICER NAME TO BE APPOINTED]",
  minimumAgePlaceholder: "[MINIMUM AGE (E.G., 18+ OR WITH PARENTAL CONSENT) TO BE CONFIRMED]",
  governingLawPlaceholder: "[JURISDICTION & GOVERNING LAW IN INDIA TO BE CONFIRMED]",
  policyLastUpdated: "15 December 2026",
  policyLinks: [
    { label: "Terms", href: "/terms" },
    { label: "Privacy", href: "/privacy" },
    { label: "Copyright", href: "/copyright" },
    { label: "Community Guidelines", href: "/community-guidelines" },
    { label: "Contact", href: "/contact" },
  ] as readonly PolicyLink[],
} as const;
