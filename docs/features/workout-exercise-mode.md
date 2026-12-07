# BUG-108 — A workout exercise never says unilateral or bilateral

## The problem (Scott, 2026-12-07)

> "There's a bug where it doesn't say if the workout is unilateral or bilateral. I got confused because I do seated rows unilaterally and also bilaterally so I didn't know what the weight was supposed to be."

A logged weight on a one-arm exercise is meaningless without knowing whether it is
per side or the total. Nothing in the workout UI records or shows the mode, so the
same exercise name ("Seated Row") silently mixes both meanings in history.

## Contract

- Every exercise in a plan or a session carries a mode: `bilateral` (default) or
  `unilateral`. It lives on the exercise record itself (the schema-1 JSON list that
  plans and sessions already store), normalized by `cleanExercises` exactly like
  `barbell`: only `unilateral` is stored; absence means bilateral. No database
  migration, no change to stored sets.
- The exercise form (Add exercise, Edit exercise, and the plan editor) gains a
  Sides control beside the Barbell row: Bilateral / Unilateral, with the hint that
  a unilateral weight is per side. Because plans carry the mode, it flows into
  every future session started from the plan.
- The live/finished workout page shows the mode on every exercise card:
  "Bilateral" or "Unilateral · per side" in the target line; a unilateral
  suggestion, log-button hint, logged set row, last-time line and progression
  history all render the weight as `lb/side`. The log/edit set modal's weight
  stepper is labelled "Weight (per side)" with an `lb/side` suffix for a
  unilateral exercise.
- The Workouts tab plan card appends `/side` to a unilateral exercise's target
  weight, the same ambiguity in miniature.
- Volume math does NOT change. Every total in the app (session page, Health tab,
  insights, analytics) is `weightLb × reps` computed from sets alone, and sets
  carry no mode; a unilateral set's reps already mean "reps done" as logged.
  Doubling only unilateral volume would rewrite the meaning of every total and
  break comparison with all history for zero stored-data benefit. The bug is
  ambiguity, not arithmetic: the fix is that the weight is now labelled per side
  everywhere it appears. e1RM and progression suggestions likewise keep using the
  logged (per-side) weight, which is the correct input for a one-arm lift.

## Non-goals

- No remove-exercise control, no Test Curl cleanup, no rest-timer rename change
  (the BUG-107 leftovers stay untouched).
- No per-set mode, no mode on the name-keyed exercise library goals (a name can
  legitimately be done both ways; the mode belongs to the workout's exercise).
- No change to any stored set, total, or history figure.

## Pseudocode

```
cleanExercises(list):
  for each exercise: if mode == "unilateral", keep mode: "unilateral" on the row
  (anything else is bilateral and stores nothing, like a non-barbell exercise)

exerciseMode(ex) -> "unilateral" if ex.mode == "unilateral" else "bilateral"   (pure, tested)

workout page, per exercise card:
  target line += mode == unilateral ? "Unilateral · per side" : "Bilateral"
  suggestion / log hint / set rows / last time / history modal:
    weight text = mode == unilateral ? "{w} lb/side" : "{w} lb"

log set modal:
  if the exercise is unilateral: weight stepper label "Weight (per side)", suffix "lb/side"
```

## Steps

- [x] Inspect session page, modals, API normalization, volume sites.
- [x] `cleanExercises` keeps `mode`; `exerciseMode` helper + tests in overload.
- [x] Sides control in the exercise forms (session add/edit and plan editor).
- [x] Mode label and per-side weight text on the workout page; log-set modal label.
- [x] Plan card `/side` on the Workouts tab.
- [x] Lint, full tests, build. (overload 20/20, npm test exit 0, ESLint clean, build passes.)
- [x] Commit as Scott Adams, push main (296233e). Deploy confirmed on production: the served WorkoutSessionPage chunk contains "Unilateral · per side" / "Bilateral" / "lb/side", the shared health chunk contains the Sides select and "Weight (per side)", the healthApi chunk contains the `unilateral` normalization, and the HealthPage chunk contains the plan-card `/side`. Interactive verification (open a workout, switch an exercise to unilateral, log a per-side test set, confirm totals, remove the test data, 390px check) still needs a live-browser pass and is handed to the parent job.
- [x] BUGS.md, WORKLOG.md, CHANGELOG.md, this document's validation record.

## Approval

Scott reported the bug directly on 2026-12-07 and the fix was dispatched the same
day with the scope above (mode on the exercise, switchable mid-workout, per-side
labels, volume decision delegated to the implementer with the least-data-change
rule). That dispatch is the approval for this contract.
