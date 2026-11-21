import type { ReactNode } from "react";

import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import MobileBottomNav from "@/components/layout/MobileBottomNav";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0B0F19] text-white">
      {/* Existing VEYRO Header */}
      <Header />

      <div className="flex">
        {/* Existing VEYRO Sidebar */}
        <Sidebar />

        {/* Studio workspace */}
        <section className="min-w-0 flex-1">{children}</section>
      </div>

      {/* Existing mobile navigation */}
      <MobileBottomNav />
    </div>
  );
}
