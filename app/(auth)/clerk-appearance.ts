import { dark } from "@clerk/themes";

export const veyroClerkAppearance = {
  baseTheme: dark,
  variables: {
    colorBackground: "#1E293B",
    colorForeground: "#ffffff",
    colorPrimary: "#FF4757",
    colorDanger: "#FF4757",
    borderRadius: "0.75rem",
    fontFamily: "inherit",
  },
  elements: {
    card: "border border-slate-700 shadow-2xl",
    headerTitle: "text-white",
    headerSubtitle: "text-veyro-muted",
    footerActionLink: "text-veyro-coral hover:text-veyro-gold",
    formButtonPrimary:
      "bg-gradient-to-r from-veyro-coral to-veyro-gold hover:opacity-90",
  },
};
