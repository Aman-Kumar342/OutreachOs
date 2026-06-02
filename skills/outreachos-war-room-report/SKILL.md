---
name: outreachos-war-room-report
description: Build, revise, validate, and regenerate the AI GTM War Room production PDF and related report assets for Outreach OS. Use when working on the 40+ page war-room PDF, its prompt, diagrams, mind maps, cheat sheets, report state, or PDF generation scripts.
---

# Outreach OS War Room Report

Use this skill for the AI GTM War Room PDF: a 40+ page strategic intelligence manual covering moats, GTM architecture, Meta Ads intelligence, offer intelligence, signal-to-revenue, data architecture, roadmap, mind maps, and cheat sheets.

## Required Inputs

- `docs/prompts/ultimate-ai-gtm-war-room-pdf-mega-prompt.md`
- `state/war-room-report.json`
- `scripts/build_war_room_pdf.py`
- `output/reports/ai-gtm-war-room.pdf`

## Workflow

1. Read the prompt and `state/war-room-report.json`.
2. Confirm the required sections:
   - Moat Map.
   - AI GTM Engine Architecture.
   - Meta Ads Intelligence System.
   - Offer Intelligence.
   - Signal-to-Revenue Pipeline.
   - Learning Flywheel and Data Architecture.
   - 12-Month Build Roadmap.
   - Six Mind Maps.
   - Four Cheat Sheets.
3. Edit structured content or generation script.
4. Regenerate the PDF.
5. Validate:
   - Minimum 40 pages.
   - All required sections present.
   - Visual treatment is dark navy, cyan, acid green, signal orange.
   - Every page has at least one visual element, chart, diagram, matrix, card, or checklist.
   - The final output path is recorded in state.
6. Update `state/run-log.json` and `state/war-room-report.json`.

## Design Rules

- Use `#0A0E1A`, `#111827`, `#00F5FF`, `#39FF14`, `#FF6B35`, `#FFFFFF`, `#94A3B8`, and `#1E293B`.
- Favor dense operational diagrams over decorative pages.
- Use exact systems, tools, signals, offer tiers, and data entities from the prompt.
- Avoid corporate filler and weak hedging.
- Keep claims that are estimates clearly framed as estimates.

## Output Rules

- The PDF lives at `output/reports/ai-gtm-war-room.pdf`.
- The source prompt lives at `docs/prompts/ultimate-ai-gtm-war-room-pdf-mega-prompt.md`.
- The generator lives at `scripts/build_war_room_pdf.py`.
- Any future generated variants should use versioned names, not overwrite a user-approved final unless asked.

## State Rules

Update `state/war-room-report.json` after every regeneration:

- `pageCount`
- `outputPath`
- `lastBuiltAt`
- `sectionsCompleted`
- `knownLimitations`
- `validation`

If a section is only draft quality, mark it honestly instead of pretending it is final.
