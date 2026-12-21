# Meeting Room Booking

An interface for booking one meeting room during the working day (09:00–18:00). Task spec: [`docs/meeting-room-booking-task.md`](docs/meeting-room-booking-task.md).

- **Demo:** https://meetingroomtesttask.vercel.app/
- **AI chat exports:** [`docs/ai/`](docs/ai) (31 files, in order), also compiled into one file: [`docs/ai/ai-chat-full.md`](docs/ai/ai-chat-full.md)

## How to run

Requires Node.js and npm.

```bash
npm install
npm run dev        # dev server with the mock API
```

| Command                                   | What it does                            |
| ----------------------------------------- | --------------------------------------- |
| `npm test`                                | Vitest (unit, hook and component tests) |
| `npx tsc -b`                              | Type check (strict)                     |
| `npm run lint`                            | oxlint                                  |
| `npm run format` / `npm run format:check` | oxfmt                                   |
| `npm run build` / `npm run preview`       | Production build and local preview      |

There is no real backend. The API is mocked in the browser with MSW and persisted to `localStorage`, in dev and in the production build, so the deployed demo works on its own. Bookings are stored per browser.

To point the app at a real backend, copy `.env.example` to `.env` and set `VITE_USE_MOCKS=false` and `VITE_API_URL=<backend>`.

### Trying the error handling

The mock server fails on purpose for a booking with a special title:

- `!409` returns a conflict, as if someone had just taken the slot.
- `!500` returns a server error.

Use them to check that the form stays open, the input is kept and the list refreshes.

## What was done

**Features**

- Date selection with the date kept in the URL (`?date=YYYY-MM-DD`), so a day can be linked to.
- Day view as a list of 30-minute slots from 09:00 to 18:00 with the existing bookings.
- Create, edit and delete a booking (optional title) in a dialog.
- The booking form defaults to the first free time.

**Business rules** (all of them from the spec)

- Inside the working day, `start < end`, 30-minute step, duration from 30 minutes to 2 hours.
- No overlaps. Touching bookings (10–11 and 11–12) are allowed.
- When editing, the booking is excluded from the conflict check by id.
- Past slots today are unavailable, and creating on past dates is unavailable.
- Started or past bookings are read-only: no edit, no delete.
- The server applies the same rules and can return `VALIDATION` (422), `CONFLICT` (409), `NOT_FOUND` (404) or `SERVER` (500).

**Conflict from the server (409):** the form stays open, the entered data is kept, a clear message is shown and the list is refreshed.

**UI states:** loading, empty, error with Retry, and form submission (pending, disabled controls, errors). Layout is responsive. Basic accessibility: labelled controls, `role="alert"` for errors, `aria-invalid` / `aria-describedby` on fields, `aria-busy` while loading, focus handling in the dialog (focus returns to the opener), keyboard navigation, `sr-only` text for the slots.

**Structure**

- `src/lib`: types, time, rules, errors. Pure functions, no React, network or `localStorage`. The current time is passed in as a `Clock`, so the rules are testable.
- `src/api`: fetch client and `ApiError` with a `code`. It is the only place the UI talks to the network, so it can be replaced with a real API.
- `src/mocks`: MSW handlers and `localStorage` storage. They reuse the rules from `src/lib`, so the client and the mock server cannot drift apart.
- `src/features/bookings`: UI components. `hooks/` holds one hook per file with its test.
- `src/components`: shared components (shadcn/ui on Radix).
- UI code never imports mocks and never touches `localStorage`.

**Stack:** React 19, Vite, TypeScript (strict), Tailwind CSS, shadcn/ui, TanStack Query, MSW, Vitest + Testing Library, oxlint / oxfmt.

**Tests:** 282 tests in 16 files: rules, time, errors, API client, mock handlers and storage, hooks, and the table, form and dialog components. Logic was written test-first.

## What was not done

- **End-to-end tests.** There are no Playwright tests. The flows are covered only by Vitest and Testing Library in jsdom, not in a real browser.
- **Automated accessibility checks.** No axe or Playwright a11y audit. Accessibility was built in and tested by hand and with Testing Library, but it has not been audited with tooling or with a screen reader.
- **More bug hunting.** I checked the main flows and edge cases but did no systematic exploratory pass. Candidates: time boundaries (09:00 and 18:00), midnight and day rollover while the page is open, the DST switch days, a booking that starts while its edit dialog is open, and behaviour with `localStorage` edited by hand or full.
- **Cross-tab sync.** Bookings live in `localStorage` per browser, and a second tab is not updated until it refetches.
- **Cross-browser and real-device checks.**

## What I would do next

In priority order:

1. Playwright E2E for the main flows: create, edit, delete, a 409 from the server (`!409`), a server error (`!500`) and the past-time rules, with the clock mocked.
2. Automated a11y: `@axe-core/playwright` on each state (list, empty, error, open dialog), then a manual screen reader pass.
3. An exploratory bug pass over the cases listed above, with a regression test for each bug found.
4. Run these checks in CI on every push to `main`.
5. A real backend behind the same `/api/bookings` contract, with server-side time and a time zone for the room. It was not part of the task, so the mock API stays for now.

## Wishlist

Things I would like to add beyond the list above:

- **More keyboard actions.** Select time slots with the keyboard (arrow keys to move between cells, Enter or Space to pick).
- **Select slots with the mouse.** Click or drag across the cells of the table to choose the start and end time, instead of using only the form fields.
- **A fuller AI harness setup if the app grows.** More project skills, subagents, hooks and checks for the AI tooling. The current `CLAUDE.md` and skills are enough for an app of this size.

## Time spent

About 6 hours, a bit over the 4–6 hour guideline. The git history runs from 10:42 to 16:51 on a single day. That time includes the setup, the API and mock layer, the rules, the UI and the tests, the deployment and the AI chat exports. I stopped there, so the items under "What was not done" are left for later.
