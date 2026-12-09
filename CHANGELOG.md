# Changelog

User-visible product changes are recorded here. Internal work appears in `docs/development/WORKLOG.md`.

## 2026-10-10 Production release

### Added

- Journal entries can be dictated in new/edit forms with an explicit microphone action; saved entries open a review in Orbit for person links and proposed profile notes, and approved references appear as clickable people links with an action receipt. The browser speech provider may process audio; the transcript remains an editable draft until saved.
- Optional AI event-form drafting, source-linked post-event Orbit logging, and action-aware reminder handoffs are released. Event drafting stays separately gated; the event-link migration was applied and verified on 2026-10-10. Real-provider and feature-specific desktop/mobile verification remain open.

## 2026-11-13 Production release

### Added

- Projects 2.0: an attention dashboard (due today, overdue, blocked, stalled, recently completed), a six-lane Kanban board with drag, Move-to and quick add, project lifecycle stages with a pipeline view, subtasks, milestones, a project updates feed, and follow-up reminders created from any task. Project delete is verified with feedback, new reminders appear immediately, completed tasks keep a count and a Completed section, and the false empty states on load are gone. Feature record: `docs/features/projects-2.md`.

## Unreleased

### Fixed

- Frodo can log hangouts in Orbit (BUG-109): asked to record a hangout, Frodo claimed people events were read-only and sent Scott to the People UI, even though it could edit the person's profile. The assistant's people-events collection was registered read-only and its prompt said so. Frodo can now create a hangout (or call, text or plan) on a person's Orbit record through the same Orbit API the People UI uses, creating the person first if they are new; an exact duplicate is refused and reported as already logged.
- Workout exercises now say whether they are unilateral or bilateral (BUG-108): a one-arm exercise's weight was indistinguishable from a both-arms weight, so past sets could not be read. Each exercise now has a Sides setting (bilateral, or unilateral with weights per side) in the plan editor and in the live workout's add/edit exercise form; the workout page labels every exercise and shows one-arm weights as "lb/side", including in the set logging form. Totals are unchanged.
- Exercises in a live workout can be edited (BUG-107): an exercise added during a workout was stuck exactly as created, with no way to fix its name, sets, reps or rest. Each exercise card now has an Edit button that reopens the exercise form with its current values; saving updates the workout, and renaming an exercise keeps its logged sets attached.
- Task row buttons no longer spill past the card edge in Safari (BUG-106): on desktop the Done pill crossed the card's right border and the delete × sat outside it, because Safari mis-measured the button group's width; the Done and delete slots now carry a fixed width every browser measures the same way, so all buttons sit inside the card with the Done column still aligned.
- Task and habit row buttons no longer crush on narrow screens (BUG-105): on phones the Schedule / Missed it / Fit it in pills could be squeezed into circles with their labels spilling out; the action buttons now keep their natural pill widths and wrap onto a second line when a card is too narrow.
- Log a hangout no longer blanks the page (BUG-104): opening it in Orbit with the assistant on crashed before the form could appear; it now opens the assistant drawer (or manual entry) normally.
- People pickers can add someone new (BUG-103): in Log a hangout, type a name that is not in Orbit yet and an "Add new person" chip creates and selects them on the spot; the Planner event form's people search offers the same, so a new face at an event no longer blocks logging it.

- Reminder Done button (BUG-102): Done now visibly responds on the first click (saving state, then a done check), and repeat clicks can no longer complete future occurrences of a repeating reminder. Completing a future occurrence is a separate Do early button, and every change to a task is recorded in a History section on the task page, where the most recent change can be reverted (restoring the previous last done and next due). History recording starts once the reminder history database update is run.
- Habits now keep to their schedules (BUG-101): a habit set for Sundays only, or every few days, appears on the Today page and in Reminders only on its days, no longer nags as "overdue" on the days in between, and its streak counts the days it was actually due, so off days cannot break it. Habits created by asking Frodo now keep the schedule you asked for instead of silently becoming daily.
- Journal dictation now recovers visibly if the browser never starts microphone recognition, instead of leaving Save stuck disabled.
- Saving a journal entry now starts the Orbit people/context review automatically when the service is ready; profile changes still require your explicit approval.

