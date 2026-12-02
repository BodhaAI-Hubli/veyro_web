import { IndianRupee, Languages, Users } from "lucide-react";

const features = [
  {
    icon: Languages,
    title: "Regional voices",
    description: "Discover creators in your language.",
  },
  {
    icon: IndianRupee,
    title: "Creator-first",
    description: "A platform designed around creators.",
  },
  {
    icon: Users,
    title: "Find your people",
    description: "Explore communities and fresh ideas.",
  },
];

export default function FeatureHighlights() {
  return (
    <section
      aria-label="VEYRO features"
      className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {features.map(({ icon: Icon, title, description }) => (
        <div
          key={title}
          className="flex items-start gap-3 rounded-control border border-white/[0.07] bg-veyro-surface-alt p-4"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-veyro-coral/10 text-veyro-gold">
            <Icon size={20} aria-hidden="true" />
          </span>

          <div>
            <h2 className="text-sm font-semibold text-white">{title}</h2>
            <p className="mt-1 text-xs leading-5 text-veyro-muted">
              {description}
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}
