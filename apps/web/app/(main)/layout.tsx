import { Suspense } from "react";
import Sidebar from "@/app/components/layout/Sidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC] text-slate-900">
      <Suspense
        fallback={
          <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/80 bg-white" />
        }
      >
        <Sidebar />
      </Suspense>
      <main className="flex-1 overflow-y-auto px-6 pb-6 pt-24 text-slate-900 lg:pl-9 pl-6">
        {children}
      </main>
    </div>
  );
}
