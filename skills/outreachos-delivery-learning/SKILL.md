---
name: outreachos-delivery-learning
description: Manage Outreach OS delivery planning, capacity updates, case-study creation, outcome capture, prediction grading, and learning loops. Use when a deal is won or lost, delivery starts, proof is created, or agent predictions need to be evaluated.
---

# Outreach OS Delivery and Learning

Use this skill to make delivery repeatable and make every outcome improve the system.

## Delivery Workflow

1. Read the won deal from `state/deals.json`.
2. Confirm scope, pricing, timeline, and capacity impact.
3. Create delivery plan:
   - Milestones.
   - Architecture.
   - Tasks.
   - Risks.
   - Dependencies.
   - Onboarding slot.
4. Update `state/system-state.json` capacity.
5. Add delivery status to the deal.
6. When results exist, create proof and case-study fields.

## Learning Workflow

1. Capture outcome:
   - Won or lost.
   - Value.
   - Velocity.
   - Segment.
   - Offer.
   - Objections.
   - Source signals used.
2. Compare predictions against actual outcome:
   - Did the market signal predict revenue?
   - Did the opportunity ranking lead to replies or closes?
   - Did the budget tier match reality?
   - Did competitor pricing matter?
3. Update source weights and lessons.
4. Propose changes:
   - ICP.
   - Offer ranking.
   - Pricing.
   - Messaging.
   - Qualification bar.
5. Require sample-size discipline before sweeping changes.

## Output Shape

```json
{
  "id": "learn_...",
  "predictionId": "opp_or_signal_id",
  "actualOutcome": "won | lost | no_reply | delayed | invalid",
  "delta": "what differed from prediction",
  "lesson": "what the system should learn",
  "sourceWeightChange": [
    {
      "source": "JobBoard",
      "change": 0.05,
      "reason": "Hiring signal correlated with booked audit"
    }
  ],
  "recommendedUpdates": [],
  "sampleSize": 1,
  "needsHumanApproval": true
}
```

## Case Study Rules

- Store quantified wins only when verified.
- Tag case studies by vertical, offer, pain, result, and delivery effort.
- Do not publish client names without approval.
- Feed proof back into outreach and proposal generation.

## Capacity Rules

- Onboarding slots are hard constraints.
- When slots fill, raise minimum lead score and budget tier.
- Do not recommend more outreach if delivery capacity cannot absorb likely wins.
