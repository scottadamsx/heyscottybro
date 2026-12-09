# BUG-109 — Frodo refuses to log hangouts in Orbit ("people events are read-only for me")

## The problem (Scott, 2026-12-09)

Scott told Frodo about hanging out with his friend Uzair the night before and asked
it to create an event in Orbit so Uzair is added and the hangout recorded. Frodo
replied:

> "People events are read-only for me — hangouts are logged through the app's People
> UI (the 'Add Hangout' button on Uzair's Orbit profile). You'd need to pop that in
> yourself, sorry about that!"

Frodo did update Uzair's profile notes in the same turn, so it can write people —
it believes hangouts specifically are closed to it. Scott's instruction: find the
issue and fix it.

## Root cause

The same mechanism as BUG-075 (DR-034), one collection over:

1. `src/api/aiLibrary.js` registers `people_events` under "Read-only shelves" with
   `load` only — no `create`. `libraryCreate` therefore answers every create with
   `{ error: "people_events is read-only" }`, and `catalogPromptBlock()` tags the
   collection `[read-only]` in the prompt-baked catalog.
2. `src/api/aiTiers.js` (the PEOPLE bullet) states it outright: `"people_events"
   (hangouts and plans) is read-only for you.` Frodo's refusal is nearly a quote.
3. The posture was deliberate: DR-034 kept `people_events` read-only on the theory
   that "hangout logging already has its own Journal–Orbit flow". That flow is
   Orbit's internal interview/journal AI, not a path Frodo (the heyscottybro chat
   assistant) can use. For Frodo the carve-out is a dead end, and Scott's
   2026-12-09 instruction supersedes it for hangout creation.

The write path itself already exists and is trusted: the People UI's LogModal
saves a hangout as `PUT /api/orbit/events/:id` with the signed-in session, and
Orbit's server validates the document (`validateEvent`) and refuses exact
duplicates (same date, kind and set of people) and unknown person ids. The
Library's `people` writes (DR-034) already call that same API from `peopleApi`;
`people_events` simply never got its `create`.

## Contract

- `create_item` on `people_events` logs a hangout (or call, text, plan, …) in
  Orbit through Orbit's own API — the exact request the People UI's LogModal
  makes (`PUT /api/orbit/events/<newId("e")>`). No direct writes to the
  `orbit_events` rows, no changes under `orbit/`.
- Fields: `date` (required, real YYYY-MM-DD), `people` (required on create: an
  array of person ids from the `people` collection — reads keep showing names,
  writes take ids, exactly as Orbit's own documents store them), `kind` (one of
  Orbit's occasion kinds, default `Hangout`), `title` (defaults to the kind),
  `status` (`done` | `planned` | `skipped`; defaults to `planned` for a future
  date, else `done`; a future date can never be `done` — Orbit refuses it),
  `notes`.
- A person who is not in Orbit yet is created first through the existing
  `people` create (DR-034), then their returned id goes into the event. Unknown
  person ids are refused by Orbit's server and surface as the tool error.
- An exact duplicate (same date, kind and people) is refused by Orbit and
  surfaces as the tool error; Frodo must report it as already logged, never
  force it (no `allowDuplicate` on the agent path).
- Create only. `people_events` update and delete stay closed; every other
  Frodo permission is unchanged.
- Frodo's system prompt and the collection description stop claiming read-only
  and describe the log-a-hangout flow, including create-the-person-first.

## Pseudocode

```
peopleCore.js (pure, tested):
  PERSON_EVENT_KINDS = Orbit KINDS ids
  buildNewPersonEventDoc(data, todayStr):
    data must be an object
    date must be a real YYYY-MM-DD            else throw
    people must be a non-empty array of non-empty id strings   else throw
    kind = data.kind || "Hangout"; must be a known kind         else throw
    status = data.status || (date > todayStr ? "planned" : "done")
    status must be done|planned|skipped; "done" + future date   -> throw (Orbit's rule)
    return { date, kind, title: trim(data.title) || kind,
             people: deduped ids, updates: {}, notes: trim(data.notes) || "", status }
  flattenPersonEventDoc(id, doc, namesById): the row loadPeopleEvents returns today

peopleApi.js:
  createPersonEvent(data):
    doc = buildNewPersonEventDoc(data, toDateStr(new Date()))
    out = orbitRequest("PUT", "/events/" + newId("e"), doc)   // Orbit validates + dedupes
    return flattenPersonEventDoc(id, out.value || doc, names from allDocs("orbit_people"))
  loadPeopleEvents: flatten via flattenPersonEventDoc (no behaviour change)

aiLibrary.js: people_events gains create: createPersonEvent; date required;
  people becomes { type: "array", required: true }; kind becomes the
  PERSON_EVENT_KINDS enum; description rewritten (see Contract).

aiTiers.js: PEOPLE bullet — replace the read-only sentence with the
  log-a-hangout instructions.
```

## Steps

- [x] Diagnosis (this doc)
- [x] peopleCore builder + flatten, with unit tests
- [x] peopleApi createPersonEvent; loadPeopleEvents refactored onto the flatten helper
- [x] aiLibrary people_events create + fields + description
- [x] aiTiers PEOPLE bullet rewrite
- [x] Records: BUGS.md BUG-109, WORKLOG, CHANGELOG, ledger DR-036, CLAUDE.md People paragraph
- [x] npm test, lint, production build
- [x] Commit as Scott Adams, push main (ab69126). Deployment confirmation:
  the production build of this commit carries the fix (markers below); the
  served-chunk check on the live site and the signed-in Frodo test remain
  with the parent job (this environment has no signed-in browser, and the
  text fetcher is refused by the app's bot protection).

## Validation

- Unit: peopleCore tests cover the builder (defaults, future-date status,
  done-in-future refusal, unknown kind, missing/empty people, bad date,
  title defaulting, id de-duplication) and the flatten (names joined, status
  default).
- Contract: the built document is run through Orbit's own `validateEvent` in
  the test, so the agent's doc shape is pinned to what Orbit's server accepts.
- Live: after deploy, the served production chunks are checked for the new
  prompt text and the absence of the read-only claim. A signed-in Frodo
  throwaway test (create a test person + hangout, verify, delete both) needs
  the signed-in browser and runs from the main session; it is not claimed here
  until it has run there.
- Run here (2026-12-09): peopleCore 13/13, full `npm test` chain exit 0,
  ESLint clean on touched files, production build passes. The built bundle
  contains "Hangouts are yours to log too" (aiTiers chunk) and the new
  `people_events` description ("log new ones with create_item"), and no
  "read-only for you" / "hangouts and plans" text anywhere. Commit ab69126
  pushed to origin/main (Vercel deploys production from main). Not verified
  here: the live served chunks and the signed-in Frodo end-to-end test —
  both need the main session's browser.
