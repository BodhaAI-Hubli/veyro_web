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
            className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-medium transition ${
              active
                ? "border-transparent bg-gradient-to-r from-[#FF4757] to-[#FFA502] text-white"
                : "border-white/10 bg-[#1E293B]/70 text-[#CBD5E1] hover:border-white/25 hover:text-white"
            }`}
          >
            {category}
          </button>
        );
      })}
    </nav>
  );
}
