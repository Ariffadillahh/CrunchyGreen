import { Suspense } from "react";
import Sidebar from "@/app/components/layout/Sidebar";
import AiChatBubbleWidget from "../components/ui/ai/AiChatBubbleWidget";
import { MqttProvider } from "@/providers/MqttProvider";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MqttProvider>
      <div className="flex h-screen overflow-hidden bg-[#F8FAFC] text-slate-900">
        <Suspense
          fallback={
            <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200/80 bg-white" />
          }
        >
          <Sidebar />
        </Suspense>
        <main className="flex-1 overflow-y-auto px-5 pb-6 pt-20 text-slate-900 lg:px-7">
          {children}
          <AiChatBubbleWidget />
        </main>
      </div>
    </MqttProvider>
  );
}
