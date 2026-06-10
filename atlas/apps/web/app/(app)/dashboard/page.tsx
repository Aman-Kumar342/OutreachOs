import { requireUser } from "@/lib/auth";
import { DashboardWidgets } from "./dashboard-widgets";

export default async function DashboardPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      </header>
      <DashboardWidgets />
    </div>
  );
}
