import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";

export default function Footer() {
  return (
    <footer
      aria-label="Site footer"
      className="mt-auto border-t border-slate-800 bg-veyro-bg px-4 py-6 text-xs text-veyro-muted sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-container flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-slate-400">
          © {BRAND_CONFIG.name} · {BRAND_CONFIG.tagline}
        </p>

        <nav
          aria-label="Policy and support links"
          className="flex flex-wrap items-center gap-x-5 gap-y-2"
        >
          {BRAND_CONFIG.policyLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-sm py-1 text-veyro-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
