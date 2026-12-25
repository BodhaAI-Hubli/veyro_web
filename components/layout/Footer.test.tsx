import { existsSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BRAND_CONFIG } from "@/config/brand";
import Footer from "./Footer";

vi.mock("@/components/layout/Header", () => ({
  default: () => <header data-testid="mock-header" />,
}));

vi.mock("@/components/layout/Sidebar", () => ({
  default: () => <aside data-testid="mock-sidebar" />,
}));

vi.mock("@/components/layout/SidebarSubscriptions", () => ({
  default: () => null,
}));

vi.mock("@/components/layout/SidebarWatchLaterCount", () => ({
  default: () => null,
}));

vi.mock("@/components/layout/MobileBottomNav", () => ({
  default: () => <nav data-testid="mock-bottom-nav" />,
}));

import CommunityGuidelinesPage, {
  generateMetadata as generateCommunityMetadata,
} from "@/app/community-guidelines/page";
import ContactPage, {
  generateMetadata as generateContactMetadata,
} from "@/app/contact/page";
import CopyrightPage, {
  generateMetadata as generateCopyrightMetadata,
} from "@/app/copyright/page";
import PrivacyPage, {
  generateMetadata as generatePrivacyMetadata,
} from "@/app/privacy/page";
import TermsPage, {
  generateMetadata as generateTermsMetadata,
} from "@/app/terms/page";

describe("Policy pages & Footer links", () => {
  it("renders all policy links in Footer and resolves every route file on disk", () => {
    const html = renderToStaticMarkup(<Footer />);

    expect(html).toContain(BRAND_CONFIG.name);
    expect(BRAND_CONFIG.policyLinks).toHaveLength(5);

    for (const link of BRAND_CONFIG.policyLinks) {
      expect(html).toContain(`href="${link.href}"`);
      expect(html).toContain(link.label);

      const pagePath = path.resolve(
        process.cwd(),
        "app",
        link.href.slice(1),
        "page.tsx",
      );
      expect(existsSync(pagePath)).toBe(true);
    }
  });

  it("exports complete generateMetadata for all 5 policy routes", async () => {
    const metadataList = await Promise.all([
      generateTermsMetadata(),
      generatePrivacyMetadata(),
      generateCopyrightMetadata(),
      generateCommunityMetadata(),
      generateContactMetadata(),
    ]);

    const expectedTitles = [
      `Terms of Service · ${BRAND_CONFIG.name}`,
      `Privacy Policy · ${BRAND_CONFIG.name}`,
      `Copyright & Takedown Policy · ${BRAND_CONFIG.name}`,
      `Community Guidelines · ${BRAND_CONFIG.name}`,
      `Contact & Grievance Officer · ${BRAND_CONFIG.name}`,
    ];

    metadataList.forEach((meta, idx) => {
      expect(meta.title).toBe(expectedTitles[idx]);
      expect(typeof meta.description).toBe("string");
      expect((meta.description ?? "").length).toBeGreaterThan(20);
    });
  });

  it("renders all 5 policy pages with table of contents, fixed date, and no lawyer-draft banner", () => {
    const pages = [
      TermsPage,
      PrivacyPage,
      CopyrightPage,
      CommunityGuidelinesPage,
      ContactPage,
    ];

    for (const PageComponent of pages) {
      const html = renderToStaticMarkup(<PageComponent />);
      expect(html).toContain(`Last updated: ${BRAND_CONFIG.policyLastUpdated}`);
      expect(html).toContain(BRAND_CONFIG.name);
      expect(html).toContain('aria-label="Table of contents"');
      expect(html.toLowerCase()).not.toContain("reviewed by a lawyer");
    }
  });
});
