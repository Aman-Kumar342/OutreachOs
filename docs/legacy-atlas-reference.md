# Legacy ATLAS Reference Notes

The folder `Outreach-OS-master/Outreach-OS-master` contains a separate older/parallel product called ATLAS.

## Status

Reference only. Not canonical. Not part of the current build.

## Useful Later

- `packages/core/src/scoring/`: deterministic lead scoring.
- `packages/db/src/schema/`: database entity ideas.
- `packages/connectors/src/`: Apify, Gmail, credentials, retry patterns.
- `docs/04-DATABASE-DESIGN.md`: schema planning.
- `docs/05-AGENT-DESIGN.md`: agent role ideas.
- `docs/09-DATA-FLOW.md`: pipeline ideas.
- `apps/web/app/(app)/`: UI reference for CRM, campaigns, leads.

## Avoid For Now

- NestJS backend migration.
- LangGraph agent runtime.
- BullMQ/Redis queue infrastructure.
- ATLAS branding.
- A/B/C/D tier model as the primary Outreach OS mental model.

## Rule

If a future agent uses any file from this folder, it should copy the idea into the root project and document why. Do not add imports or workspace dependencies from the legacy folder.
