import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { ToastProvider } from "@/components/ui/Toast";
import { db } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const pending = await db.getPendingApprovals();

  return (
    <ToastProvider>
      <div className="app-shell">
        <Sidebar pendingApprovals={pending.length} />
        <div className="main-col">
          <Topbar />
          <main>{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
