# Product

## Register

product

## Users

Ebee operators — sales agents, delivery coordinators, and admins in a Sri Lankan logistics/order-management business. They work on a light admin dashboard all day: creating and tracking orders, assigning trips, recording payments, and managing customers. The job to be done on any screen is a workflow — read state fast, act, move on.

## Product Purpose

Ebee is a white-label logistics order-management dashboard. It exists to keep order flow, delivery, payments, customers, and accounting coherent in one trusted place. Success looks like an operator who can glance at a screen and know exactly what's outstanding, what's next, and what needs their action — without hunting.

## Brand Personality

Clean, trustworthy, efficient. Calm confidence over flash. The brand green is the signal for "actionable / primary"; light surfaces keep dense data readable. No decorative noise: every pixel either informs or advances a workflow.

## Anti-references

- Decorative clutter: gradient text, glassmorphism-for-its-own-sake, hero-metric template overuse, side-stripe card borders.
- The saturated "AI dashboard" tell: identical icon-card grids repeated everywhere, tiny uppercase tracked eyebrows over every section.
- New literal `bg-gray-*`/`text-gray-*` utilities — map to semantic tokens (`bg-muted`, `text-muted-foreground`, `border-border`).
- Arbitrary font sizes (`text-[11px]`) — stick to the design-system scale.

## Design Principles

1. **Glance-and-act** — every page answers "what needs my attention?" in under a second; hierarchy ranks actionability, not prettiness.
2. **Density with air** — data-dense but never cramped; spacing is the tool that keeps tables and forms readable.
3. **One primary signal** — brand green marks the single primary action or status on a surface; everything else recedes.
4. **Consistency is trust** — reuse the same table, badge, card, dialog, and pagination patterns across every page so operators never re-learn a screen.
5. **Workflow over decoration** — motion, color, and imagery only where they reduce cognitive load or mark state change.

## Accessibility & Inclusion

- Body text ≥ 4.5:1 contrast (WCAG AA); large text ≥ 3:1.
- Focus states on all interactive elements; keyboard operable dialogs and dropdowns.
- `prefers-reduced-motion` respected — entrances become crossfades or none.
- Color is never the only carrier of status; badges pair color with text labels.