### Added

- Every task now has a Copy button (on the task page and in the Projects task panel) that copies a ready-to-paste brief (title, due date, project, description, and the names of any linked documents), made for handing bug tasks to an agent.

- Health has a Sleep tab (BUG-086, built locally, not yet live): log each night with bedtime and wake time and the duration is worked out for you, see last night and your 7-night average at the top, and tap any night to fix or delete it. One entry per night. Goes live once the branch is pushed and the one-time sleep table setup is run.

- Money Overview now shows Scott's four buckets as rings: Groceries, Fun / Entertainment, Gas, and Bills, each with the amount left in the centre and its transactions one tap away. Groceries and Gas join the transaction category list.

- People in Orbit can have a picture now. In Edit basics on any person, Add picture (or paste or drop an image) uploads it, and the picture replaces their initials on their profile and in the People list. Frodo can also set a person's picture from a screenshot you attach in the chat: just ask it to make the screenshot that person's picture. Pictures live in the same private storage as chat screenshots; the person's record keeps only the path. (DR-035)
- Frodo can now add people to Orbit and edit existing people right in the chat (name, how you know them, notes, and saved facts), and confirms what it saved. It no longer sends you to People › Interview me to add someone. (BUG-075)
- A new Ad Formats page (More › Ad Formats, or ⌘K) collects 32 short-form ad formats worth stealing, one card each: how the format works and an example written for the Lift Club, myBackyard, BONSAI, or the websites service. A filter box at the top narrows the cards as you type.
- A new Client Finder page (More › Client Finder, or ⌘K) is the playbook for Harvey, the open-source AI sales agent: what it does in nine steps, an honest verdict on the reel it came from, your ideal customer profile for website clients filled in, the data it collects per prospect, a draft example outreach email, and the guardrails that keep its automatic sending and replies off until you approve a batch.
- The Money Overview now has an Add purchase button on the same row as the period arrows, on the opposite side. Tapping it takes you to the Transactions tab with the usual Log transaction form already open, so a purchase can be logged from the screen you land on. (BUG-078)

### Fixed

- In the Frodo chat, an attached image's preview now clears from the composer as soon as the message is sent, instead of staying there until the reply finishes. If a send is refused before it starts, the attachment is put back so nothing is lost. (BUG-076)
- The search modal (⌘K) no longer jumps back to the top when you move the mouse after scrolling down: the results list now holds its place while you hover, and lower results are reachable again. Keyboard navigation is unchanged. (BUG-077)
- The Money Overview no longer contradicts itself: the Bills card lists only the period's fixed bills (the old spending-envelope rows that always read $0 are gone; envelopes live in the Rings card now), a week that has not started shows its planned amount instead of a rollover that has not happened yet, and the category budget editor calls its amount what it is, per pay period. (BUG-079)
- Planner events now open when you tap them, everywhere: in the Upcoming list, in a day's event list, and as blocks on the day's Schedule timeline (task blocks open the task, as before). Event rows in the day view are short and clean, just the time, title, place, and who is coming; the description, documents, and Edit and Delete sit inside the opened event instead of stretching every row. (BUG-080)
- Linked documents now open inside the app: tapping a file in any Documents list (on an event, a task, a project) brings it up in the viewer modal, PDFs with paging and zoom, images full-size, with an X to close when you are done, instead of opening a new browser tab. Opening a file also marks it read.

### Added

- Events can now carry people from Orbit: pick attendees in the event form (search, tap to add) and a who's-coming indicator shows on the calendar, name chips in the day view and initial dots in the upcoming list. Names always come from Orbit, so renaming someone updates every event at once. Events also gain a Location field, shown in the day view.

### Changed

- The desktop sidebar rail now expands with text labels when you hover or tab into it, and a pin toggle at the bottom of the rail keeps it open; the choice is remembered between visits. (BUG-074)

