import type { ReactNode } from "react";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Footer from "@/components/layout/Footer";
import {
  StudioDesktopSidebar,
  StudioMobileTabs,
} from "@/components/studio/StudioNav";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />
      <StudioMobileTabs />

      <div className="flex flex-1">
        <StudioDesktopSidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1">{children}</div>
          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </div>
  );
}
