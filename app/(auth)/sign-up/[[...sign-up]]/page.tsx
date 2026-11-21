import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B0F19] p-4">
      <Suspense
        fallback={
          <div className="text-sm text-slate-400">Loading VEYRO sign-up...</div>
        }
      >
        <SignUp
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
      </Suspense>
    </main>
  );
}