### Added

- Meal Plan (Health): plan a week of dinners and other meals from your recipes, see what each meal costs from a dated grocery price snapshot, get one aggregated shopping list, and mark the week ready to freeze the numbers. Planning a meal creates its cook task (and prep task when the recipe needs one) and a weekly shopping task; skipping a day on purpose is respected, and an unplanned week raises one reminder that clears itself once the week is filled. "Log as eaten" writes the meal into the Food Log. Money shows the same week with its grocery budget, planned grocery spend, and logged grocery spending kept separate. Its database migrations were applied on 2026-10-23.

### Changed

- The admin app has a new frame (Muse-UI rewrite, Phases 0 and 1, built locally and not yet deployed): a slim icon rail replaces the wide sidebar on desktop (Today in the brand mark, Plan, Tasks, Money, Health, People pinned, Search, and a More popover for the other sections), a bottom bar with a More sheet replaces the drawer on phones, Settings opens as a dialog from the rail menu, and a slide-in detail panel (starting with a Status view) is the shell's new detail surface. All type is now DM Sans with DM Mono for numbers and labels; the serif display face is gone. Every page keeps its interior, routes, and data.

### Added

- Bin: a new holding space at /admin/bin where you can drop text excerpts, documents, and links from any computer; Muse picks each space up and turns it into finished work, or saves it as life context when you mark it Context. Its database migration was applied on 2026-10-23.

- Frodo screenshots can be explicitly saved to the private Documents library with their chat context, then reopened from a safe in-app file link; temporary attachments remain temporary unless selected.
- Frodo can now search safe planner and Brain shelves in parallel with source-labelled results, use bounded rich data filters, and ask for the actual occurrences inside a reminder/event date range.
- Health now has a durable Exercises library with logged-set history, derived heaviest and estimated-strength personal records, exact weight-times-reps goals, and clearly labelled estimated goal progress. Its additive database migration was applied on 2026-10-23.
- Live workouts now show the six completed sessions behind each weight recommendation, including confidence and a plain-language reason.
- People / Orbit now has a locally implemented conversational journal with person/date clarification, source-backed memory updates, saved receipts, pending-entry history, and conflict-aware undo. Hosted release awaits its separate database migration and live-provider validation.
- Journal create and edit now include Unicode-aware live character/word counts and a resumable active-writing timer with pause, reset, idle pause, and draft recovery.
- Journal AI cleanup is available only through an authenticated, server-enabled, default-off Anthropic connector; it uses explicit confirmation, a before/after comparison, accept/undo controls, and truthful saved provenance.
- Analytics is now a top-level private workspace with Overview, Activity History, AI Usage, truthful stored-record ranges, safe filters, and honest partial-source notices.
- Forward activity and page-use tracking now has privacy-safe owner-scoped schema and client behavior ready for a separately approved database migration.
- Planner day details now include a complete hourly schedule: side-by-side on desktop and behind a Details/Schedule switch on mobile.
- Overlapping commitments remain readable in separate lanes, and all-day or anytime items appear above the hourly rail.
- The compact Planner schedule shows 8:00 AM–midnight together; today instead opens at the beginning of the current hour.
- Today now includes a detailed hourly schedule with real events, all-day or anytime items, overlap handling, current-time context, and a direct link to the full Planner.
- Development sessions now have a permanent sanitized transcript, machine-readable manifest, and supervisor-ready summary under `docs/sessions/`.

### Changed

- Griphook is now named Banker across chat, assistant prompts, settings, and activity labels. Existing IDs and saved conversations are unchanged.
- Removed the unused Research page and command entry; saved research records remain intact and legacy links fall back to Mission Control.
- Shared assistant instructions now distinguish incomplete retrieval from empty results and require evidence-backed completion reports; global search includes per-collection coverage and warnings.
- Frodo can read relevant excerpts from an uploaded PDF, DOCX or TXT document and cite their page, paragraph or line. Reading is limited to the authenticated owner's upload and returns explicit errors for unsupported/scanned files or extraction limits.

