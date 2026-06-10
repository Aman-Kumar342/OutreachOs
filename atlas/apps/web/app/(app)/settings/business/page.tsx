import { requireUser } from "@/lib/auth";
import { BusinessProfileForm } from "./business-form";

export default async function BusinessProfilePage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Business Profile</h1>
        <p className="text-sm text-muted-foreground">
          Tell ATLAS about your agency. This drives lead targeting, fit scoring, and
          outreach — so you get the most <span className="text-foreground">intended</span>,
          high-quality leads, not generic ones.
        </p>
      </header>
      <BusinessProfileForm />
    </div>
  );
}
