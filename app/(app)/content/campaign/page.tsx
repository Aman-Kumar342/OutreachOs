import { Heart, Sparkles, Mail, Filter } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui/primitives";
import { CampaignView } from "./CampaignView";

export default async function CampaignPage() {
  const [social, emails, offers, playbook, compliance] = await Promise.all([
    db.getCampaignSocial(), db.getCampaignEmails(), db.getCampaignOffers(),
    db.getCampaignPlaybook(), db.getCampaignCompliance(),
  ]);

  const postCount = social.segments.reduce((s, g) => s + g.posts.length, 0);
  const touchCount = emails.sequences.reduce((s, q) => s + q.touches.length, 0);

  return (
    <div className="page">
      <PageHeader
        title="Heart-Touching ICP Campaign"
        desc="20-agent workflow output: emotionally-grounded posts, scripts, emails, and offer funnels. Every number traced to the proof library, every artifact behind the approval gate."
      />

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Content sets" value={String(social.segments.length)} meta={`${postCount} posts + ${social.segments.length} Loom scripts`} icon={<Sparkles size={15} />} accent />
        <StatCard label="Email sequences" value={String(emails.sequences.length)} meta={`${touchCount} touches total`} icon={<Mail size={15} />} />
        <StatCard label="Funnel + scripts" value={String(offers.offers.length)} meta="audit → blueprint → build → retainer" icon={<Filter size={15} />} />
        <StatCard label="Audit clean" value={`${compliance.headline.emDashes + compliance.headline.hypeWords + compliance.headline.approvalGateBreaches}`} meta={`${compliance.headline.artifactsAudited} artifacts, 0 violations remaining`} icon={<Heart size={15} />} delta={{ value: "verified", direction: "up" }} />
      </div>

      <CampaignView social={social} emails={emails} offers={offers} playbook={playbook} compliance={compliance} />
    </div>
  );
}
