"use client";

const categories = [
  "All",
  "Kannada Hub",
  "Hindi",
  "AgriTech",
  "Hardware & IoT",
  "D2C Startups",
];

type Props = {
  activeCategory: string;
  onCategoryChange: (category: string) => void;
};

export default function CategoryFilter({
  activeCategory,
  onCategoryChange,
}: Props) {
  return (
    <nav
      aria-label="Video categories"
      className="mb-6 flex gap-2 overflow-x-auto pb-2"
    >
      {categories.map((category) => {
        const active = category === activeCategory;

        return (
          <button
            key={category}
            type="button"
            onClick={() => onCategoryChange(category)}
            aria-pressed={active}
            className={`shrink-0 rounded-pill border px-4 py-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
              active
                ? "border-transparent bg-gradient-to-r from-veyro-coral to-veyro-gold text-white"
                : "border-white/10 bg-veyro-surface/70 text-veyro-secondary hover:border-white/25 hover:text-white"
            }`}
          >
            {category}
          </button>
        );
      })}
    </nav>
  );
}
