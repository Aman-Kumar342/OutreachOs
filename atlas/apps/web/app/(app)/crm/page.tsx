import { requireUser } from "@/lib/auth";
import { PipelineBoard } from "./pipeline-board";

export default async function CRMPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">CRM Pipeline</h1>
        <p className="text-sm text-muted-foreground">
          Drag leads between stages. Filter by tier.
        </p>
      </header>
      <PipelineBoard />
    </div>
  );
}
