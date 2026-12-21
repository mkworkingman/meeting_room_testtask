---
name: new-component
description: Use when the user asks to create or build a UI component (Vite + React + TS + Tailwind + shadcn/ui) in this repo.
---

# New component

Follow CLAUDE.md for all project rules (structure, dependencies, time, working rules). This skill only adds the component workflow.

## 0. Input

Build from the spec (`docs/meeting-room-booking-task.md`) or the user's description. If the spec is unclear or contradicts CLAUDE.md, ask.

## 1. Reuse check (before writing anything)

- Look in `src/components` and `src/components/ui` for an existing component or variant that covers it.
- Then check for a shadcn primitive: `npx shadcn@latest search`, `npx shadcn@latest docs <name>`, add with `npx shadcn@latest add <name>`.
- Compose primitives. Don't edit `src/components/ui` unless Radix behaviour must change (say why).
- Placement: shared -> `src/components`; booking-specific -> `src/features/bookings`. If unclear, ask.

## 2. States list (before code)

List the states the component needs. Ask about missing common ones instead of inventing them: default, hover, focus-visible, active, selected, open/closed, disabled, loading, error/invalid, empty, long content, narrow viewport. Booking-specific: past/read-only slot, submitting, conflict (409). Skip the ones that can't apply.

## 3. Build conventions

- Variants via `cva` and `VariantProps`; `className` merged last with `cn`; remaining props spread on the root.
- `ref` as a normal prop (no `forwardRef`); `data-slot` on the root.
- `asChild` (Slot) when the root may be a link.
- Stateful components support controlled and uncontrolled use (`value`/`defaultValue`/`onValueChange`).
- Named exports; user-visible text comes from props/children.
- Non-visual logic goes in `src/lib` as pure functions with tests; the component stays thin.

## 4. Accessibility checklist

- Don't override Radix roles/aria/focus/keyboard; style through `data-state` variants.
- Never remove focus-visible styles.
- Icon-only controls need an accessible name.
- Animations respect `motion-reduce`.
- Interactive targets are at least 24x24px.
- Don't rely on colour alone.

## 5. Verify

Write a Vitest + Testing Library test covering the states and keyboard behaviour (if Testing Library isn't installed, ask before adding it). Then run `npm test`, `npx tsc -b`, `npm run lint` and `npm run format`.

## 6. Report

Files created/changed; states covered and any skipped; checks run with results (show failures); open questions.