- Workout progression now uses up to six completed sessions, gradual rep improvement, two top-range confirmations before a one-step increase, optional RPE as a brake, personal training-gap confidence, and a one-step recovery response after two poor sessions.
- Mission Control now opens on Brain and retains Brain, Inbox, and Research; the unused Agents page and duplicate Usage tab are gone.
- The retired Bug Tracker surface, dashboard pulse, assistant tools, suggestions, and Library entry are removed without changing its old rows or private storage bucket.
- Planner's day modal now uses a calmer card hierarchy, clearer date and schedule titles, grouped navigation, and larger mobile header controls.
- Today now opens with a thin Priority/Agenda/Money brief, followed by Schedule beside Up next, KPI and Frodo beside Habits, and Spending beside This week. Dense desktop lists scroll within their cards, while mobile uses a compact brief rail and the same priority in a natural single-column flow.
- Frodo now uses a safe-area full-screen sheet through 900 px, opens restored history at the newest message, keeps only the conversation scrolling, contains wide tables/code, and preserves the desktop dock above that breakpoint.
- Frodo and Command Center history now loads and saves under the authenticated owner with ordered writes, fail-closed hydration, account-transition isolation, and retryable loading errors.
- Settings now clears the current account's Frodo, Command Center, and Griphook conversations through one coordinated action, while reporting partial failures and preserving unowned quarantined backups.
- Griphook history is now owner-bound, synchronizes safely across Money-page remounts, and cannot race an active turn against Clear.

### Fixed

- Admin pages now recover once from a stale or interrupted JavaScript chunk fetch instead of leaving the app on a module-import error; genuine page errors still remain visible.
- Frodo no longer misses recurring planner occurrences in date-specific questions; recurring multi-day events now repeat their whole span correctly.
- Explicit weights in AI workout requests now populate the editable starting-weight field instead of being stranded in an exercise note.
- Orbit keeps original journal input separate from event Notes; successful undo closes the log window with a brief confirmation. History is available through Entries rather than cluttering the composer.
- Paginated Journal lists now report the visible count as `N of M` until every loaded entry is shown.
- Saved Frodo images now renew expired private preview links once and provide an accessible retry fallback instead of remaining broken.
- Similar People events stay separate by default; attendee lists merge only after explicit same-occasion intent.
- Production deployment now stays within Vercel's serverless-function limit while preserving the public Kiwi shared-tasks endpoint; the redesigned Today dashboard and Frodo reliability updates are live.
- Chat screenshots can survive reload through private signed previews, still reach Frodo when staging fails, reject undecodable HEIC honestly, move into canonical bug evidence when claimed, and clean up only after the durable session is cleared.
- Frodo's task claims require a successful current-turn reminders query; Life › Habits knowledge now comes from one shared tested contract.
- Bug logging now checks canonical open reports before creating, fails closed when lookup fails, merges duplicate evidence safely, and rolls back partial copies/rows on failure.
- Lazy-load recovery, HTML-response diagnostics, service-worker navigation fallback, and generated screenshot storage keys now have deterministic regressions.
- Agent tool calls now save accepted turns and balanced per-action checkpoints before further side effects, refresh account authorization before every model request, and keep successful replies visible when only terminal persistence needs retry.
- Generic Frodo memory demonstrations now avoid volunteering access, location, health, financial, relationship, identity, legal, and private-schedule details.

## 2026-11-26

### Changed

- Tasks & reminders is grouped by when work lands: "Due today" holds today's habits and today's tasks together, and "Coming up" holds everything dated later. Habit rows carry a small "Habit" tag so they never read as tasks.

### Added

- Sleep shows as a line chart: a Sleep card on the Today page (last night plus the last 14 nights) and a Trend chart on the Sleep tab.

### Fixed

- The "Attach document" picker on tasks and other items now searches your Documents as well as Brain notes, so a filed document can be linked where it belongs.
- Done buttons on Tasks & reminders line up in one column on every row.
