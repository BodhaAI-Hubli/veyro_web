import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

function SignInContent() {
  return (
    <SignIn
      appearance={{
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
          headerSubtitle: "text-slate-400",
          footerActionLink: "text-[#FF4757] hover:text-[#FFA502]",
          formButtonPrimary:
            "bg-gradient-to-r from-[#FF4757] to-[#FFA502] hover:opacity-90",
        },
      }}
    />
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B0F19] text-white">
          Loading sign-in...
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
