---
name: outreachos-outreach-sales
description: Generate and review Outreach OS outreach, reply handling, call coaching, proposal strategy, deal scoring, and sales workflows. Use when creating messages, sequences, Loom briefs, call plans, proposals, objections, or deal recommendations from qualified leads.
---

# Outreach OS Outreach and Sales

Use this skill to convert selected opportunities and qualified leads into replies, meetings, proposals, and wins.

## Inputs

- `state/leads.json`
- `state/opportunities.json`
- `state/deals.json`
- Proof library from state or spec.
- Competitor pricing and saturated hooks.

## Outreach Workflow

1. Confirm the lead has compliance fields and a matched offer.
2. Select angle:
   - Current buying signal.
   - Workflow pain.
   - Competitor price or positioning gap.
   - Closest proof point.
   - ROI estimate.
3. Avoid saturated hooks from competitor outreach analysis.
4. Draft sequence:
   - Email 1.
   - Follow-up 1.
   - Follow-up 2.
   - LinkedIn note if allowed.
   - Call prep bullets if phone is available.
5. Add human approval before send.
6. Store approved or draft copy in the lead or deal state.

## Message Rules

- Be specific to the prospect's workflow.
- Keep claims grounded in proof.
- Never guarantee results without approval.
- Include opt-out language where required.
- Use short, plain language.
- For Hot leads, include prototype or Loom brief.

## Sales Workflow

1. For each active reply or meeting, create or update a deal.
2. Produce:
   - Sentiment.
   - Likely objections.
   - Discovery questions.
   - Winning angles.
   - Proposal scope.
   - Price guidance with floor.
   - Close probability.
3. Benchmark pricing against competitor data.
4. Flag capacity risk before proposal.

## Output Shape

```json
{
  "id": "deal_...",
  "leadId": "lead_...",
  "stage": "reply | meeting | proposal | won | lost",
  "value": {
    "setup": 10000,
    "monthly": 3000
  },
  "probability": 0.42,
  "nextStep": "Book workflow audit",
  "objections": ["Already evaluating software"],
  "messages": [],
  "proposal": {
    "status": "draft",
    "scope": [],
    "timeline": "4 weeks",
    "roi": "short estimate"
  },
  "capacityImpact": {
    "onboardingSlotNeeded": true,
    "estimatedEngineerWeeks": 3
  },
  "needsHumanApproval": true
}
```

## Approval Gates

Human approval is required before:

- Sending messages.
- Sharing price.
- Sending proposal.
- Offering guarantees.
- Disqualifying a high-scoring lead.
