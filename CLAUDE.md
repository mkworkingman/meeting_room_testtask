# Meeting Room Booking

Interface for booking one meeting room. Task spec: `docs/meeting-room-booking-task.md`. If this file contradicts the spec or something is unclear, ask.

## Stack

React, Vite, TypeScript (strict), Tailwind CSS, shadcn/ui (Radix UI primitives; components in `src/components/ui`), TanStack Query, MSW + localStorage (mock API), Vitest, oxlint.

## Commands

- `npm test` (Vitest)
- `npx tsc -b`
- `npm run lint` (oxlint)

## Structure

- `src/lib`: types, time, rules, errors. Pure functions. No React, network or localStorage.
- `src/api`: fetch client, `ApiError` with a `code`.
- `src/mocks`: MSW server. Uses the rules from `src/lib`. Persists to localStorage.
- `src/features/bookings`: UI components.
- `src/features/bookings/hooks`: all hooks of the feature, with their tests.
- `src/components`: shared components.

## Dependencies

- api -> lib
- mocks -> lib
- features -> api, lib, components
- UI never imports mocks or touches localStorage.

## React

- Import hooks by name: `import { useState } from 'react'`. Don't write `React.useState`, `React.useEffect` etc. and don't use `import * as React`.
- Import React types by name too (`type ReactNode`, `type ComponentProps`). shadcn/ui files in `src/components/ui` are generated and are left as they are.
- Custom hooks go to `src/features/bookings/hooks`, one hook per file named `useX.ts`, test next to it.

## Business rules

- Working day 09:00-18:00. Time step 30 minutes.
- `start < end`. Duration from 30 minutes to 2 hours.
- Bookings must not overlap. Touching bookings (10-11 and 11-12) are not a conflict.
- When editing, exclude the booking itself by id from the conflict check.
- Past time cannot be booked: past slots today are unavailable, creating on past dates is unavailable.
- Started or past bookings are read-only: no edit, no delete.
- The server validates the rules too and may return a conflict even if the UI thought the slot was free.

## Time

- Local time (browser), one time zone.
- Dates are `YYYY-MM-DD`, times are `HH:mm`. Don't use `toISOString()` for dates.
- Current time is passed into rules as a `Clock` parameter.

## API

`GET /api/bookings?date=`, `POST /api/bookings`, `PATCH /api/bookings/:id`, `DELETE /api/bookings/:id`.

Error codes (`ApiError.code`):

- `VALIDATION` 422
- `CONFLICT` 409
- `NOT_FOUND` 404
- `SERVER` 500

After a 409: the form stays open, input is kept, a clear message is shown, the list is refreshed.

## UI states

Loading, empty, error and form submission states. Responsive, basic accessibility.

## Working rules

- Do only what is asked in the current prompt. Briefly describe the plan before coding.
- For logic, write tests first.
- Before creating a UI element (button, input, etc.), check whether a component for it already exists in `src/components` (including `src/components/ui`). If it does, use it instead of raw HTML or new markup.
- Add new dependencies only after agreement.
- After changes run `npm test`, `npx tsc -b` and `npm run lint`.
- Work only in the `main` branch. Don't create other branches, worktrees or pull requests; commit and push to `main`.
- After making code changes run `npm run format` and `npm run lint`.
