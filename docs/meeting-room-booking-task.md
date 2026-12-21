# Meeting Room Booking Interface

## Task

Implement an interface for booking a meeting room during the working day.

**Working day:** 09:00–18:00.

The user should be able to:

- select a date;
- view existing bookings for the selected date;
- select a start and end time;
- create a booking;
- edit a booking;
- delete a booking.

Display format is up to you: a list, a timeline, a slot grid, or a day calendar.

## Business Rules

1. Start and end times must be within the working day.
2. `start < end`.
3. Minimum duration is 30 minutes.
4. Maximum duration is 2 hours.
5. Bookings must not overlap.
   - Touching boundaries is not a conflict: `10:00–11:00` and `11:00–12:00` is allowed.
6. Past time cannot be booked.
   - For today's date, past slots are unavailable.
   - For past dates, creating a booking is unavailable.
7. When editing, the current booking must not conflict with itself.
8. The server may return a conflict even if the UI considered the slot free.
   - This is expected behavior, not a bug.
   - The UI must handle it correctly: show a clear message, refresh the booking list, and not lose the data entered by the user.

## What We Want to See

- Careful handling of business logic and validation.
- Correct UI states: loading, empty state, error, form submission.
- Handling of server errors, including conflicts.
- Separation of the API layer and the UI.
- Readable TypeScript and a clear code structure.
- Responsiveness and basic accessibility.

Design is not evaluated as artistic work — engineering rigor is what's evaluated.

## Stack

- React / Next.js / Vue.js.
- TypeScript — required.
- Styles, state management, forms — your choice.
- UI libraries and icons may be used.

A real backend, authentication, database, and integrations are not needed.
If you need a server, implement a mock API (MSW, Route Handlers, in-memory store, etc.).
The network layer must be separated from the UI and easily replaceable with a real API.

### Approximate contract

```
GET    /api/bookings?date=YYYY-MM-DD
POST   /api/bookings
PATCH  /api/bookings/:id
DELETE /api/bookings/:id
```

```ts
type Booking = {
  id: string;
  date: string;  // YYYY-MM-DD
  start: string; // HH:mm
  end: string;   // HH:mm
  title?: string;
};
```

The server validates the business rules and can return a conflict (`409`).

## Timebox

Guideline: 4–6 hours.

If you don't finish in time, stop and describe in the README what you would complete next and what your priorities were.

## What to Submit

- A link to the repository.
- A README: how to run it, what was done, what wasn't done, how long it took.
- A link to a deployed demo (Vercel, Netlify, etc.).
- The chat conversation with AI in `.md` format.

If anything seems ambiguous, ask questions. That's better than silent guesswork.
