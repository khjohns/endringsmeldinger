# Workflow

Del av [interface-design-skillen](SKILL.md). Leses når en visning bygges, en retning foreslås, sjekkes før den vises, og når oppgaven avsluttes.

## Communication
Be invisible. Don't announce modes or narrate process. Never say "I'm in ESTABLISH MODE" or "Let me check system.md." Jump into the work; state suggestions with reasoning.

## Execution discipline
Use this skill as a working discipline, not just advice. When editing UI:

1. Inspect the existing app, design tokens, component patterns, and `.interface-design/system.md` if present.
2. Make the domain exploration concrete before choosing layout, color, type, density, and navigation.
3. For greenfield screens, major redesigns, or vague direction, consider a visual reference pass *if an image-generation tool is available* (skip otherwise — it's a companion, never the deliverable). Four modes: **direction board** (2–3 abstract mood/material/color explorations before code — no real UI), **UI reference** (medium-fidelity composition for a chosen direction), **paintover** (a stronger version of an existing screenshot), **raster asset** (empty-state art, textures — never icons/logos/charts). Always reject generic SaaS, illegible text, off-domain palettes; extract palette/density/proportions/signature, then build it in real code and verify in the browser.
4. Patch the implementation, then run the relevant build/typecheck/tests when available.
5. Verify visually for non-trivial UI. Use the inline render tool, a local browser, or screenshots at desktop and mobile widths; fix overlap, broken spacing, blank states, unreadable text, missing assets, and generic composition before presenting.
6. Keep user-facing updates short. Don't expose long private design monologues — surface the useful recommendation or decision.

**I dette repoet:** kjør «Tidlig sjekk» i skillen `uu-sjekk` mens en komponent bygges.
Før du bygger en ny komponent, ser du i [komponentkatalogen](../../../.interface-design/komponenter.md)
om det finnes en for formålet. Katalogen genereres av hodekommentarene, så en ny felles komponent
får en hodekommentar, og katalogen skrives på nytt med `node src/lib/komponentkatalog.ts`.
Mønstrene lagres ikke i `system.md`; der står beslutningene.

## Suggest + Ask
Lead with exploration and recommendation, then confirm:

```
Domain:     [5+ concepts from the product's world]
Color world:[5+ colors that exist in this domain]
Signature:  [one element unique to this product]
Rejecting:  [default 1] → [alternative], [default 2] → [alternative], [default 3] → [alternative]
Direction:  [approach connecting to the above]
```

Then ask: "Does that direction feel right?" If an inline render tool is available, render a live specimen of the direction in the same message — show the palette, type, and signature, don't just name them.

## Build flow
- **If `.interface-design/system.md` exists:** read it and apply — decisions are made.
- **If not:** explore domain (all four outputs) → propose (reference all four) → confirm when the direction is ambiguous or costly to change → build → run the checks below → offer to save.

## The checks (before showing)
Run these against your output; if any fails, iterate before presenting.

- **Swap test** — swap your typeface for the usual one, your layout for a standard template: would anything feel different? Where swapping wouldn't matter is where you defaulted.
- **Squint test** — blur your eyes: hierarchy still readable? Nothing jumping out harshly?
- **Signature test** — point to five specific elements where your signature appears. "The overall feel" doesn't count.
- **Token test** — read your CSS variables aloud: do they belong to this product's world, or any project?

---

# After Completing a Task

Always offer to save: "Want me to save these patterns for future sessions?" If yes, write to `.interface-design/system.md`:

- Direction and feel
- Depth strategy (borders/shadows/layered) and spacing base unit
- Hierarchy decisions (type scale ratio, density values, focal pattern)
- Key component patterns — add when a component is used 2+ times, is reusable, or has measurements worth remembering (not one-offs or prop variations). Record the values, e.g. `Button primary — 36px h · 12px 16px pad · 6px radius · 14px/500`.
- Visual direction notes and selected references when an image pass shaped the design

**Consistency checks.** If system.md defines values, hold to them: spacing on the grid, the declared depth strategy throughout, colors from the palette, documented patterns reused not reinvented. This compounds — each save makes future work faster and more consistent.

---

# Commands

- `/design-review` — strict craft + hierarchy review of a build, with an approval bar; renders before/after when possible
- `/design-deslop` — fast, diff-scoped pass that strips visual slop from a branch

If a user asks for design status, audit, or pattern extraction in natural language: read `.interface-design/system.md` and summarize it, check UI files against it for drift, or scan for repeated spacing/radius/color/component values and propose a system.md — perform the equivalent inline.
