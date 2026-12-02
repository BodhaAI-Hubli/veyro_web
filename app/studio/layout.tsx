import type { ReactNode } from "react";

import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import MobileBottomNav from "@/components/layout/MobileBottomNav";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-veyro-bg text-white">
      <Header />

      <div className="flex">
        <Sidebar />

        <section className="min-w-0 flex-1">{children}</section>
      </div>

      <MobileBottomNav />
    </div>
  );
}
