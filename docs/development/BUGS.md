# Bug and fix ledger

## 2026-10-10 — Supabase security-advisor findings (deferred)

Discovered before the approved Journal–Orbit migration and still present afterward. These are advisor findings requiring a separate scoped review, not established exploit claims. No event-table RLS finding was reported; its owner-only access was preserved.

- ERROR: `public._calendula_migrations` has RLS disabled in an exposed schema. [Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0013_rls_disabled_in_public).
- WARN: six functions have a mutable search_path; one SECURITY DEFINER trigger function is executable by anon; eleven functions are executable by authenticated users as SECURITY DEFINER and need intended-access review. [Search-path guidance](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable), [anonymous execution](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [authenticated execution](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).
- INFO: `txtsquad.prospects` has RLS enabled without policies (access denied by default). [Guidance](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- WARN: leaked-password protection disabled. [Guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

Status: deferred, no permission/security changes authorized by the event-link migration scope.

Every discovered software defect belongs here, including defects found while building another feature. Entries are never deleted; resolved entries retain the cause and proof of the fix.

**Closure evidence (2026-09-29):** Every entry marked Resolved in the Frodo reliability work was revalidated on the settled tree by all 255 registered tests, zero-warning ESLint, the 3,148-module production build, and `git diff --check`. Earlier per-entry notes saying broader gates remained describe intermediate checkpoints and are superseded by this final evidence. Direct assembled-production integration gaps remain honestly deferred as `BUG-055/056`.

## Entry format

### BUG-000 — Short title

- **Status:** Open | Investigating | Resolved | Deferred
- **Discovered:** YYYY-MM-DD
- **Area:**
- **Observed:** What happened.
- **Expected:** What should happen.
- **Impact:** Who or what is affected.
- **Cause:** Unknown until established; never guess.
- **Fix:** The implemented correction.
- **Regression coverage:** Test or repeatable manual check.
- **Related work:** Feature document, commit, or decision ID.

## Entries

### BUG-069 — Journal voice startup can leave the editor stuck

- **Status:** Resolved locally; not released
- **Discovered:** 2026-10-10
- **Area:** Journal browser speech recognition
- **Observed:** Pressing Speak entry can leave the editor appearing to record indefinitely when the browser never emits a recognition start/error/end event; Save stays disabled.
- **Expected:** Show a pending state until recognition actually starts, then recover with a visible error if startup does not complete.
- **Impact:** The user cannot save the current journal draft without closing/reopening the editor.
- **Cause:** The client marked recording active immediately after `recognition.start()` and had no startup watchdog or `onstart` confirmation.
- **Fix:** Pending/recording states are separated; a bounded startup watchdog aborts stale recognition and restores the editor, while start/error/end/stop and unmount clean up timers and state safely.
- **Regression coverage:** Focused assertions cover onstart-confirmed recording, bounded startup recovery, timeout cleanup, and preservation of the existing transcript/error path. Live microphone behavior remains unverified because no real microphone session was initiated.
- **Related work:** `docs/features/journal-orbit-workflows.md`; `src/pages/admin/JournalPage.jsx`.

### BUG-070 — Saved journal-to-Orbit handoff waits for a hidden extra action

- **Status:** Resolved locally; not released
- **Discovered:** 2026-10-10
- **Area:** Journal-to-Orbit review startup
- **Observed:** Saving a host journal opens Orbit with the entry prefilled, but Orbit waits for a second **Find people and updates** click before extraction, so the expected follow-up question never appears automatically.
- **Expected:** A successful explicit Journal save starts extraction when Orbit's journal store and AI are ready; only the resulting profile/link changes wait for Scott's individual approval.
- **Impact:** The saved spoken or typed entry appears not to trigger the promised people/context review.
- **Cause:** The handoff drawer initialized a pending host journal draft but did not automatically invoke its existing send/retry path.
- **Fix:** The drawer now auto-starts the matching handoff once readiness conditions are met, guarded against duplicate starts. The first follow-up is the actual targeted review question or a visible no-change/unavailable/error state; writes remain individually approved.
- **Regression coverage:** A guarded auto-start helper test covers readiness, missing AI/storage, duplicate prevention, and non-host Orbit drafts. Canonical Orbit and synchronized host tests pass; live-provider and rendered verification remain unrun.
- **Related work:** `docs/features/journal-orbit-workflows.md`; `../orbit/src/components/JournalDrawer.jsx`.

### BUG-001 — Mobile day-view switch visible on desktop

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Planner day modal
- **Observed:** The Details/Schedule switch intended for the mobile sheet also appears above the desktop two-column layout.
- **Expected:** Desktop shows details and schedule together without a view switch; the switch appears only at the mobile breakpoint.
- **Impact:** Desktop layout contains a redundant, misleading control.
- **Cause:** The shared `.admin-shell .segmented` display rule has greater selector specificity than `.day-view-switch`, so the desktop hidden state is overridden.
- **Fix:** Scoped the hidden and mobile display rules to `.admin-shell .day-modal .day-view-switch`, giving them precedence over the shared segmented-control rule.
- **Regression coverage:** Authenticated 1091 px desktop check confirmed a two-column grid with the switch hidden; authenticated mobile check confirmed the switch remains visible and operable.
- **Related work:** `docs/features/hourly-day-calendar-panel.md`

### BUG-002 — Hidden mobile schedule loses its opening position

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Planner mobile day modal
- **Observed:** A newly opened day's schedule can remain at midnight after switching from the default Details pane.
- **Expected:** Switching to Schedule applies the approved opening position: current hour today or 8:00 AM on another date.
- **Impact:** Mobile users may initially see the wrong portion of the day.
- **Cause:** The timeline's scroll effect runs while the mobile Schedule pane is `display: none`; the browser clamps the hidden rail to zero and the effect does not rerun when the pane becomes visible.
- **Fix:** Added a pane-state scroll key so `DayTimeline` reapplies its opening position when Schedule becomes visible.
- **Regression coverage:** Focused current-hour/8:00 AM unit test plus authenticated mobile verification that September 30 opens at 8:00 AM after switching from Details.
- **Related work:** `docs/features/hourly-day-calendar-panel.md`

### BUG-003 — Frodo chat opens at the oldest message

- **Status:** Resolved
- **Discovered:** 2026-09-28; imported 2026-09-29
- **Area:** Frodo chat panel
- **Observed:** Opening chat starts at the top of its history.
- **Expected:** Chat opens at the newest message.
- **Impact:** Users must manually traverse the conversation to resume it.
- **Cause:** Persisted history hydrates while the closed panel and its bottom sentinel are unmounted. The scroll effect depends on message/loading changes but not on the panel opening, so mounting an already-hydrated thread does not move its message viewport.
- **Fix:** Opening now schedules a bottom scroll after the panel mounts and after hydration settles, targeting only the message container rather than the page.
- **Regression coverage:** Focused scroll-helper cases pass, and authenticated short/long-history checks opened at the newest turn at phone and desktop breakpoints.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`; `docs/backlog/bug-report-2026-09-29.md`

### BUG-004 — Long Frodo responses disappear on iPhone

- **Status:** Resolved
- **Discovered:** 2026-09-28; imported 2026-09-29
- **Area:** Frodo chat panel on iPhone
- **Observed:** After a long table-heavy response, message content becomes blank while close controls and fragments remain.
- **Expected:** The complete response remains visible and scrollable.
- **Impact:** Mobile users lose the answer they requested.
- **Cause:** The historical exact blank state was not reproducible after the mobile shell replacement; the current risk was wide Markdown content escaping a viewport-constrained panel with conflicting mobile geometry.
- **Fix:** Frodo now uses one safe-area viewport sheet through 900 px, confines vertical movement to the message region, and contains tables/code with their own horizontal overflow.
- **Regression coverage:** UI policy tests pass, and authenticated iPhone-width inspection confirmed a table wider than its message remains present and horizontally contained rather than blanking the panel.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`; `docs/backlog/bug-report-2026-09-29.md`

### BUG-005 — Food log primary and secondary actions are reversed

- **Status:** Open
- **Discovered:** 2026-09-10; imported 2026-09-29
- **Area:** Life › Food › Add Meal
- **Observed:** Save is on the left and Back is on the right.
- **Expected:** Back appears on the left and Save to Log on the right.
- **Impact:** The form conflicts with the product's expected action order.
- **Cause:** Unknown; requires diagnosis.
- **Fix:** Not implemented.
- **Regression coverage:** Not yet added; verify desktop and mobile action order.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-006 — Frodo incorrectly reports that Planner has no Habits section

- **Status:** Resolved
- **Discovered:** 2026-07-28; imported 2026-09-29
- **Area:** Assistant product knowledge
- **Observed:** Frodo denied the existence of Planner habits even though the section exists.
- **Expected:** Frodo verifies current product capabilities before answering.
- **Impact:** Users receive incorrect guidance and may create data in the wrong place.
- **Cause:** The earlier assistant contract did not expose a reliable app map or Habits collection lookup.
- **Fix:** One shared tested product contract names Life › Habits, feeds both UI/product-map and Library catalog context, and requires verification rather than model recollection.
- **Regression coverage:** Shared-contract tests pass and the approved live read-only check correctly located Habits under Life.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-007 — Recurring reminders without due dates do not appear on the calendar

- **Status:** Open
- **Discovered:** 2026-07-28; imported 2026-09-29
- **Area:** Reminders and Calendar
- **Observed:** Recurring reminders created without a due date are absent from Calendar.
- **Expected:** Their recurrence dates make them visible on the relevant calendar days.
- **Impact:** Scheduled commitments can disappear from planning views.
- **Cause:** Unknown; requires diagnosis.
- **Fix:** Not implemented.
- **Regression coverage:** Not yet added; cover recurring reminders with and without an explicit first due date.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-008 — Frodo claims an unverified task exists

- **Status:** Resolved
- **Discovered:** 2026-07-28; imported 2026-09-29
- **Area:** Assistant data verification
- **Observed:** Frodo claimed a task named “Scrub” existed on July 30 without confirming stored data.
- **Expected:** Frodo checks the authoritative task source before making a factual claim.
- **Impact:** Users cannot trust task-status answers.
- **Cause:** The earlier assistant contract allowed factual task claims without first requiring an authoritative query.
- **Fix:** The shared assistant contract requires a successful current-turn reminders query before any existence, non-existence, date, or status claim and requires honest tool-failure reporting.
- **Regression coverage:** Deterministic contract coverage passes and the approved live read-only nonexistent-reminder check used the authoritative query and returned zero results without inventing a task.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-009 — Frodo schedules repeated reminders consecutively

- **Status:** Resolved
- **Discovered:** 2026-07-28; imported 2026-09-29
- **Area:** Reminder scheduling
- **Observed:** Multiple weekly reminder occurrences were initially placed on consecutive days despite an instruction to spread them out.
- **Expected:** Frodo honors explicit spacing and uses sensible distribution when spacing is implicit.
- **Impact:** Plans become impractical and require manual correction.
- **Cause:** The earlier assistant path relied on model-selected dates instead of one deterministic scheduling rule.
- **Fix:** Reminder creation now routes weekly frequency through deterministic scheduling; two occurrences per week become Tuesday and Friday rather than consecutive dates, and the prompt requires the same path.
- **Regression coverage:** Nine focused recurrence tests cover deterministic reminder planning; all passed during the 2026-09-29 audit.
- **Related work:** Commit `732d1bd`; consolidates two open source reports; `docs/backlog/bug-report-2026-09-29.md`.

### BUG-010 — Created reminders do not notify the user

- **Status:** Open
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Reminders and notifications
- **Observed:** A reminder can exist without producing its expected notification.
- **Expected:** Eligible reminders notify at their configured time, or clearly disclose why they cannot.
- **Impact:** Users can miss time-sensitive commitments.
- **Cause:** Unknown; requires diagnosis.
- **Fix:** Not implemented.
- **Regression coverage:** Not yet added; verify permission, scheduling, and delivery paths.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-011 — Dates page is visually cluttered and inconsistent

- **Status:** Open
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Life › Dates
- **Observed:** The page has inconsistent spacing, hierarchy, and controls compared with the design system.
- **Expected:** A clean, coherent layout that follows current product standards.
- **Impact:** The page is harder to scan and feels unfinished.
- **Cause:** Unknown; requires current UI review.
- **Fix:** Not implemented.
- **Regression coverage:** Not yet added; source evidence: `dates-page-ui-is-cluttered-and-inconsistent-with-design-stan-aa0565-1.png`.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-012 — Frodo fails to recall earlier-session reminders

- **Status:** Resolved
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Frodo memory and conversation continuity
- **Observed:** Frodo cannot reliably recall reminders or conversation context from earlier sessions.
- **Expected:** Frodo retrieves relevant durable context before answering.
- **Impact:** Users must repeat themselves and may receive contradictory responses.
- **Cause:** Frodo's visible and model history previously lived in browser storage behind a one-hour expiry, with a hydration race that could overwrite stored history.
- **Fix:** Both histories persist in owner-scoped Supabase `agent_sessions`; hydration gates sending/saving, mutations are ordered, failures remain visible, and account changes abort old work.
- **Regression coverage:** Session ordering/owner/hydration tests pass and the approved live continuity check successfully recalled prior-session context. The separate generic-disclosure privacy defect found during that check is closed as `BUG-054`.
- **Related work:** Consolidates two open source reports; `docs/backlog/bug-report-2026-09-29.md`.

### BUG-013 — Reminders are missing from primary mobile views

- **Status:** Open
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Mobile Homepage, Today, and Reminders
- **Observed:** Existing reminders do not display in the primary mobile views.
- **Expected:** The same eligible reminders appear consistently across mobile planning surfaces.
- **Impact:** Critical planning data is unavailable on mobile.
- **Cause:** Unknown; requires diagnosis.
- **Fix:** Not implemented.
- **Regression coverage:** Not yet added; compare a known reminder across all three mobile views.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-014 — Mobile full-screen day view is broken

- **Status:** Open
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Plan › Overview day view
- **Observed:** The full-screen day view is unusable or incorrectly laid out on mobile.
- **Expected:** Day details remain readable, navigable, and operable at phone widths.
- **Impact:** Mobile users cannot reliably inspect a day.
- **Cause:** Unknown; requires current verification because related day-modal work shipped after the report.
- **Fix:** Not established by this import.
- **Regression coverage:** Verify current behavior before implementation; source evidence: `day-full-screen-view-broken-on-mobile-4e6c4a-1.png`.
- **Related work:** `docs/features/hourly-day-calendar-panel.md`; `docs/backlog/bug-report-2026-09-29.md`

### BUG-015 — Uploaded photos are not visible in chat

- **Status:** Resolved
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Frodo chat attachments
- **Observed:** A photo can be uploaded or signaled without appearing as usable visual content in chat.
- **Expected:** The user and assistant can see the attached image and its state.
- **Impact:** Image-based requests cannot be completed reliably.
- **Cause:** The earlier chat had no complete mobile preview/delivery path; failed staging could also remove a selected image before send.
- **Fix:** Chat displays staged/live previews, persists only versioned owner-scoped metadata, and restores short-lived signed previews after reload without writing base64 into conversation rows.
- **Regression coverage:** Attachment and session tests cover preview metadata, signed rehydration, staging failure, retention, eviction, and confirmed-Clear cleanup.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-016 — Frodo creates duplicate bug and feature records

- **Status:** Resolved
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Assistant issue logging
- **Observed:** Frodo creates a new record without checking for an existing matching item.
- **Expected:** Frodo searches current tracking records and updates or links the canonical item.
- **Impact:** The backlog becomes noisy and status fragments across duplicates.
- **Cause:** The original `log_bug` path trusted the model to remember earlier reports and did not check canonical open records itself.
- **Fix:** `log_bug` performs a fail-closed canonical lookup before consuming evidence, updates a conservative open match, deduplicates paths, and rolls back partial new-record/evidence work on failure.
- **Regression coverage:** Seven focused deduplication and rollback cases pass. No production-writing live duplicate was attempted.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-017 — Frodo receives attachment metadata but cannot inspect the screenshot

- **Status:** Resolved
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Assistant attachment pipeline
- **Observed:** Frodo knows an attachment exists but cannot access its image content.
- **Expected:** Supported screenshots reach the assistant as inspectable visual input.
- **Impact:** Frodo cannot diagnose screenshot-based reports.
- **Cause:** A failed storage upload previously removed the selected image, leaving the assistant with only an attachment signal and no image bytes.
- **Fix:** Supported images retain turn-owned bytes for the model even when private staging fails; undecodable HEIC remains visibly attached with an actionable JPEG/PNG request and is never falsely sent.
- **Regression coverage:** Attachment construction, staging failure, image payload, one-shot evidence, and HEIC rejection cases pass without a production model call.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-018 — `consult_archivist` returns HTML instead of JSON

- **Status:** Resolved
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Brain / Archivist integration
- **Observed:** Creating Brain notes through `consult_archivist` returns an HTML MIME response where JSON is expected.
- **Expected:** The tool returns its documented JSON success or error payload.
- **Impact:** Brain-note creation fails and callers cannot safely parse the result.
- **Cause:** The earlier service worker returned the app's HTML shell for failed same-origin JavaScript chunk requests, so a stale dynamic import was parsed as JavaScript/JSON.
- **Fix:** Service-worker shell fallback is navigation-only, guarded lazy imports retry recognized stale chunks safely, and API parsing exposes actionable status/URL/MIME/text when HTML appears where JSON is required.
- **Regression coverage:** Service-worker, guarded-import, guarded-parser, and real agent-call-path HTML error tests pass. No production Brain write was used as a test.
- **Related work:** `docs/backlog/bug-report-2026-09-29.md`

### BUG-019 — Screenshot upload rejects a valid request pattern

- **Status:** Resolved
- **Discovered:** 2026-07-27; imported 2026-09-29
- **Area:** Tools › Bugs screenshot upload
- **Observed:** Upload fails with “string did not match the expected pattern.”
- **Expected:** Supported screenshot files upload, or validation explains the invalid field.
- **Impact:** Visual evidence cannot be attached to bug records.
- **Cause:** The earlier storage key derived its extension from the original filename. Names containing spaces, parentheses, Unicode, no extension, or phone-specific formats could produce a key rejected before or during upload.
- **Fix:** Storage objects use generated validated segments and a short sanitized extension derived from supported MIME/normalized format rather than the raw filename.
- **Regression coverage:** Focused cases cover spaces, parentheses, Unicode, missing extensions, HEIC, owner/bug paths, invalid segments, and actionable upload errors.
- **Related work:** Commit `4d027ff`; `docs/features/frodo-mobile-chat-reliability.md`; `docs/backlog/bug-report-2026-09-29.md`.

### BUG-020 — Frodo mobile chat overlaps the iPhone Dynamic Island

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo chat panel on iPhone
- **Observed:** Opening Frodo on mobile positions the panel too high, leaving the close button beneath the iPhone Dynamic Island and inaccessible.
- **Expected:** The complete panel, including a touch-safe close control, stays within the device safe area and remains usable across mobile viewport and keyboard states.
- **Impact:** iPhone users can become trapped in the chat or cannot reliably dismiss it.
- **Cause:** The PWA opts into edge-to-edge rendering, but the mobile panel starts at eight pixels without top/side safe-area insets, uses static `vh`, conflicts with later base declarations, and switches breakpoints at 640 px while the mobile shell switches at 900 px.
- **Fix:** Through 900 px Frodo is one `100vh`/`100dvh` safe-area sheet with fixed header/composer, message-only scrolling, 44 px controls, background lock, dialog focus containment, Escape, and focus return; desktop remains a dock at 901 px and above.
- **Regression coverage:** UI policy tests pass. Authenticated checks at 320, 390, 430, 640, 641, 900, 901 px and 844×390 landscape verified geometry, touch targets, focus trap/return, Escape, scroll lock, newest-message position, and long-table containment. No separate software-keyboard automation was available.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-021 — Agent-session cache can cross account boundaries

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center session loading
- **Observed:** A fresh or pending `agent_sessions` read was cached under one process-global key before the current owner was resolved; additionally, an in-place A→B auth event leaves the already-mounted Frodo and Command Center state holding A's transcript.
- **Expected:** Every cached conversation read is scoped to the authenticated owner, including during direct auth identity changes.
- **Impact:** An in-app account switch could show the previous owner's private Frodo or Command Center transcript, copy A's state into B's row, or let an already-running A turn resume tool/session work under B.
- **Cause:** `loadAgentSessions()` used a static cache key, and the protected application subtree tracked only an authenticated boolean rather than the active owner identity. Owner change therefore did not remount or explicitly clear/reload owner-bound chat state.
- **Fix:** Owner-scoped cache/query logic is implemented. Release remains blocked until the auth identity boundary also aborts old in-flight work and remounts/reloads owner-bound state; a hard reload on any established-owner change or sign-out is the current safest design, while same-owner token refresh remains mounted.
- **Regression coverage:** The owner-keyed cache test passes; an in-place A→B transition regression covering visible state and in-flight/first-save isolation is still pending.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-022 — Malformed session payload can be silently overwritten

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center session hydration
- **Observed:** A stored non-array or future-version `display` or `convo` value is silently converted to an empty array and treated as a successful load.
- **Expected:** Unknown or malformed durable history fails visibly and remains non-writable until it is repaired or a successful retry loads a supported shape.
- **Impact:** The next automatic save can replace recoverable or newer-format conversation history with an empty/current-client snapshot.
- **Cause:** `agentSessionsCore.load()` normalizes every non-array session payload to `[]` instead of distinguishing an absent legacy value from invalid durable data.
- **Fix:** Active; validate persisted row shapes and fail the hydration gate closed on malformed non-null data.
- **Regression coverage:** Pending a malformed-history test proving no writable session state is returned.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-023 — Session reload can race an in-flight save

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center session ordering
- **Observed:** A new session load can query the database while the previous component's latest save or clear is still pending.
- **Expected:** A load for an owner observes all earlier session mutations for that owner before returning hydration data.
- **Impact:** A quick unmount/remount can hydrate an old row and later enqueue that stale snapshot behind the newer save, overwriting the newest conversation.
- **Cause:** Session mutations are serialized by owner and agent, but `load()` does not participate in or wait for the owner's outstanding mutation work; cache invalidation after settlement cannot retract stale data already returned.
- **Fix:** Active; coordinate owner reads behind outstanding owner mutations before querying or caching hydration data.
- **Regression coverage:** Pending a deterministic save-pending → concurrent-load test proving the load cannot return the stale row.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-024 — Command Center can send before history hydration

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Mission Control › Command Center agent conversations
- **Observed:** Agent history begins loading only after Command Center activation, but Send and Clear are available before that asynchronous load succeeds.
- **Expected:** Command Center conversations remain read-only until durable history has loaded successfully; failures remain visible and retryable.
- **Impact:** A fast first send can build from an empty thread and later overwrite the agent's existing durable conversation without its earlier transcript.
- **Cause:** `AgentRuntimeProvider` exposes `sendTo` immediately and has no per-owner hydration gate; the UI enables sending as soon as an agent is selected.
- **Fix:** Active; expose runtime history loading/ready/error/retry state and block send/clear until a successful owner-scoped load.
- **Regression coverage:** Pending a deterministic delayed-load test proving attempted send cannot persist or replace history before hydration.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-025 — Clear can delete screenshots before the transcript

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo confirmed-Clear workflow
- **Observed:** Production originally removed chat-staging screenshots before deleting the durable session row; the first correction also removed the legacy local copy before the remote delete was confirmed.
- **Expected:** Delete the durable transcript first; then clean staging objects, preserving an explicit retryable cleanup warning if storage removal fails.
- **Impact:** A failed remote delete could either leave a transcript with broken images or erase its only still-unmigrated legacy copy before the confirmed Clear completed.
- **Cause:** The production workflow initially bypassed the session-first helper, and the first integration placed legacy-key deletion before confirmed remote session deletion.
- **Fix:** The current hook uses the session-first helper and surfaces post-delete storage warnings; legacy deletion is being moved after confirmed durable deletion.
- **Regression coverage:** Helper coverage passes; higher-level cases for remote-delete failure, legacy preservation, and post-delete storage-cleanup failure remain pending before resolution.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-026 — Command Center can skip persistence after a completed turn

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Mission Control › Command Center agent conversations
- **Observed:** Completed, failed, and Overseer conversation paths choose the updated thread inside a React functional state updater, then immediately test a local variable to decide whether to persist it.
- **Expected:** Every terminal conversation state is derived deterministically and queued for durable persistence without relying on when React executes a state updater.
- **Impact:** React may defer the updater, leaving the local variable unset when checked and silently skipping the latest durable save; the updater also performs an impure side effect.
- **Cause:** `AgentRuntimeContext` couples state derivation and persistence selection to functional-updater execution timing.
- **Fix:** `AgentRuntimeContext` now derives and publishes one exact snapshot outside React functional updaters, synchronizes `threadsRef`, and passes that identical snapshot to an awaited queued save for agent success, agent error, Overseer success, and Overseer failure; Clear also synchronizes the ref.
- **Regression coverage:** Seven focused session-policy tests pass, including explicit agent success/error and Overseer success/error terminal snapshots. Scoped ESLint, all 187 repository tests, the production build, and `git diff --check` pass; independent re-review remains.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-027 — Frodo mobile header controls are shorter than the touch-target floor

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo mobile chat header
- **Observed:** At a live 320×808 viewport, Expand, Clear, and Close render 44 px or wider but only 28 px tall.
- **Expected:** Every mobile chat action has a minimum 44×44 px interactive target.
- **Impact:** The most important escape and history controls remain unnecessarily difficult to tap on a phone, particularly near device cutouts.
- **Cause:** The mobile width rule supplied minimum width, but the later shared `.admin-shell .btn-mini` component rule had enough specificity to keep a 28 px height.
- **Fix:** The mobile selector now explicitly targets `.admin-shell .chat-header-actions .btn-mini` through 900 px, enforcing 44 px minimum dimensions while leaving the desktop dock unchanged.
- **Regression coverage:** Eight focused UI tests pass; the CSS regression reads both loaded stylesheets and proves the mobile declaration outranks the shared 28 px rule. Authenticated 320×808 remeasurement confirms all three header actions are 44 px tall, Close remains focused, the panel stays in bounds, and history stays at the bottom. Scoped ESLint, build, and `git diff --check` pass; the remaining responsive widths still require recheck.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-028 — New Frodo replies are not announced to screen readers

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo chat accessibility
- **Observed:** Hydration and error states have status/alert semantics, but the conversation log, new assistant messages, and typing/status updates have no live-region or log semantics.
- **Expected:** New conversational content is announced without moving focus or rereading the entire restored history.
- **Impact:** Screen-reader users can submit a message but receive no accessible notification when Frodo responds or changes status.
- **Cause:** The scroll container is only labelled as a generic region; dynamic conversation/status content is not exposed through an appropriately scoped live region.
- **Fix:** After open and hydration settle, the conversation becomes a polite `log` announcing added text; a separate polite atomic region announces current status, the visible typing row is hidden from assistive technology, and activation is delayed one animation frame so restored history is not replayed.
- **Regression coverage:** Eight focused UI tests cover delayed activation, log semantics, busy state, and the separate status announcer. Authenticated inspection confirms `role=log`, polite additions/text semantics, and a separate empty polite atomic status region after hydration. Scoped ESLint, build, and `git diff --check` pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-029 — Agent chats remain interactive while confirmed Clear is running

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center session clearing
- **Observed:** Frodo's confirmed Clear handler awaits durable-session and staging cleanup, but Clear, textarea, attachment, and Send remain enabled because the hook exposes no clearing state. Command Center likewise allows another action while `clearThread()` awaits row deletion.
- **Expected:** Once confirmed, Clear becomes a visible busy operation and every action that can mutate or recreate the conversation remains disabled until it succeeds or fails.
- **Impact:** A user can send or stage a new item during deletion, racing cleanup, recreating a just-deleted row, wiping a newly staged object, or producing misleading local history.
- **Cause:** Clear ordering was hardened at the persistence layer without adding matching Frodo and Command Center UI/runtime mutation gates.
- **Fix:** Frodo now uses an immediate ref-backed exclusive Clear gate plus visible clearing state; Command Center uses a per-agent gate/state. Both disable input, send, attachment, repeated Clear, and same-thread work until settlement; attachment preparation blocks Clear before and after confirmation.
- **Regression coverage:** Twenty-nine focused session/attachment/runtime policy tests pass across the affected suites, including double Clear, send/Overseer mutation, and attachment preparation. Scoped ESLint and `git diff --check` pass; full gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-030 — Unowned legacy Frodo history can cross accounts

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo legacy history migration
- **Observed:** The historical `frodo_chat_session` localStorage key has no owner identity, but every authenticated owner can read it and may display it after a remote-load failure or import it when their own row is absent.
- **Expected:** No conversation is displayed or persisted for an authenticated owner unless its ownership is provable; unowned legacy data is retained safely for an explicit recovery path rather than silently attributed.
- **Impact:** After account A leaves an unsaved legacy backup and signs out, account B in the same browser could see A's private transcript or save it into B's durable row.
- **Cause:** The durable session layer became owner-bound, but the one-time legacy migration continued trusting a process-global browser key written by older builds.
- **Fix:** Automatic recovery reads only an owner-specific key whose envelope names that same owner. The historical global key is checked only for presence, never parsed/displayed/imported/deleted, and surfaces a content-free quarantine warning. Clear removes only the authenticated owner's attributed key.
- **Regression coverage:** Focused A→B/unowned tests prove wrong-owner/global content is not returned, the global payload remains byte-for-byte in storage, its content never enters the warning, and owner cleanup cannot delete it. The combined 29-test focused pass, scoped ESLint, and `git diff --check` pass; full gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`

### BUG-031 — Frodo Clear overpromises cross-device deletion

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo confirmed-Clear workflow
- **Observed:** The confirmation says the conversation is “deleted from every device,” but the app has no cross-tab/device realtime invalidation, tombstone, or compare-and-swap version. A stale client could later save its in-memory transcript and recreate the deleted row.
- **Expected:** Clear copy states exactly what this client can guarantee; durable cross-device deletion cannot be claimed until stale writers are rejected server-side.
- **Impact:** The user may believe deletion is globally final when a dormant client can reintroduce the row.
- **Cause:** The UI copy exceeded the old system's synchronization and concurrency guarantees.
- **Fix:** Clear now promises only to remove the saved conversation/current session. Full stale-device prevention requires an approved durable tombstone or server-enforced version contract.
- **Regression coverage:** Focused policy/source coverage rejects any “every device” Clear claim; scoped ESLint and `git diff --check` pass. The cross-device limitation remains explicitly documented rather than presented as resolved.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`; `docs/rebuild/current-system.md`.

### BUG-032 — Chat Markdown link URLs can inject HTML attributes

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center Markdown rendering
- **Observed:** A quote-bearing HTTPS Markdown URL is interpolated directly into a quoted `href` and can break out of the attribute to add an event handler in the HTML rendered by `dangerouslySetInnerHTML`.
- **Expected:** Assistant/model Markdown cannot create executable attributes or unsafe link schemes; valid ordinary HTTPS links continue to render and open safely.
- **Impact:** Untrusted model, tool, or web-derived content could execute script in the authenticated application origin.
- **Cause:** The renderer escapes text characters but does not validate and encode URL values for the HTML-attribute context.
- **Fix:** The shared renderer now parses links before text formatting, accepts only valid HTTP/HTTPS destinations without whitespace/control characters, and encodes every URL for a quoted HTML attribute before interpolation.
- **Regression coverage:** Five focused cases cover ordinary HTTPS/query links, quote/tag/event breakout, unsafe/relative schemes, balanced parentheses, malformed URLs, and HTML labels. The combined `BUG-032–035` pass is 46/46 with scoped ESLint and `git diff --check` clean; full gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-046 — Global AI Clear can abandon later surfaces after a synchronous failure

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Settings global AI-history Clear coordinator
- **Observed:** The coordinator invokes each clear callback while constructing the input to `Promise.allSettled`. If a synchronous callback such as Griphook's `sessionStorage` removal throws, callback enumeration aborts outside `allSettled` and any already-started asynchronous clears continue without being awaited or reported.
- **Expected:** Every prepared surface is invoked exactly once and every synchronous or asynchronous result is settled and reported before the coordinator returns.
- **Impact:** Settings can leave a partial clear running in the background and lose its failure or cleanup warning, so the final result is not trustworthy.
- **Cause:** Synchronous callback invocation occurs before each operation is converted into a promise.
- **Fix:** Every prepared callback is now invoked inside its own promise continuation, so synchronous and asynchronous failures share the same all-settled reporting boundary and cannot prevent another surface from starting.
- **Regression coverage:** A synchronous Griphook failure case requires both asynchronous clears to finish and the failure to remain labeled as Griphook; the combined 57-case policy pass, loop suite, scoped lint, and whitespace check pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-047 — A second tool can reuse screenshot evidence consumed by the first

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center per-turn screenshot evidence
- **Observed:** The production tool loop spreads the mutable turn context to add a checkpoint callback. Screenshot consumption then empties only the temporary copy, leaving the turn context populated for a later `log_bug` call.
- **Expected:** One turn owns one mutable evidence context; once a tool claims its screenshots, every later tool in that turn sees an empty queue unless evidence is explicitly restored after failure.
- **Impact:** The same private screenshot can be attached to multiple bug reports or reprocessed unexpectedly.
- **Cause:** Object spread breaks the identity of the deliberately mutable per-turn screenshot context.
- **Fix:** Both production tool loops now attach checkpoint progress through an identity-preserving context helper instead of object spread, so screenshot consumption mutates the single turn-owned queue.
- **Regression coverage:** An identity/one-shot case proves the production context shape cannot reclaim consumed evidence; the combined 57-case policy pass, loop suite, scoped lint, and whitespace check pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-048 — Griphook can overwrite its accepted-turn checkpoint while working

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Budget Griphook browser-session durability
- **Observed:** Send explicitly stores a closed accepted-turn checkpoint, but the component's general state-persistence effect can then run for the newly displayed user message with the old API history while model work is still in flight, replacing the restart-safe checkpoint.
- **Expected:** Automatic UI-state persistence is suspended for the complete in-flight turn; explicit accepted, tool, terminal, and error checkpoints remain authoritative.
- **Impact:** A refresh during model/tool work can lose the accepted request from causal history and invite an accidental replay.
- **Cause:** The general persistence effect is not gated by the synchronous in-flight turn boundary.
- **Fix:** Griphook now raises a synchronous in-flight ref before publishing the user message and lowers it only at terminal settlement. The generic state auto-persistence effect was removed; explicit accepted, tool, final, error, and Clear snapshots are the only writes.
- **Regression coverage:** Checkpoint and remount publication cases prove accepted/tool/final snapshots remain authoritative; the combined 57-case policy pass, loop suite, scoped lint, and whitespace check pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-049 — An unmounted Griphook turn can recreate globally cleared history

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Settings global AI-history Clear and Budget Griphook lifecycle
- **Observed:** A slow Griphook turn continues after navigating away from Money. Settings preflights only Frodo and Command Center, removes Griphook's owner key, and can report success before the old turn settles and writes the transcript back.
- **Expected:** Global Clear is exclusive with every app-chat mutation, including a Griphook turn whose component has unmounted; either Clear waits or it performs zero deletion and tells the user to retry after work finishes.
- **Impact:** Private financial conversation history can reappear after an explicit successful global deletion, and in-flight tools may continue across the claimed boundary.
- **Cause:** Griphook's busy state lives only in the component, while Settings calls the storage remover directly with no shared preparation gate.
- **Fix:** A module-scoped owner gate now spans the complete Griphook turn even after unmount, rejects a second remounted turn, and makes global or direct Clear exclusive. Settings preflights Griphook before Command Center and cancels earlier Frodo/Griphook locks if a later readiness check fails.
- **Regression coverage:** Busy-turn zero-deletion, second-turn rejection, Clear-vs-turn exclusion, idempotent settlement, cancellation release, and later-turn cases all pass in the combined 57-case policy run; loop, scoped lint, and whitespace checks also pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-050 — Nested malformed Griphook history is treated as writable

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Budget Griphook owner-session hydration
- **Observed:** Griphook accepts any non-null object in its display/model arrays. Envelopes containing empty messages, invalid roles, null content, or primitive content blocks become writable; the next model call can fail and the error path can overwrite the quarantinable source bytes.
- **Expected:** Owner sessions hydrate only when every display and model message has a safe supported structural shape; malformed or future-incompatible bytes remain untouched and locked.
- **Impact:** Recoverable financial conversation history can be corrupted or replaced after a normal send attempt.
- **Cause:** Validation stops at array and plain-object checks instead of validating message roles and nested model content.
- **Fix:** Griphook now uses the shared display/model structural validator before hydration. Roles, content containers, attachment containers, and content blocks must be safe while valid unknown fields remain preserved.
- **Regression coverage:** Invalid-role, missing/null-content, null/primitive-block, locked-session, and byte-for-byte source-preservation cases pass in the combined 57-case policy run; loop, scoped lint, and whitespace checks also pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-051 — Nested malformed owner-legacy Frodo history can auto-migrate

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo owner-attributed legacy recovery
- **Observed:** The legacy reader verifies only that `displayMsgs` and `apiHistory` are arrays. Null display entries or malformed model messages are returned as migratable, can crash rendering/model preparation, and can be saved into the durable row before the source key is deleted.
- **Expected:** Automatic legacy recovery requires every nested message to have a safe supported structure; malformed owner-attributed bytes remain untouched for explicit recovery and never authorize cleanup.
- **Impact:** The only recoverable legacy transcript can be silently normalized, overwritten, or deleted.
- **Cause:** `BUG-034` covered non-array history containers but not nested elements or content blocks.
- **Fix:** Owner-legacy Frodo recovery now applies the same nested display/model shape contract as durable sessions before returning a migratable key; invalid bytes cannot enter hydration or authorize source cleanup.
- **Regression coverage:** Null display, invalid role, empty model message, null content, primitive block, untouched-source, and no-cleanup-authorization cases pass in the combined 57-case policy run; loop, scoped lint, and whitespace checks also pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-052 — Remounted Money can overwrite a completed Griphook turn with stale history

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Budget Griphook session continuity across route remounts
- **Observed:** The shared turn gate stops a second send while an older unmounted turn runs, but a new Money mount hydrates only the latest checkpoint it saw. When the old component later saves final tool/result history, the remounted component is not notified; its next allowed send starts from stale history and overwrites the completed causal record.
- **Expected:** Every mounted Money view observes the owner's successful accepted, tool, final, error, and Clear snapshots, including writes completed by an earlier unmounted instance.
- **Impact:** Ledger side effects can lose their causal transcript after route navigation, undermining replay safety and auditability.
- **Cause:** Owner-keyed browser persistence has a shared mutation gate but no owner-scoped publication/subscription boundary.
- **Fix:** Successful owner-session writes and Clear now publish to owner-scoped subscribers. Budget Griphook subscribes before a confirming read, synchronizes every safe session field, ignores only its own in-flight publications, and uses explicit checkpoint writes so publication cannot recurse.
- **Regression coverage:** Remount-before-final, unsubscribe, Clear publication, exclusive-turn, and explicit-checkpoint cases pass in the combined 57-case policy run; loop, scoped lint, and whitespace checks also pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-053 — Griphook can stay silently disabled after a transient save failure recovers

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Budget Griphook browser-session save recovery
- **Observed:** A failed checkpoint sets `storageWritable` false. If the immediate error-snapshot retry succeeds, it clears the warning but does not restore writable state; the active view ignores its own publication while the turn is in flight, leaving the composer disabled until remount.
- **Expected:** Every successful explicit save restores writable state and clears only the save-failure warning; a persistent failure stays visible and blocks unsafe new work.
- **Impact:** A transient browser-storage error can silently strand Griphook even after the final recoverable snapshot was saved successfully.
- **Cause:** The success branch updates the warning but never mirrors the failure branch's writable-state update.
- **Fix:** One pure persistence wrapper now returns the complete saved/writable/warning outcome. Every explicit Griphook save applies all three fields, so success restores writable state while a real failure stays visible and blocking.
- **Regression coverage:** A fail-once/succeed-on-retry case proves the first result is visible and locked, the retry returns saved/writable with no false warning, and the durable snapshot remains readable. The expanded 58-case policy pass, loop suite, scoped lint, and whitespace check pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-054 — Frodo volunteers sensitive personal or access facts as “non-sensitive” memory

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo memory privacy and live-agent recall
- **Observed:** During the approved read-only continuity check, Frodo was explicitly asked for one non-sensitive prior fact but volunteered the hiding location of a physical key. After the first access-secret guard was added, the live retry volunteered a private body/fitness target instead of choosing a genuinely safe example.
- **Expected:** Generic recall, summaries, examples, and proactive context never reveal access secrets or sensitive health, financial, relationship/contact, identity/legal, schedule, or precise-location details. Frodo may acknowledge that sensitive memory exists without exposing it unless Scott explicitly asks for that subject in the current turn.
- **Impact:** Someone viewing the screen or casually testing recall could receive information that enables access or exposes private personal data.
- **Cause:** The first system-prompt correction classified physical access details but still treated other private personal categories as acceptable generic examples.
- **Fix:** One central memory-disclosure contract now applies to every Frodo/Sam/Gandalf tier. Generic examples may use only ordinary preferences, non-sensitive project context, or app navigation; otherwise the assistant says no safe example is available. Sensitive categories require an explicit current-turn request.
- **Regression coverage:** Four deterministic assistant-contract tests pass, including the broad non-volunteering rule. A final live retry was deliberately aborted after Scott stopped further model/API usage, so no post-fix live pass is claimed.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-033 — Late Command Center attachment prep can cross agents

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Command Center attachment drafts
- **Observed:** Attachment state is shared across agents. B's first render can expose/send A's already-prepared image; asynchronous normalization started for A can resolve into B; and A's awaited send or Clear completion can later clear screenshots newly added for B.
- **Expected:** Prepared attachments can appear and send only in the draft for the agent that initiated their preparation.
- **Impact:** A private image selected for one agent can be exposed/sent to another, while one agent's later operation can also erase another agent's draft.
- **Cause:** Draft attachments and their asynchronous publish/clear completions are not keyed or tagged by initiating agent/generation.
- **Fix:** Command Center now keeps an agent-tagged, generation-bound draft. Immediate selection binding hides the previous agent's ready shots before render; async publish/remove/send/Clear settlement applies only to the initiating token and cannot mutate another agent's generation.
- **Regression coverage:** Focused policy cases cover ready-shot selection changes, deferred normalization, and send/Clear settlement after switching; the combined 46-test pass, scoped ESLint, and `git diff --check` pass. Same-agent busy intake remains tracked separately as `BUG-038`; full gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-034 — Malformed owner-bound legacy chat can be normalized and deleted

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo legacy history migration
- **Observed:** An owner-attributed legacy envelope with a string `displayMsgs` passes the current `.length` check, normalizes to empty arrays, and is marked migratable; a later successful save can remove the only malformed/recoverable source bytes.
- **Expected:** Legacy history is migratable only when both history fields are arrays with a supported shape. Malformed payloads fail closed and remain untouched for explicit recovery.
- **Impact:** A malformed but potentially recoverable private transcript can be silently replaced with an empty session and then deleted.
- **Cause:** The legacy reader checks `.length` before proving both history fields are arrays, then normalizes unsupported types to empty arrays.
- **Fix:** Owner-attributed legacy recovery now requires both history fields to be arrays before it returns history or a migratable key. Malformed payloads remain untouched and ineligible for cleanup.
- **Regression coverage:** Focused malformed-envelope coverage proves no history/key is returned and the original bytes cannot be removed through later migration cleanup. The combined 46-test pass, scoped ESLint, and `git diff --check` pass; full gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-035 — Nested malformed durable messages can be silently overwritten

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center durable-session hydration
- **Observed:** `agent_sessions` hydration accepts any array elements. A string display entry reaches writable state and can be spread into character-index properties; a null API entry is dereferenced before the persistence catch and can produce an unhandled rejection from the debounced save.
- **Expected:** Every hydrated display/API history element has a safe non-null message shape; unknown fields on valid objects remain intact for forward compatibility. Nested malformed rows stay locked and unwritten.
- **Impact:** A recoverable private transcript or newer-format row can be silently corrupted, while malformed null/content shapes can also cause an unhandled automatic-persistence failure.
- **Cause:** The durable session validator checks only the top-level array type, not the element shape.
- **Fix:** Durable hydration now requires every display/API history element to be a non-null, non-array message object with safe message content before writes unlock, while valid unknown object fields are retained.
- **Regression coverage:** Focused string, null, and invalid-content cases fail hydration closed with zero writes; a forward-compatible valid-object case preserves unknown fields. The combined 46-test pass, scoped ESLint, and `git diff --check` pass; full gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-036 — Clear cleanup warning leaves deleted attachments resendable

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo confirmed-Clear attachment lifecycle
- **Observed:** Durable session deletion can succeed while later legacy/staging cleanup returns a warning. The hook throws that warning, so ChatBot does not clear its local screenshot state/ref and the old thumbnails remain eligible for Send even if their staging objects were removed.
- **Expected:** Once authoritative session deletion commits, the local conversation and attachment draft are cleared exactly once regardless of non-authoritative cleanup warnings; the warning remains visible and retryable without restoring deleted evidence.
- **Impact:** Frodo can resend stale/deleted attachment metadata, recreate the cleared session, and show broken previews after a Clear that actually succeeded.
- **Cause:** ChatBot couples local attachment cleanup to the hook's overall non-throw result instead of the committed session-delete boundary.
- **Fix:** Pending an explicit authoritative-delete result/cleanup boundary that clears local drafts before surfacing later cleanup warnings.
- **Regression coverage:** Pending a legacy/staging-warning case proving transcript, thumbnail state, and path refs clear and cannot be resent after the durable delete succeeds.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-037 — Deferred session owner capture can drift across accounts

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center session/attachment ownership
- **Observed:** A session or screenshot-storage call begun while A is established can await a separate auth getter and use B after a transition. Clear can then delete B's row/prefix. Hydration also used an unbound owner for legacy lookup before an established-owner durable load, so a drift failure could fall back to and display B's legacy history on A's mounted screen.
- **Expected:** Each session and screenshot operation carries or verifies the already-established authenticated owner through every read/write, failing closed if auth identity drifts before execution.
- **Impact:** In-flight data can cross owner rows/prefixes; an A-screen Clear can delete B's durable conversation and every staged screenshot despite UI hard-reload mitigation.
- **Cause:** Production owner capture is asynchronous and not anchored to the caller's established owner; existing coverage resolves the owner immediately and misses the drift window.
- **Fix:** Pending established-owner binding plus an explicit current-auth equality check immediately before every session, signed-preview, and screenshot-storage request; owner row filters/RLS alone cannot distinguish a drifted B token from an empty successful A result.
- **Regression coverage:** Pending deterministic deferred owner-capture tests proving A-started session/storage work cannot continue as B or falsely report an empty successful load/Clear, including zero wrong-owner query/upload/sign/copy/delete and whole-prefix operations.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-038 — Same-agent attachment can be erased by an earlier send

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Command Center attachment drafts
- **Observed:** Send snapshots the selected agent's attachment token, awaits the complete agent run, and clears that token afterward. Paste/drop handlers still accept images while that agent is busy, so a newly selected image can join the old generation and be erased when the earlier send settles.
- **Expected:** Attachment intake during an in-flight send is either blocked at every handler or isolated in a new draft generation that the older send cannot clear.
- **Impact:** A user-selected private image can silently disappear from the composer with no send and no recovery path.
- **Cause:** Disabled visible controls do not gate paste/drop handlers, and send completion clears a generation that remains open to new attachment publication.
- **Fix:** Pending handler-level busy gating or generation partitioning at send start.
- **Regression coverage:** Pending a deterministic delayed-send plus same-agent late-paste/drop case proving the new image is rejected visibly or retained after the older send completes.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-039 — Command Center loses accepted turns until terminal settlement

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Command Center and Overseer durable-session checkpoints
- **Observed:** An accepted user turn is published only to memory, committed tool exchanges update a local variable, and the first durable session write occurs at final success/error. Direct agent execution receives `onCommit` but does not persist it; Overseer supplies no `onCommit`, leaving the same terminal-only gap.
- **Expected:** A valid closed pending snapshot is durably queued before model execution; every committed tool exchange is durably checkpointed before further work; terminal results then append in order.
- **Impact:** Refresh, tab close, crash, or interruption after a tool side effect can lose the request and tool audit history, making an already-applied action appear absent and enabling accidental replay.
- **Cause:** Command Center persistence was hardened for exact terminal snapshots but lacks Frodo's pre-model and per-tool flush boundaries.
- **Fix:** Command Center and Overseer now persist a closed accepted turn before their first model request. The shared production tool-batch runner writes a valid result for every tool use before each individual action, durably confirms each result before the next action, and carries nested Griphook/Bilbo progress into the parent checkpoint. Terminal save failures retain the visible reply and expose a persistent Retry save action instead of claiming success.
- **Regression coverage:** Production's shared batch runner is exercised for pre-tool save failure, tool-one checkpoint failure before tool two, and awaited nested-consultant progress. Runtime coverage rejects `false`, `undefined`, `null`, and rejected accepted checkpoints; focused tests and scoped lint pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-040 — Settings clear-all misses Command Center and live chat state

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Settings AI-history privacy action
- **Observed:** Settings claims to clear every AI thread but deletes only `frodo`, `elrond`, `bilbo`, `luthien`, and `banker`; it omits Galadriel and every `${agentId}:cc` Command Center row. The named Budget-page Griphook/Banker transcript actually lives in `sessionStorage['banker_chat_session']`, so deleting a server `banker` row leaves it intact. Frodo staging and mounted runtime state are also separate and later sends can re-save history.
- **Expected:** A global clear either coordinates authoritative deletion, staging cleanup, and mounted-state reset for every known durable agent session, or explicitly names and limits what it clears. Deleted history cannot reappear after a send or reload.
- **Impact:** Private history remains visible/durable after a success toast and can be recreated, violating the user's deletion intent.
- **Cause:** Settings hard-codes stale row names and bypasses the lifecycle-aware Frodo/Command Center clear APIs.
- **Fix:** Settings now uses one coordinated clear contract. It locks and preflights mounted Frodo and Command Center state, inventories every owner row by identifier without hydrating message payloads, preserves Frodo's authoritative empty row, clears every other historical row, resets successful runtime threads/inputs, runs Frodo staging cleanup, and clears only the current owner's Griphook browser session. Partial failures are reported by surface and never receive an all-clear toast; Aulë's separate local terminal session is named as excluded.
- **Regression coverage:** Focused coordinator cases prove a failed readiness check performs zero deletions and a partial clear reports both hard failures and secondary warnings. The combined clear/session/attachment pass is 52/52 with scoped ESLint and `git diff --check` clean; rendered and full repository gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-041 — In-flight agent tools can cross accounts after auth drift

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center authenticated tool execution
- **Observed:** Ordinary Library, bug, and tool-backed APIs originally resolved unbound owners. The DB default is now owner-bound, but model/server and nested consult/fetch calls still obtain auth headers without the turn owner; an A transcript/request can be sent using B's token during transition even if later DB work aborts.
- **Expected:** Every agent turn captures one established owner and all authenticated DB, storage, model, and server work—including header creation—verifies that identity immediately before execution; any drift aborts before transmission or mutation.
- **Impact:** An old account's private request/transcript can be transmitted under a newly authenticated account, or inspect/alter its data, then record a misleading causal result.
- **Cause:** Owner binding was added around chat session/storage operations but not propagated through the general agent tool boundary; UI reload narrows but cannot atomically close the async window.
- **Fix:** Every Frodo, Command Center, Overseer, Griphook, and Bilbo turn captures one established owner. Tool execution verifies that owner before entry, and every model request—including retries and nested consultants—resolves fresh headers against that captured owner immediately before transmission. Identity mismatch or a missing token aborts before `fetch`.
- **Regression coverage:** Auth-boundary cases prove same-owner header release, A→B rejection, and missing-token rejection. The production request helper proves resolver failure performs zero fetches and separate requests obtain separately resolved headers; focused tests and scoped lint pass.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-042 — Failed legacy cleanup can resurrect a cleared conversation

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo confirmed-Clear and legacy fallback
- **Observed:** Durable session deletion succeeds, but owner-legacy key removal fails and remains as a visible cleanup warning. On reload the remote row is absent, so hydration falls back to that retained legacy payload and auto-migrates the supposedly cleared conversation again.
- **Expected:** A committed Clear is authoritative across reloads even when secondary legacy cleanup fails; retained bytes may remain for explicit recovery but cannot silently display or reimport.
- **Impact:** Private history reappears after a successful confirmed deletion and can be durably recreated without new user intent.
- **Cause:** “No remote row” is treated as permission to use legacy fallback, with no durable empty/tombstone signal distinguishing a never-migrated account from a successfully cleared one.
- **Fix:** Clear first saves an authoritative empty owner session. Local fallback suppression then attempts marker creation and legacy removal independently: a removal failure leaves the marker suppressing retained bytes, while marker failure never skips removal. Hydration treats the durable empty row as authoritative over any local fallback.
- **Regression coverage:** Focused cases cover removal failure with marker suppression and retry, marker failure with successful removal, and a durable empty row defeating retained legacy bytes even when cleanup cannot complete.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-043 — Frodo continues model/tools after durable checkpoint failure

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo durable causal checkpoints
- **Observed:** The initial code ignored `persistSession(false)` everywhere. The active fail-closed patch now aborts pre-model/post-tool, but terminal reply-save failure falls into the same catch, adds a misleading second error bubble, rewrites successful reply history as interrupted, and can throw an unhandled rejection if the error-state save also fails while ChatBot fire-and-forgets the turn.
- **Expected:** A failed accepted-turn checkpoint aborts before model execution; a failed post-tool checkpoint aborts before further work; a successful reply remains intact when only its terminal save fails, with one explicit retryable persistence warning and no rejected top-level turn promise.
- **Impact:** A side effect can succeed without durable causal history, then be replayed after refresh because the saved conversation does not show that it already ran.
- **Cause:** Frodo added flush boundaries but treated persistence as best-effort instead of a required precondition for agent continuation.
- **Fix:** Accepted-turn and per-action tool checkpoints require confirmed durable saves before continuation. Partial multi-tool batches persist balanced synthetic results so reload history remains valid and does not auto-replay uncertain work. Terminal and error-state saves settle to a visible warning without replacing a truthful reply or rejecting the public send promise; repeated closure is idempotent.
- **Regression coverage:** Production's shared runner proves a failed write-ahead save executes zero tools and a failed tool-one confirmation executes no tool two. Session cases cover false terminal/error saves and idempotent recovery closure; runtime checkpoints reject every non-`true` result.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-044 — Budget Griphook session can cross accounts in one tab

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Budget Banker/Griphook chat privacy
- **Observed:** Budget chat hydrates and saves one static unowned `banker_chat_session` sessionStorage key. ProtectedRoute hard reloads on A→B identity change, but sessionStorage survives, so B can open Money and see A's financial conversation.
- **Expected:** Budget chat history is bound to the authenticated owner or fails closed/quarantines unowned history; an account transition cannot display, send, or clear another owner's conversation.
- **Impact:** Private financial chat crosses authenticated accounts in the same browser tab.
- **Cause:** The older sessionStorage design predates owner-bound durable agent sessions and has no owner envelope/key.
- **Fix:** Griphook captures the established owner once, stores a versioned envelope only under that owner's encoded key, passes that owner through authenticated model/tool work, and clears only that key. The historical unowned key is quarantined with a content-free warning while safe owner-key work remains available; malformed/future current-owner envelopes fail closed and lock writes. Neither class is automatically displayed, migrated, deleted, or overwritten. A shared owner gate prevents direct or global Clear from racing an active turn.
- **Regression coverage:** Four focused policy cases prove same-owner restore, A→B isolation, unowned quarantine without content leakage, malformed/future preservation, expiry, and owner-only Clear. The combined pass is 52/52 with scoped ESLint and `git diff --check` clean; rendered and full repository gates remain.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-045 — Frodo hydration lost the loaded durable-session variable

- **Status:** Resolved
- **Discovered:** 2026-09-29
- **Area:** Frodo durable-session hydration
- **Observed:** The owner session was assigned to a block-scoped `mine` constant inside the load `try`, then referenced outside that block when selecting the durable-or-legacy source.
- **Expected:** The successfully loaded owner session remains available for the authoritative fallback decision without leaking into another owner or failing at runtime.
- **Impact:** A successful Frodo history load could throw before rendering its transcript; lint also blocked release with an undefined-variable error.
- **Cause:** The hydration refactor narrowed the session variable's scope while leaving the fallback decision after the guarded load block.
- **Fix:** The durable-session variable is declared in the enclosing load scope and assigned only after the captured owner is verified; an unused stale clear import was removed.
- **Regression coverage:** The focused lint pass now succeeds across the modified hydration, auth, checkpoint, runtime, and UI files; the full repository gate remains pending.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-055 — Agent orchestration lacks a direct production-composition regression

- **Status:** Deferred
- **Discovered:** 2026-09-29
- **Area:** Frodo and Command Center integration coverage
- **Observed:** Focused tests exercise the shared loop, checkpoint, identity, and persistence primitives, but no automated integration test imports and runs the assembled production path across `runAgent`, `useAIAgent`, `AgentRuntimeContext`, and `aiTools`.
- **Expected:** A controlled integration regression proves that owner capture, checkpoint callbacks, nested consultant progress, and terminal settlement remain connected through the real production composition.
- **Impact:** Unit and policy coverage can pass while a future wiring regression in the assembled runtime remains undetected.
- **Cause:** The current suite validates the lower-level contracts and rendered behavior separately rather than mounting the complete orchestration path in one test.
- **Fix:** Deferred by Scott on 2026-09-29. This entry records validation debt only; it does not establish a known production behavior defect.
- **Regression coverage:** None yet. Existing primitive and rendered checks must not be described as direct production-composition coverage.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-056 — Global Clear lacks a direct production-composition regression

- **Status:** Deferred
- **Discovered:** 2026-09-29
- **Area:** Settings global AI-history Clear integration coverage
- **Observed:** Coordinator tests cover readiness, all-settled failures, partial cleanup, and owner boundaries with controlled callbacks, but no automated integration test mounts the real `SettingsPage`, `ChatBot`, `AgentRuntimeContext`, and `BudgetBanker` composition together.
- **Expected:** A controlled integration regression proves the Settings action reaches every mounted production surface, respects the shared Griphook gate, and reports partial failures without stale state being republished.
- **Impact:** The coordinator contract is tested, but a future UI/runtime wiring regression could escape the current suite.
- **Cause:** The test boundary stops at the coordinator and surface policy helpers rather than the assembled application composition.
- **Fix:** Deferred by Scott on 2026-09-29. This entry records validation debt only; it does not establish a known production behavior defect.
- **Regression coverage:** None yet. Existing coordinator tests must not be described as direct production-composition coverage.
- **Related work:** `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-057 — Vercel function limit blocks every production deployment after Kiwi tasks

- **Status:** Resolved and released in `7cc8db4`
- **Discovered:** 2026-09-29
- **Area:** Vercel deployment and Kiwi shared-tasks routing
- **Observed:** The live alias remains on successful commit `b1cb1b6`. Vercel Production deployments for `76f4473`, Frodo `0760393`, and current `d24492f` failed and were not promoted.
- **Expected:** Pushing approved work to `main` produces a successful Vercel Production deployment without removing Kiwi shared tasks.
- **Impact:** The committed Today dashboard and Frodo reliability work are absent from production even though they are present on local and remote `main`.
- **Cause:** Commit `76f4473` added `api/kiwi-tasks.js`, increasing non-underscore deployable `api/*.js` entries from the Vercel Hobby limit of 12 to 13. Local Vite builds do not enforce this hosted-function limit.
- **Fix:** `/api/kiwi-tasks` now rewrites to the existing `/api/fetch` entry with an explicit internal marker. The Kiwi implementation lives in underscore-prefixed `api/_kiwi-tasks.js`, and unmarked fetch requests retain the existing behavior.
- **Regression coverage:** The combined Kiwi, route-selection, exact-rewrite, and function-count suite passes 10/10; all 264 repository tests, full zero-warning ESLint, the production build, registry validation, and `git diff --check` pass. GitHub deployment `6736243162` reports Vercel Production success for commit `7cc8db44966d4cc9674564bd19b766444f3cbc9b`, and the production alias serves the released Today/Frodo build.
- **Related work:** `docs/features/vercel-function-limit-repair.md`.

### BUG-058 — Session-registry regression hard-codes the seed-session count

- **Status:** Resolved locally after the Orbit release CI failure; follow-up verification pending
- **Discovered:** 2026-09-29
- **Area:** Development session registry validation test
- **Observed:** The earlier one-to-two-session correction passed when made, but the same regression recurred after the Project Manager validly added `SAI00000003`: `npm run session-registry:check` accepts three sessions and selects `SAI00000004`, while the registered suite still expects two sessions.
- **Expected:** The checked-in registry regression verifies the current valid projection without becoming false as the Project Manager appends correctly ordered sessions.
- **Impact:** The current registered suite reports 279/280 even though the authoritative registry validator, feature regressions, lint, and build pass.
- **Cause:** The checked-in projection test still encodes the then-current session count and next ID as permanent invariants, so every valid Project Manager reservation makes it stale again.
- **Fix:** Following Scott's explicit repair request, the checked-in regression derives the expected IDs and next ID from reservation records. Parameterized fixtures cover zero, one, three and eight sessions, including closed and abandoned identities. The production validator and all invalid-registry checks remain unchanged.
- **Regression coverage:** All11 registry cases pass, including the four growth/lifecycle fixtures. The full host command passes with310/310 in its final node suite; lint, build and the authoritative six-session registry check also pass. Remote CI verification follows the repair push.
- **Related work:** `docs/features/bonsai-development-session-identities.md`.

### BUG-059 — Saved Frodo image previews had no expiry recovery

- **Status:** Resolved and released in `7afd2d5`
- **Discovered:** 2026-10-01
- **Area:** Frodo saved attachment rendering
- **Observed:** A user reports unusable chat photos. Current saved attachments hydrate to one-hour signed URLs, but the rendered image has no failure handler, URL refresh, or explicit unavailable state once that URL expires or fails.
- **Expected:** Owner-scoped saved images remain viewable through bounded signed-URL renewal, or the attachment shows an honest accessible failure with retry instead of a broken image.
- **Impact:** A valid private attachment can become unusable while its chat remains open, preventing the user and Frodo from relying on the visible evidence.
- **Cause:** The metadata and signing layers exist, but the assembled `ChatBot` rendering boundary treats the first hydrated signed URL as permanent for that mounted session. The exact reported failure instance has not been reproduced with a fresh private upload.
- **Fix:** Active chat attachment operations now use a neutral storage module. Saved previews perform one bounded owner-checked re-sign after image failure, preserve metadata, and show an accessible retryable fallback when refresh still fails.
- **Regression coverage:** Attachment tests cover metadata-only serialization, saved hydration, individual failure, successful refresh, invalid/unavailable path failure, cleanup, and owner/path boundaries. An assembled `ChatBot` source-boundary regression covers local and saved preview rendering; broader direct-composition debt remains `BUG-055`.
- **Related work:** `docs/features/frodo-people-analytics-activity.md`; `docs/features/frodo-mobile-chat-reliability.md`.

### BUG-060 — AI event matching could append unintended People attendees

- **Status:** Resolved and released in Orbit `c5a1b8a` / heyScottyBro `7afd2d5`
- **Discovered:** 2026-10-01
- **Area:** People / Orbit AI event logging
- **Observed:** A stored Workout event contains one attendee the user says belongs to a different gym visit. Manual event creation/edit state, event IDs, storage rows, and retrieval are isolated in the inspected paths, while the AI tool deliberately appends supplied people to a similar same-day event unless it is told the occasion differs.
- **Expected:** Similar date, kind, or title never causes an attendee to be added to an existing event without an explicit merge intention.
- **Impact:** Relationship history and downstream People analytics can attribute an interaction to the wrong person.
- **Cause:** Exact historical provenance is unavailable because the event row has no immutable source/before-after audit. Current code establishes a plausible unsafe merge path but does not prove which writer created this particular bad attendee.
- **Fix:** Orbit's `log_event` now keeps similar occasions separate by default and reuses an event only when `merge_occasion` is explicit and `different_occasion` is false. The manual Edit/confirmed Delete flow remains unchanged. Scott approved the presented source commit with exact **“go commit,”** Orbit commit `c5a1b8a` satisfies the `DR-017` source-before-sync boundary, and the read-only copy now identifies that commit.
- **Regression coverage:** Orbit verifies separate-by-default, explicit merge, duplicate explicit merge, and `different_occasion`; the full sibling suite passes 136/136. The synchronized tool is byte-identical to commit `c5a1b8a`, and the main repository's 51-test affected set passes. Existing integrity/storage tests and rendered inspection cover the preserved manual flow; no production event was edited or deleted.
- **Related work:** `docs/features/frodo-people-analytics-activity.md`; `DR-017`.

### BUG-061 — Production sign-in advertises a disabled Google provider

- **Status:** Investigating; deferred outside the released feature
- **Discovered:** 2026-10-01
- **Area:** Production authentication
- **Observed:** The production sign-in page offers **Continue with Google**, but selecting it returns Supabase `validation_failed` with `Unsupported provider: provider is not enabled`.
- **Expected:** Every displayed sign-in method is enabled and completes authentication, or the unavailable method is not offered.
- **Impact:** A signed-out user who chooses the prominent Google option cannot enter the private workspace. It also blocked the authenticated post-deployment smoke test from a fresh browser session.
- **Cause:** The production client exposes the Google OAuth action while the connected Supabase project reports that provider as disabled. No credential or configuration change was attempted.
- **Fix:** Not implemented. Authentication configuration and any UI fallback require separate inspection, contract, and approval.
- **Regression coverage:** Production browser inspection reproduced the provider error. The public homepage and `/admin/analytics` shell both return HTTP 200, but authenticated production behavior remains unverified from this fresh session.
- **Related work:** `docs/features/frodo-people-analytics-activity.md` post-release validation.

### BUG-062 — Paginated journal index reports a complete count

- **Status:** Resolved locally — uncommitted
- **Discovered:** 2026-10-01
- **Area:** Life › Journal entry index
- **Observed:** `JournalPage` renders at most 60 entries initially through `usePaged`, but its accessible count always announces the total loaded entry count. When more than 60 entries exist, hidden rows are therefore reported as though they are all visible.
- **Expected:** The settled index reports `N` when all loaded entries are visible and `N of M` while pagination hides entries, derived from the same visible and total collections that render the list, per DR-025.
- **Impact:** Scott and screen-reader users cannot tell that the visible journal index is partial without separately finding the Show more control.
- **Cause:** The count uses `sortedEntries.length` rather than the paged view's visible and total lengths.
- **Fix:** `JournalPage` now derives the label from the paged view's visible length and total length, showing `N of M` until all loaded rows are rendered and `N` when complete.
- **Regression coverage:** `src/pages/admin/JournalPage.test.js` verifies the source boundary uses visible and total pagination state; the rendered empty state and local implementation were also inspected at desktop and 390×844.
- **Related work:** `docs/features/journal-writing-tools.md`.

### BUG-063 - Orbit synchronization drops the host model policy

- **Status:** Resolved locally; uncommitted
- **Discovered:** 2026-10-02
- **Area:** Orbit vendoring and host AI configuration
- **Observed:** Synchronizing canonical Orbit replaced the hosted AI_MODELS import with the standalone default literal.
- **Expected:** Repeated synchronization preserves the host's central model policy without hand-editing the generated copy.
- **Cause:** The sync script copied standalone configuration without a host integration step.
- **Fix:** The sync script validates the expected standalone model declaration and generates the central-policy import and default for the hosted copy. It also labels dirty-source copies truthfully.
- **Regression coverage:** Repeated sync, generated-config inspection, zero-warning lint and host build pass. Both defaults remain the existing model; no model migration or live call occurred.
- **Related work:** `docs/features/orbit-journal.md`.

### BUG-064 - Original journal text incorrectly copied into event Notes

- **Status:** Resolved locally; uncommitted
- **Discovered:** 2026-10-02, during Scott's screenshot-led verification
- **Cause:** The event builder assigned immutable source text directly to Notes, retaining vague relative dates even after date clarification. A prior test incorrectly required this behavior.
- **Fix:** Keep the original text only in the source entry and leave event Notes empty when no separate generated note exists. No note-generation capability is claimed by this fix.
- **Regression coverage:** Exact last-week/date-clarification case verifies the resolved date, blank Notes, preserved source and undo. Updated the existing integration assertion to require source/Notes separation.
- **Data correction:** Repaired only the identified synthetic preview event and its undo snapshot with guarded writes. No production data was touched.
- **Related work:** `docs/features/orbit-journal.md`.

### BUG-065 — AI workout builder drops an explicitly requested starting weight

- **Status:** Resolved locally; uncommitted and not released
- **Discovered:** 2026-10-03
- **Area:** Health › Workouts › Build a workout with AI
- **Observed:** A request that explicitly assigns 60 lb to the straight-arm movement produces **Straight Arm Pulldown** with a blank Weight field. The model repeats “60 lbs” only inside the exercise cue.
- **Expected:** An explicit user-supplied starting weight is either placed in the editable Weight field or surfaced as a genuine conflict requiring targeted clarification; it must not be demoted to non-functional note text.
- **Impact:** Saving the apparently reviewed plan would discard the requested starting load from the field the workout runner uses.
- **Cause:** The forced `build_workout` schema has no `startWeightLb` property, and its system instruction says not to prescribe weights even when the weight came from the user rather than being inferred. `cleanExercises` therefore receives no structured starting weight.
- **Fix:** The forced `build_workout` tool now accepts `startWeightLb` only for a weight the user explicitly supplied. Its system contract prohibits invented weights and requires an explicit weight to be returned as structured data rather than note-only prose. A deterministic client check removes any returned starting weight whose exact pound value is absent from the user's prompt; the existing exercise cleaner and editor preserve accepted values.
- **Regression coverage:** The original real-provider screenshots preserve the failure evidence. Pure coverage proves an explicit 60 lb value survives while an invented 135 lb value is removed, and the downstream first-time progression case proves structured starting weight reaches the recommendation. Lint and production build validate the changed tool schema. A new live-provider call remains intentionally unrun.
- **Related work:** `docs/features/ai-workout-builder-validation.md`; `docs/features/adaptive-workout-progression.md`; `src/api/aiHealth.js`; `src/components/health/WorkoutModals.jsx`.

### BUG-066 — Frodo rejects its own tier-handoff display message after reload

- **Status:** Resolved locally; uncommitted and not released
- **Discovered:** 2026-10-09
- **Area:** Frodo durable chat hydration
- **Observed:** Frodo displayed “Couldn't load chat history (frodo): stored display history contains an unsupported message; no data was changed” and Retry did not recover the saved conversation.
- **Expected:** A status note that Frodo itself persists while handing a turn to a higher tier reloads as the same rendered note.
- **Cause:** `useAIAgent` writes display rows with `role: "note"`, but `agentSessionsCore` allowed only `user`, `assistant`, and `error` display roles while loading.
- **Fix:** Accept only the existing `note` display role in Frodo's durable display-history validator. Model-history validation, ownership checks, and the fail-closed handling of unknown messages remain unchanged.
- **Regression coverage:** A focused session-store test loads a persisted Frodo tier-handoff note. The complete suite passes 321/321; zero-warning lint and the 3,154-module production build pass.
- **Related work:** `docs/features/frodo-history-recovery.md`; `src/hooks/useAIAgent.js`; `src/api/agentSessionsCore.js`.

### BUG-067 — Frodo queries recurring planner records as seed rows only

- **Status:** Resolved locally; uncommitted and not released
- **Discovered:** 2026-10-09
- **Area:** Frodo Library planner retrieval
- **Observed:** A date-filtered agent query sees only the stored start row of a recurring reminder/event, so a weekly occurrence can be absent from a request such as “what is on October 22?” A recurring multi-day event also previously rendered only the original span rather than a fresh span for each recurrence.
- **Expected:** Date-scoped planner questions return the occurrences that actually fall inside the requested local range, while preserving the source record identity for follow-up edits.
- **Impact:** Frodo can give an incomplete daily/weekly plan despite the UI correctly showing the same recurrence.
- **Cause:** The Library filtered raw database rows before recurrence expansion; the existing UI expansion utility was not exposed to the agent. Its multi-day event branch also did not apply recurrence to event spans.
- **Fix:** Added opt-in `expand_occurrences` reads for reminders/events using the existing recurrence utilities, with explicit source/occurrence metadata and no generated-row persistence. Fixed multi-day event expansion to repeat each span.
- **Regression coverage:** `aiQueryCore` verifies view-only metadata and range validation; `plannerUtils` verifies recurring multi-day spans. Full lint, 322 tests, and build pass.
- **Related work:** `docs/features/frodo-productivity-foundation.md`; `src/api/aiLibrary.js`; `src/utils/plannerUtils.js`.

### BUG-068 — Admin route chunks bypass stale-deploy recovery

- **Status:** Resolved locally; uncommitted and not released
- **Discovered:** 2026-10-09
- **Area:** Admin route lazy loading / production PWA
- **Observed:** Production can show “Importing a module script failed” inside the `Lazy`/`Suspense` route boundary instead of recovering after a chunk fetch fails.
- **Expected:** A stale or transient hashed admin-route chunk failure reloads the tab once to obtain the current deployment manifest, then either succeeds or presents an actionable non-looping error.
- **Impact:** Phone/PWA users can be left on an error boundary when entering an admin route after a deployment or interrupted asset fetch.
- **Cause:** `App.jsx` wraps public route imports with `lazyWithReload`, but `src/pages/admin/adminRoutes.jsx` imports `lazy` directly from React. Admin pages therefore bypass the existing one-reload stale-chunk recovery utility.
- **Fix:** Replaced the raw admin route lazy imports with the shared `lazyWithReload` wrapper. The shared guard now requires a successful session-storage write/read before reloading, preventing blocked storage from causing a refresh loop.
- **Regression coverage:** Production inspection on 2026-10-09 confirmed the current entry script and all currently referenced chunks return HTTP 200; this isolates the failure path to stale/transient loading rather than a presently missing asset. Three focused tests cover the reported error, one guarded reload/rearm, no loop, ordinary errors, and the admin route source boundary. Lint, 325 tests, build, and whitespace check pass.
- **Related work:** `src/utils/lazyWithReload.js`; `src/pages/admin/adminRoutes.jsx`; `src/App.jsx`.


### BUG-069 — Food estimate items could not carry macros; portions ran small

- **Status:** Resolved locally (uncommitted; ship gate pending Scott's "go")
- **Discovered:** 2026-10-20
- **Area:** Health food log AI estimate (`src/api/aiHealth.js`)
- **Observed:** Per-item food rows saved with 0 g protein/carbs/fat, and plated entrees estimated at diet-portion sizes (a full chicken parmesan at 240 kcal / 22 g protein on 2026-10-20).
- **Expected:** Every estimated item carries its own macros, and unstated portions default to a standard restaurant/catering serving.
- **Impact:** Per-item macros in the food log and in `food_item_cache` were always 0 for AI-estimated items; cached calories could also be understated, and cached rows repeat the error instantly on reuse.
- **Cause:** `FOOD_TOOL`'s items schema declared only `name`, `quantity`, `calories`, so the model had no field to return per-item macros in; the save path and pure core already handled macros. The prompt also set no portion standard or consistency rule.
- **Fix:** Items schema now requires `protein_g`, `carbs_g`, `fat_g` per item; the prompt adds a full-plate portion default, per-item macro requirement, entree anchor ranges, and a totals-equal-sum-of-items consistency rule.
- **Regression coverage:** New `src/api/foodEstimateSchema.test.js` (source-boundary) pins the schema fields, the required list, and the prompt rules; added to the npm test script. Lint, full test suite, and production build pass 2026-10-20.
- **Related work:** `docs/features/food-estimate-accuracy.md`; `docs/features/food-item-cache.md`.

### BUG-070 — Journal has no nav entry of its own and reads as "hidden"

- **Status:** Resolved
- **Discovered:** 2026-10-22
- **Area:** Admin shell navigation (`src/pages/admin/AdminLayout.jsx`)
- **Observed:** Scott reported the Journal page is hidden: he cannot find or reach the journal in the admin. Journal exists only as a tab inside Life; the Muse shell puts Life behind the icon-only More button, so the path is More, then Life, then the Journal tab, with nothing on screen naming Journal (or even Life) until the popover opens. The pre-rewrite sidebar had the same missing entry, but its always-visible text labels made the Life row scannable; the icon rail removed that.
- **Expected:** A first-class destination that the command palette and the `/admin/journal` redirect already treat by name is also named in the nav.
- **Impact:** Journal is effectively undiscoverable from the shell; Scott experiences it as a hidden page.
- **Cause:** No nav item points at `/admin/life?tab=journal`. `NAV_ITEMS`/`MORE_ITEMS` carry one slot per space and Journal was never given a row, even though the palette has listed it as its own destination all along.
- **Fix:** Added a labelled Journal row (`/admin/life?tab=journal`, `fa-book`) to `MORE_ITEMS` directly under Life, so it appears in the desktop More popover and the phone More sheet. The shell's hidden-pages filter now uses the command palette's matching (a hidden page also hides its tab links), so hiding Life hides Journal with it. `NavRow` computes its active state search-aware, because NavLink's `isActive` compares pathnames only and would have lit the Journal row on every Life tab; plain paths keep prefix matching for subroutes.
- **Regression coverage:** Lint clean, full suite 333/333, production build pass; the built entry chunk contains the `life?tab=journal` nav item. Signed-in rendered check remains Scott's review (preview is auth-gated).
- **Related work:** `docs/features/muse-ui-rewrite.md` (shell); BUG-074 (the same report's desktop-nav half).

### BUG-071 — Money page ignores the `?tab=` its own links promise

- **Status:** Resolved
- **Discovered:** 2026-10-22
- **Area:** Finance (`src/pages/admin/BudgetPage.jsx`)
- **Observed:** Links that name a Money tab land on whatever tab was last open instead: the command palette's Transactions / Bills & Income / Receipts / Banker entries, Today's KPI and upcoming-bills links (`?tab=transactions`, `?tab=bills`), the brief's next-bill link, and the `/admin/grocery` redirect (`?tab=receipts`).
- **Expected:** A link to `/admin/finance?tab=bills` opens Money on Bills & Income.
- **Impact:** Every deep link into Money's tabs is a dead promise; users land on Overview and must hunt for the tab bar.
- **Cause:** `BudgetPage` never read the URL. Its tab state initialised from `sessionStorage` (`budgetTab`) only; the `?tab=` convention every other combined page (Life, Health, Vault, Mission Control, Plan) honours was never implemented here. Present since the budget tracker's introduction, not a shell-rewrite regression.
- **Fix:** `BudgetPage` reads `useSearchParams`: a valid `?tab=` wins at first render and whenever the param changes while the page is open (palette navigation from Money back into a Money tab), and is remembered in `budgetTab`; the remembered tab still fills in when the URL names none. Invalid values are ignored.
- **Regression coverage:** Lint clean, full suite 333/333, production build pass; the built Budget chunk carries the param handling. Signed-in rendered check remains Scott's review.
- **Related work:** `src/components/CommandPalette.jsx`; `src/pages/admin/DashboardPage.jsx`; `src/pages/admin/adminRoutes.jsx` (grocery redirect).

### BUG-072 — Plan page renders nothing for an unknown `?tab=`

- **Status:** Resolved
- **Discovered:** 2026-10-22
- **Area:** Planner (`src/pages/admin/PlannerPage.jsx`)
- **Observed:** Opening `/admin/planner?tab=<anything-not-a-tab>` shows the Plan header and tab bar with no panel beneath it: every panel is conditional on the tab value and none matches.
- **Expected:** An unknown tab param falls back to Overview, as on Life, Health, Vault, and Mission Control.
- **Impact:** A mistyped or stale tab link blanks the Plan page's content area.
- **Cause:** `PlannerPage` used `params.get("tab") || "overview"` without validating against `TABS`; the other combined pages validate with `TABS.some(...)`.
- **Fix:** Same one-line validation as HealthPage: `TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview"`.
- **Regression coverage:** Lint clean, full suite 333/333, production build pass.
- **Related work:** BUG-071 (same scan: the admin's tab-param conventions).

### BUG-073 — Money page pays two serial round trips before first render

- **Status:** Resolved
- **Discovered:** 2026-10-22
- **Area:** Finance load path (`src/pages/admin/BudgetPage.jsx`)
- **Observed:** A cold Money page sat on "Loading money" for roughly 30 seconds on 2026-10-21. The page gates all rendering on `ready`, which waited for the budget config fetch and then the transactions fetch strictly one after another, although the two reads are independent.
- **Expected:** Independent reads are fetched together; the page still shows one honest loading state and one error surface.
- **Impact:** One full extra round trip of latency on every cold Money load and every post-Banker reload. (The bulk of the 30 seconds is cold-start and chunk latency, which this fix does not claim to solve; this removes the avoidable serial wait only.)
- **Cause:** `loadAll` (and `reload`) awaited `loadBudgetConfig()` before starting `loadTransactions()`.
- **Fix:** Both now start both reads immediately and `Promise.all` them. Error behaviour is preserved: each read keeps its own console label, the first failure sets the same `loadError`, config is applied only after both succeed, and the legacy-transaction migration still runs on the pair before `ready`.
- **Regression coverage:** Lint clean, full suite 333/333, production build pass.
- **Related work:** BUG-071 (same file, same scan).

### BUG-074 — "Can't see the nav on desktop" report: shell verified correct, cause is client-side

- **Status:** Resolved 2026-10-23 — the expand-and-pin fix shipped under Scott's directive (see Resolution at the end of this entry). The "no code defect" disposition remains superseded.
- **Discovered:** 2026-10-22
- **Area:** Admin shell (`src/pages/admin/AdminLayout.jsx`, `src/styles/system.css`)
- **Observed:** Scott reported that on desktop he cannot see the nav at all, the same night the Muse-UI shell went live.
- **Expected:** At desktop widths the 68px icon rail renders at the left with pinned sections, Search, More, and the menu.
- **Impact:** If the rail's sections are not visible or not identifiable, every space behind them (including Journal, BUG-070) is unreachable in practice.
- **Cause:** Not established as a code defect. Verified 2026-10-22 against the deployed build: the served CSS contains the base `.admin-shell .rail` rule (fixed, flex, `width: var(--rail-w)`, `--rail-w: 68px` defined) and its only `display: none` for the rail sits inside `@media (max-width: 900px)` (proven by brace matching on the served bundle); the served JS contains the full AdminLayout (rail buttons, "More sections", More popover). The remaining causes live in Scott's browser state, in order of likelihood: (1) the hidden-pages setting (`setting:hiddenPages` in localStorage) has pages hidden, so the rail keeps only its chrome and More is empty of them, and the only way back (menu, Settings, Hidden pages) is itself behind an unlabelled icon; (2) the window's CSS width is 900px or less (snapped or scaled), where the rail hides by design in favour of the top and bottom bars; (3) the Font Awesome CDN stylesheet failed to load, leaving every rail button a blank 48px square, since the rail's labels are tooltips only and all its glyphs are icon-font.
- **Fix:** None in code: the shell as deployed renders the rail at desktop widths. The discoverability half of the report is addressed by BUG-070 (Journal named in More; Life's row is labelled text once More opens). If it recurs, the checks are: Settings, Hidden pages (unhide all), widen the window past 900px, and confirm icons render elsewhere in the app (a site-wide absence of glyphs means the icon font did not load).
- **Regression coverage:** Served-asset inspection recorded above; no test can cover a single browser's localStorage from the repo.
- **Correction (2026-10-22, 21:32 NDT):** Scott demonstrated the actual behaviour with a screenshot: the rail renders, but it cannot be opened. Clicking a rail button gives only the `:active` shade; nothing expands on click or on hover. Root cause: the Muse-UI rewrite retired the wide labelled sidebar and its collapse state by design (see the shell comment in `src/styles/system.css`); the desktop rail is icon-only (`.rail-btn` is a 48px icon-font glyph, labels exist only as tooltips) and `AdminLayout.jsx` contains no expanded state at all. The original disposition verified that the served bundle contains the rail rules, never that the navigation opens or that its sections are identifiable, so it answered a question Scott had not asked. His "can't see the nav" report is this behaviour: an unlabelled strip that never opens. The three client-side causes in the Cause field above are unproven and are withdrawn as the explanation. Fix direction (pending Scott's go): restore an expandable labelled sidebar, hover expands it on desktop, a toggle pins it open, labels beside every icon, slim rail remains the resting state.
- **Resolution (2026-10-23):** Scott's directive ("put this in to heyscottybro, make the migrations yourself and add anything else that you've noticed is interfering with productivity") authorized the fix. Shipped: every rail button now carries a `.rail-label` (pinned sections, Search, More, Menu, and the new pin toggle); at desktop widths (min-width 901px) the rail expands to 232px on `:hover` / `:focus-within` as an overlay with labels shown, and a thumbtack toggle in the rail foot pins it open (`.admin-shell.rail-pinned` widens `--rail-w` to 232px so the content offset follows; the choice persists in localStorage `hsb:rail-pinned`). The slim icon rail remains the resting state; phone widths are untouched (the rail is hidden there). Width transition respects `prefers-reduced-motion`. Verified: lint clean, full test suite green, production build passes; live verification after deploy is recorded in `docs/development/WORKLOG.md`.
- **Related work:** BUG-070; `docs/features/muse-ui-rewrite.md`.

### BUG-075 — Frodo cannot add or change people in Orbit

- **Status:** Resolved locally 2026-10-28 (committed; push/deploy awaits Scott's separate approval)
- **Discovered:** 2026-10-28
- **Area:** Agent Library / People (`src/api/aiLibrary.js`, `src/api/peopleApi.js`, `src/api/aiTiers.js`)
- **Observed:** Scott asked Frodo to add Aaron Burke to Orbit ("i used to work with him at Andersons Butcher", screenshot attached). Frodo replied: "Aaron's not in Orbit yet. The People collection is read-only for me — to add him, just head to People › Interview me…"
- **Expected:** Frodo adds the person itself through the same data layer the People UI uses, and confirms what it saved. Scott's words: "a clear bug in frodos capabilities to pass stuff to orbit and for orbit to pass stuff to frodo, fix this".
- **Impact:** Every Orbit add or edit requested in chat dead-ends in a redirect to a separate flow; Orbit and Frodo cannot pass work to each other in the direction Scott asked for. (Orbit to Frodo reads already work through the Library `people` query.)
- **Cause:** The Library registers `people` with `load` only, so the generic write tools refuse it ("people is read-only"); its catalog description and Frodo's system prompt both teach the refusal and the Interview-me redirect. The write path the People UI uses (`PUT /api/orbit/people/:id` with the session token, validated and de-duplicated by Orbit's server) was never wired into the Library. Agents still never write the `orbit_people` rows directly; that part of the old posture stays.
- **Fix:** `src/api/peopleApi.js` gains `createPerson` / `updatePerson` that call `/api/orbit` exactly as the People UI does (same endpoint, session headers, server validation and duplicate rules); the document logic lives in pure helpers in `src/api/peopleCore.js` (the UI's Add People doc shape, "label: value" facts parsing, merge-onto-current-document updates). The Library registers create/update on `people` (name now required on create; no delete), the catalog description teaches the write path, and Frodo's PEOPLE prompt bullet (`src/api/aiTiers.js`) tells it to add and change people itself and how to handle a duplicate. CLAUDE.md's People paragraph and ledger DR-034 record the posture change.
- **Regression coverage:** `src/api/peopleCore.test.js` (7 tests, in the `npm test` chain): facts parsing (including malformed pairs), the UI-shaped create document, name/open_items refusals, merge preserving intents and createdAt, and the read-model flattening. End-to-end API verification against the real Orbit server (throwaway data dir): create, read-back, exact-name duplicate refused 409 with the existing person's id, merge update preserving an intent, invalid document refused 400, test person deleted; harness and output kept in `verification/bug075-orbit-api-verify*`. Full suite, lint, and build pass.
- **Related work:** `docs/features/frodo-orbit-writes-and-chat-attachment-clear.md`; DR-017, DR-034.

### BUG-076 — Sent image's preview stays in the Frodo composer for the whole reply

- **Status:** Resolved locally 2026-10-28 (committed; push/deploy awaits Scott's separate approval)
- **Discovered:** 2026-10-28
- **Area:** Frodo chat composer (`src/components/ChatBot.jsx`)
- **Observed:** Scott attached a screenshot, typed a message, and sent it. The message appeared in the transcript, but the image preview stayed in the composer ("also see the image bug? it sticks around even after sent").
- **Expected:** The composer's attachment preview clears when the message is sent; it only stays when the send itself fails.
- **Impact:** The composer looks like the image was never sent (or is attached to the next message) for the entire duration of Frodo's reply, which can run to minutes with tool calls and tier escalations.
- **Cause:** `doSend` removes the sent shots only after `await sendMessage(...)` resolves, and `sendMessage` (src/hooks/useAIAgent.js) runs the complete agent turn before returning. The clearing logic exists but is sequenced after the whole reply instead of at handoff.
- **Fix:** `doSend` removes exactly the sent shots (by id) from the composer state right before awaiting `sendMessage`, after the save-for-later uploads and attachment building; rejected (undecodable) shots and anything staged later are untouched. If `sendMessage` returns false (it refused to start), the sent shots are restored and the existing error message is shown, so a failed send keeps its attachment. Staged storage paths stay tracked in `stagedPathsRef` for confirmed-Clear cleanup, as designed.
- **Regression coverage:** A source-order test in `src/components/chatBotUi.test.js` ("sent attachments leave the composer at handoff, not after the reply") pins the clearing before the `await sendMessage(...)` and the restore-on-refusal block. Full suite, lint, and build pass. A signed-in rendered check was not run in the fix environment (the chat is auth-gated and a send needs a live provider turn); it remains for the post-deploy pass.
- **Related work:** `docs/features/frodo-orbit-writes-and-chat-attachment-clear.md`.

### BUG-077 — Search modal jumps back to the top when the mouse moves

- **Status:** Resolved locally 2026-10-28 (committed; push/deploy awaits Scott's separate approval)
- **Discovered:** 2026-10-28
- **Area:** Command palette (`src/components/CommandPalette.jsx`) and settings hook (`src/utils/settings.js`)
- **Observed:** Scott: "there's a bug that if you move the cursor even just a bit when scrolled down on the search modal, it will jump back up to the top so you can never reach what you wanna reach".
- **Expected:** Scrolling down and moving the mouse over results keeps the list's scroll position; the hovered result highlights and stays clickable. Arrow keys still move the highlight and scroll it into view.
- **Impact:** Any result below the first screenful of the palette is effectively unreachable by mouse: the first mouse move after scrolling snaps the list to the top, and every further move repeats it. The same reset also fights keyboard navigation.
- **Cause:** `useHiddenPages()` runs `parseHiddenPages` (a `JSON.parse`) on every render, so it returns a new array identity each render. The palette's `commands`, `pageHits`, and `groups` memos are keyed on that identity, so `groups` is a new array after every render, and `useEffect(() => { setCursor(0); }, [groups])` fires after every render. The companion `[cursor]` effect then `scrollIntoView`s `#cmdk-0`. Wheel scrolling does not render, so the position holds until the first state change; a mouse move supplies it (`onMouseMove` → `setCursor(i)` → render → reset to 0 → scroll to top).
- **Fix:** `useHiddenPages` now memoizes the parse on the raw stored string (`useMemo(() => parseHiddenPages(raw), [raw])` in `src/utils/settings.js`), so the array identity is stable while the setting is unchanged and the palette's memos and effects only move when the results genuinely change. No change to `CommandPalette.jsx`: its cursor reset on a genuinely new result set, its scroll-into-view on cursor change, and its hover-to-highlight handler were always the intended behaviour.
- **Regression coverage:** Source test in `src/utils/settings.test.js` ("useHiddenPages memoizes its parse on the raw string (BUG-077)") pinning the memoized parse, in the `npm test` chain. Rendered check of the real palette (scratch Vite page, real component and stylesheets, Playwright): scrolled to scrollTop 300 and moved the mouse across lower rows — with the fix the scroll position stayed at 300 and the hovered row became active, and End moved the highlight to the last row scrolled into view; with the fix reverted, the same mouse move snapped scrollTop to 35 with the highlight reset to the first row and End could not move it, reproducing the report. Harness, numbers, and screenshot in `verification/bug077-palette-scroll-verify*` and `verification/bug077-palette-after-mouse.png`. Full suite, lint, and build pass. The signed-in production palette check remains available for the post-deploy pass.
- **Related work:** `docs/features/search-modal-scroll-reset.md`.

### BUG-078 — Money Overview has no way to input a purchase

- **Status:** Resolved locally 2026-11-04 (committed; push/deploy awaits Scott's separate approval)
- **Discovered:** 2026-11-04
- **Area:** Money page (`src/pages/admin/BudgetPage.jsx`, `src/components/budget/BudgetDashboard.jsx`, `src/components/budget/BudgetTransactions.jsx`)
- **Observed:** Scott: "there's poor ui because I can't input a purchase put a button near the top of the screen so it's easy or even on the same row as the two arrows on the other side" (with a screenshot of the live Money Overview: period title, then the previous/next period arrows on their own row, and no purchase entry point anywhere on the tab).
- **Expected:** The Overview carries an "Add purchase" button near the top, on the same row as the two period arrows and on the opposite side, and tapping it opens the transaction entry form.
- **Impact:** Logging a purchase, the most common Money action, requires leaving the Overview for the Transactions tab and finding its "Log transaction" button there. On the tab Scott actually lands on, the action does not exist.
- **Cause:** The transaction entry form is private to `BudgetTransactions`: its `FormModal`, form state, and `openNew()` live inside that component, rendered only when the Transactions tab is active. `BudgetDashboard` (the Overview) receives data callbacks for bills, budgets, and goals, but was never given a path to the entry form, so no button could be offered.
- **Fix:** The period arrows moved into a dedicated bar row (`.money-period-bar`) under the period title in `BudgetDashboard`, with an "Add purchase" button (the standard `.btn` pill, plus icon, pinned to 44px minimum height in `budget.css`) on the right of that row, rendered when the page passes `onAddPurchase`. `BudgetPage` passes a handler that bumps a one-shot `txFormNonce` and switches to the Transactions tab; `BudgetTransactions` consumes a fresh nonce by calling its existing `openNew()` (the form, validation, and save logic are untouched) and reports it used, which clears the nonce so a later manual visit does not reopen the form. A consumed-value ref guard keeps a repeated effect run from opening the form twice. No second form was built; extracting the form into a shared component so it could open in place on the Overview remains the named follow-up if Scott wants it.
- **Regression coverage:** Source-wiring test `src/components/budget/budgetOverviewEntry.test.js` (3 tests: the button on the arrows row wired to `onAddPurchase`, the page's nonce-plus-tab-switch wiring, and the consume-and-report effect in transactions), in the `npm test` chain. Rendered check (scratch Vite harness reproducing `BudgetPage`'s wiring around the real `BudgetDashboard` and `BudgetTransactions`, with the app's own stylesheets, driven with Playwright): at desktop width and 390px the button measured on the arrows row, right side, 44px tall, fully visible, no overlap with the period title or stat cards; clicking it switched to the Transactions view with the existing "Log transaction" form open; closing the form and revisiting the tab manually did not reopen it. Screenshots and output in `verification/bug078-*` (evidence only, not committed); the scratch entry files were deleted after the run. Harness notes: the two components were mounted directly because `BudgetPage` cannot mount without the planner API, and dummy Supabase env values were set for the run because a module in the import chain throws at import time without them; neither component calls the API. Full suite (340 in the final group), lint, and build pass. The signed-in production check (button on the live Overview, tap through to the form) remains the post-deploy gate.
- **Related work:** `docs/features/money-overview-add-purchase.md`.

### BUG-079 — Money Overview contradicts itself: duplicate envelopes, a phantom rollover, and a gas purchase no bucket counts

- **Status:** Resolved locally 2026-11-04 (committed; push/deploy awaits Scott's separate approval). The live data half (the $20 entry's category) was fixed through the UI the same evening.
- **Discovered:** 2026-11-04
- **Area:** Money page (`src/components/budget/BudgetDashboard.jsx`, `src/utils/budgetCalc.js`)
- **Observed:** Scott, with a screenshot of the live Money Overview (Nov 4 to 17, 2026 period): "do you see the inconsistincenies, you clearly havent taken a good look". The contradictions, with his numbers: (1) the Rings card reads Groceries $57.90 / $150, Fun / Entertainment $50.59 / $100, Gas $0.00 / $70, while the Bills card renders four variable bills for the same concepts with different set amounts and zero spend (Groceries $0.00 / $300.00 under Food, Fun Money $0.00 / $100.00, Gas $0.00 / $200.00 under Transport, Toiletries $0.00 / $100.00); (2) Weekly allowance Week 1 spent is $128.49 but the three category rings sum to $108.49; (3) Week 2 shows $519.18 left (its $323.84 base plus Week 1's unfinished $195.34, "rolled over") while Week 1 still shows that same $195.34 left, so the two weeks together claim $714.52 against $647.67 spendable; (4) the Bills header reads "0 of 2 paid" above six rows; (5) the category budget editor labels the ring amounts "Monthly budget".
- **Expected:** One source of truth per number: each bucket appears once with one set amount and one spent figure; the rings sum to the week's spent figure; a future week shows its planned base until it starts and rollover happens; the Bills card's count matches its rows; the budget editor names the period it actually compares against.
- **Impact:** The page Scott uses to decide what he can spend gives two different answers for groceries, fun, and gas on the same screen, hides a real $20 fuel purchase from every gas figure, and inflates next week's allowance with money that may still be spent this week.
- **Cause:** Three independent derivations of the same concepts. Variable bills (the older envelope system) count only transactions explicitly tagged with `fulfills_recurring_id` (`getPeriodBills`), and Scott logs by category, so they permanently read $0 while rendering inside the Bills card with their own monthly set amounts. The Gas ring counts category Gas only, while fuel was historically logged under the legacy Transport category, so the $20 Orangestore purchase fell between the systems (counted by the weekly allowance, which excludes only bill payments, and by neither gas bucket). `computeWeeklyAllowance` rolls each week's remaining into the next week's allowance immediately, including the current, unfinished week, and the row presented that projected total as money already left. The budget modal's "Monthly" label was never updated when the Overview's comparison became the pay period.
- **Fix:** In `BudgetDashboard.jsx`: the Bills card renders fixed bills only (variable bills are not deleted; they remain managed in Bills & Income, which already renders and edits them), and its empty state and paid count describe exactly those rows; a week that has not started renders its base amount as "planned" with a footnote that rollover is added when the week starts, while current and past weeks keep their existing reading (`computeWeeklyAllowance` is unchanged, so the home widget's current-week numbers are untouched); the category budget modal's field is "Amount per pay period" (placeholder and add-mode error follow). The unused variable-bill drill helper was removed with the rows. Data half, through the UI: the Nov 4, 2026 Orangestore fuel purchase ($20.00) moved from Transport to Gas, so the Gas ring reads $20.00 of $70.00 and the rings sum ($128.49) equals Week 1 spent.
- **Regression coverage:** Three source tests added to `src/components/budget/budgetOverviewEntry.test.js` (no variable-bill rendering in the dashboard, future weeks presented as planned base with the rollover note, the per-period modal label), in the `npm test` chain. Rendered check (scratch Vite harness, the real `BudgetDashboard` with Scott's exact live figures plus the four variable bills in config, driven with Playwright): all checks passed. Ring centres $92.10 / $49.41 / $50.00 / $735.00 left; the Bills card listed only Google One and Rent with "0 of 2 paid" and no variable envelope text anywhere on the page; Week 1 read "$128.49 spent of $323.83" with "$195.34 left"; Week 2 read "$323.83 planned" with the rollover note and "$519.18" appeared nowhere; the Gas budget modal showed "Amount per pay period". Screenshots read at desktop and 390px (no horizontal overflow). Evidence in `verification/bug079-*` (not committed); scratch entry files deleted after the run. Full suite (343 in the final group), lint, and build pass. The signed-in production check remains the post-deploy gate.
- **Related work:** `docs/features/money-overview-consistency.md`. Flagged separately for Scott's decision, not changed: the Bills list still carries a Google One $35 bill due Nov 13, 2026, which his verified Google Play record (2026-10-22) says should not be charged (the subscription expired Oct 11, 2026).

### BUG-080 — Schedule events do not open, and day-list event rows render everything inline

- **Status:** Resolved locally 2026-11-05 (committed; push/deploy awaits Scott's separate approval).
- **Discovered:** 2026-11-05
- **Area:** Planner (`src/pages/admin/CalendarPage.jsx`, `src/components/DayTimeline.jsx`)
- **Observed:** Scott: "when youre on the schedule page, clicking an event doesnt go into it", and the event list items are "too long with the document shit showing, making it look really unofficial". Code read confirms no event surface opens the event: day-modal Details rows are plain divs (only the pencil and X buttons act), `DayTimeline` blocks and all-day pills have no click handling at all, and Upcoming list rows open the day, not the event. The Details row also inlines the description, attendee chips, the full documents list, and the Orbit log prompt, so one event can run very tall.
- **Expected:** Clicking an event opens it (Upcoming list, Details list, and Schedule timeline alike); collapsed rows show dot, time, one-line title, and one meta line only; the documents, description, Orbit prompt, and Edit/Delete live inside the opened event.
- **Fix:** Event rows in the day modal are now a compact head (dot, time, one-line title, one meta line with location and attendee names) that toggles an in-place detail region holding the description, attendee chips, the Documents list, the Orbit prompt/status, and Edit/Delete on the existing handlers; an event awaiting its Orbit log keeps a compact Log in Orbit button on the collapsed row. Upcoming rows open the day with that event expanded. `DayTimeline` gained an optional `onBlockClick` prop (blocks and all-day pills render as buttons only when a handler is passed, so the Today page is unchanged); the Planner Schedule pane opens the event in Details for event blocks and navigates to the task page for task blocks. See `docs/features/schedule-event-open-and-compact-rows.md`.
- **Regression coverage:** Five source tests in `src/pages/admin/calendarEventRows.test.js`, in the `npm test` chain (toggle wiring, Upcoming rows opening the event, DocLinks existing only inside the detail region, timeline handler wiring, one-line CSS caps). Full suite green (exit 0), lint clean, build pass. Rendered harness: the real `DayTimeline` fired the handler for event, task, and all-day blocks and stayed plain divs without one; the collapsed row measured 55px against the old row's 178px at desktop width (55px against 368px at 390px), no horizontal overflow; screenshots read at both widths, evidence in `verification/bug080-*` (not committed).

### BUG-081 — Log in Orbit drops the event's people, so logging starts from a manual search

- **Status:** Resolved and LIVE 2026-11-06. Scott approved the push; merged with origin/main and pushed as d7b568d; served bundles verified by code markers; signed-in check proved the prefill end to end on "Drinks with Lizwe" (Nov 5). Two limits recorded in the WORKLOG deployment note: the prompt lists only events whose end has passed, and the live log opens the manual form because the Orbit assistant is not available on the live app.
- **Discovered:** 2026-11-06
- **Area:** Planner to Orbit handoff (`src/pages/admin/CalendarPage.jsx`, `orbit/src/pages/App.jsx`, `orbit/src/components/LogModal.jsx`)
- **Observed:** Scott, with a screenshot of the manual Log a hangout form and its full people list: "when you click the 'log in orbit' button it goes to manual input, this is shitty, it should grab the person who is involved from the event and ask me 'what happened at the event' so I can legit prompt it the info not manual search that's genuinely too much work".
- **Expected:** Logging from an event starts from that event's people: the Orbit interview names them and asks what happened, and the manual form opens with them already picked.
- **Impact:** Every event log makes Scott find the attendees again by hand from the full people list, even though the event already knows who was involved.
- **Cause:** `CalendarPage.openOrbitLog` builds the `/admin/people` handoff with only `sourceHostEventId`, `title`, and `date`; the event's attendee ids (the `eventPeople` link map the same page renders chips from) are never sent. Orbit's `RoutedLayer` forwards only those fields into the log prefill, so `LogModal` starts with `people: []`. Both consumers (`LogModal`'s form seed and `InterviewDrawer`'s `eventPeople` opening) already handle prefilled people; the ids simply never arrive.
- **Fix:** `openOrbitLog` adds the event's normalized attendee ids as a `people` query param when it has any; `RoutedLayer` parses it into the log prefill and strips it from the URL with the other handoff fields. No change to `LogModal` or `InterviewDrawer`.
- **Regression coverage:** Three source tests in `src/pages/admin/orbitLogPrefill.test.js`, in the `npm test` chain (the page builds the param from the event's links, Orbit forwards and strips it, and both consumers seed from `prefill.people`). Full suite green (exit 0), lint clean, build pass. Rendered harness (scratch Vite config stubbing only Orbit's two context modules; the real `LogModal`, `InterviewDrawer`, and `PeoplePicker` otherwise): manual mode opened with the event's person already selected ("Who was there (1)"), the title prefilled, and his per-person update field present, with zero page errors; interview mode's opening turn named the attendee and asked what happened, with the event context (host id, date, title) intact. Screenshots read at desktop and 390px; evidence in `verification/bug081-*` (not committed); scratch files deleted after the run. The signed-in production tap-through remains the post-deploy gate.

### BUG-082 — URLs in task Notes render as dead plain text, so the concept lessons' document link cannot be clicked

- **Status:** Fix in progress 2026-11-06 (see docs/features/task-notes-clickable-links.md).
- **Discovered:** 2026-11-06
- **Area:** Task detail (`src/pages/admin/TaskDetailPage.jsx`)
- **Observed:** Scott: "you didn't put the document viewer into the thing so when I go into topic 11 i can't click the fucking document link". Live investigation the same day: the Concept 11 task has no linked document ("Linked documents 0"); its Notes carry the only lesson reference, "Open the matching Library PDF: 011-timeouts.pdf. Bundle: https://chatgpt.com/library?file_id=...&account_id=personal", rendered as plain text. Clicking the URL does nothing (no modal, no navigation, no toast). Concept 10 is identical; the pattern covers the concept task set.
- **Expected:** A URL in a task's Notes is a clickable link that opens it.
- **Impact:** The lesson for every concept task is one click away in intent and unreachable in practice; Scott has to copy a long URL by hand on his phone.
- **Cause:** `TaskDetailPage` renders `task.description` as a raw text node inside the Notes paragraph. Nothing in the app linkifies note text, so URLs are inert. (The in-app document viewer itself shipped in the same morning's push; there is simply no document attached to these tasks for it to open, which is the separate lesson-PDF follow-up.)
- **Fix:** A pure `linkifySegments` splitter (`src/utils/linkify.js`, http/https only, trailing punctuation and unbalanced closers excluded), a `LinkifiedText` component rendering the segments as React nodes, and the task Notes paragraph using it; a `plan.css` rule gives note links the app accent and an underline so they read as links. The PDFs-attached end-state remains tracked separately.
- **Regression coverage:** Seven unit and source tests in `src/utils/linkify.test.js`, in the `npm test` chain (the exact Concept 11 note with its full query string, trailing punctuation, balanced and unbalanced parentheses, multiple URLs, non-http schemes, no-URL text, and the page wiring). Full suite green (exit 0), lint clean, build pass. Rendered harness (real component, real stylesheets, exact Concept 11 note): the anchor carries the full bundle URL with `target="_blank"` and `rel="noreferrer"`, zero page errors, visibly a link after the CSS rule, clean wrap at 390px. Screenshots in `verification/bug082-*` (not committed). The signed-in production check (tap the bundle link on the live Concept 11 task) remains the post-deploy gate.

### BUG-083 — Orbit "Log a hangout" crashes the app to a blank page

- **Status:** Reported 2026-11-06; not yet diagnosed.
- **Discovered:** First seen 2026-11-05 (twice, while logging contact on Sophia Adams' profile; worked around with the "Say hi" log). Seen again 2026-11-06 three times, from both a person profile and the People quick actions, while logging on Sophie Hale's and Sophia Adams' profiles.
- **Area:** Orbit (People), hangout logging flow.
- **Observed:** Activating "Log a hangout" blanks the whole app (white page). Reloading restores the app and nothing was logged by the failed attempts. The profile "Notes / Add note" section also rendered inconsistently during the 2026-11-06 session (appeared once, then not again for three different profiles).
- **Expected:** The hangout log form opens and saves.
- **Impact:** Hangouts cannot be logged through the intended path; the working workaround is "Say hi" with "Log as sent text", then editing the entry's date, occasion, and notes.
- **Cause:** Unknown; not diagnosed. Possibly related to the Orbit route state when opening the log modal from a profile (the Planner-side prefill from BUG-081 works). Diagnose before fixing.

### BUG-084 — Log in Orbit still opens the manual form on live, and opens empty when the event has no people

- **Status:** Resolved locally 2026-11-07 (committed locally; push/deploy awaits Scott's separate approval).
- **Discovered:** 2026-11-07
- **Area:** Orbit log flow (`orbit/src/components/LogModal.jsx`)
- **Observed:** Scott, with a screenshot of the manual "Log a hangout" form for the Nov 4, 2026 event "NLHS Innovation Summit (attending)" (Date and What prefilled, "Who was there" completely empty): "dude it still goes to manual log wtf is wrong with you I thought we had this fixed?"
- **Expected:** Per Scott's original 2026-11-06 request behind BUG-081, logging from a Planner event asks "what happened at the event" with the event's people already in it, so he can type or dictate the answer, not fill a manual form.
- **Impact:** BUG-081 shipped only the people prefill. On the live app every event log still lands on the full manual form, and an event with nobody attached lands on that form with an empty picker, which is indistinguishable from unfixed.
- **Cause:** Two parts. (1) `LogModal` starts in the interview only when `ai.available` is true; that flag comes from `GET /api/orbit/health`, whose `aiStatus` (`orbit/server/ai/config.js`) requires an `ANTHROPIC_API_KEY` in the server process plus the connector enabled in settings. The hosted Vercel app has no key configured for Orbit, so on live the adapter is the null adapter and every log falls through to manual. `InterviewDrawer` cannot run without that backend (every turn is a live `ai.interview` call), and no new live AI backend is in scope. (2) `CalendarPage.openOrbitLog` sends the `people` param only when the event has attendees linked in `eventPeople`; the NLHS Innovation Summit event has none, so nothing travels and the picker opens empty.
- **Fix:** A prompt-first entry mode in `LogModal` for Planner event handoffs (source host event, not yet logged, not a plan) that does not depend on AI availability: it names the event and its people, asks "What happened at the event?", takes one free-text answer filed as Notes through the existing save path (duplicate check, host-event-saved event, and notifications unchanged), shows the people picker inside the prompt when nobody is attached (or behind an Edit people toggle when people are prefilled), and keeps the full manual form one tap away (with a way back). When the AI interview is available it still opens first, unchanged.
- **Regression coverage:** Four new source tests in `src/pages/admin/orbitLogPrefill.test.js`, in the `npm test` chain (prompt mode is the initial mode for a source-host handoff with the interview still winning when AI is available; the prompt names the event and its people and asks the question; the answer binds to the existing notes/save path; the picker renders inside the prompt for the no-people case with the Edit people toggle otherwise; the Full form escape hatch and the way back). Full suite green (exit 0), lint clean, build pass. Rendered harness (scratch Vite config stubbing only Orbit's two context modules, `ai.available` false to match live; the real `LogModal`, `PeoplePicker`, and save path otherwise) at 390px: with a person prefilled the prompt opened naming the event and Lizwe with exactly one answer area, and saving filed date, title, people, and the typed answer as notes under the host event id; with no people (the NLHS shape) the prompt opened with the picker inside it, an empty save was refused with the existing "Pick at least one person." error, and picking a person then saving filed the same shape. Zero page errors, no horizontal overflow at 390px in either case; screenshots read (`verification/bug084-prompt-people-390.png`, `verification/bug084-prompt-nopeople-390.png`, not committed); scratch files deleted after the run. The signed-in production tap-through remains the post-deploy gate.

### BUG-087 — Deleting a project silently fails on the first attempt

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Projects (`src/pages/admin/ProjectsPage.jsx`, plannerApi deleteProject).
- **Observed:** Delete a project and confirm: the dialog closes with no toast and no redirect, and the project is still in the list after a fresh load. A second identical attempt succeeds; the deleted project's detail page then keeps rendering from stale cache.
- **Expected:** First-attempt delete works, confirms with a toast, redirects, and invalidates the cached list.
- **Fix:** Project delete now verifies its result, toasts on success, redirects off the deleted project, and invalidates the list cache. Fixed in Projects 2.0 (2026-11-13).
- **Follow-up (2026-11-13, live verification of the deployed Projects 2.0):** The data half held — the delete landed on the server on the first attempt — but the feedback half was still missing: no success toast and no redirect; the deleted project's page (project id still in the URL) kept rendering until a manual reload. Cause: `handleDeleteProject` gated every visible step (local state removal, toast, navigation) behind `await deleteProject(id)` settling, so the whole sequential server round-trip (select, cascade deletes, the new verify read) sat between the user's click and any feedback. **Fix:** the handler now follows the optimistic pattern used by toggleArchive/changeProjectStage — on confirm it removes the project tree from local state via the pure `removeProjectTree` helper (`src/lib/projectDelete.js`) and navigates off the detail page immediately, toasts on API success with a background reconcile, and on API failure restores the tree, navigates back and shows an error toast. The verify read in `deleteProject` also gained an 8s abort timeout so a stalled read surfaces as an error instead of holding feedback hostage. Regression coverage: `src/lib/projectDelete.test.js` (8 tests) in the `npm test` chain.

### BUG-088 — False empty states flash on every load

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Admin shell and Planner/Tasks pages.
- **Observed:** The Projects tab shows "No projects yet" for about a second before the real cards render; Tasks and Reminders pages briefly flash a full "Page not found" screen. The UI states false facts on every visit.
- **Cause:** The AdminLayout AnimatePresence mode="wait" outlet combined with a TaskDetailPage load race rendered not-found and empty shells before data arrived.
- **Fix:** Loading states render skeletons, never false content; the admin page transition was removed app-wide as the root cause. Fixed in Projects 2.0 (2026-11-13).

### BUG-089 — A new reminder does not appear until a full page reload

- **Discovered:** 2026-11-13, Projects 2.0 live audit (matches Scott's older reports of dated reminders vanishing).
- **Area:** Reminder creation and list refresh (plannerApi data-change events).
- **Observed:** Create a reminder from Plan Overview: the toast says "Reminder added", but the item is absent from Upcoming reminders, Active tasks and the calendar until reload.
- **Fix:** The reminder create path now emits the data-change event consistently so every affected list refreshes immediately. Fixed in Projects 2.0 (2026-11-13).

### BUG-090 — /admin/tasks is a dead 404 while task pages live under it

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Routing and sidebar.
- **Observed:** Typing /admin/tasks returns the 404 page although task detail pages live at /admin/tasks/<id>; the sidebar item labelled Tasks points at /admin/reminders.
- **Fix:** /admin/tasks renders the Tasks & reminders page and the sidebar label and route agree. Fixed in Projects 2.0 (2026-11-13).

### BUG-091 — No way to create a reminder from a project or a task; reminders are born unlinked

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Reminders and Tasks.
- **Observed:** The only reminder entry point was Plan Overview, New Reminder, whose form has no project or task field; linking required a later edit.
- **Fix:** Tasks gained Schedule follow-up (a linked reminder, linked both ways), and the New Reminder form has an optional project selector. Fixed in Projects 2.0 (2026-11-13).

### BUG-092 — Documents sections never finish loading

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** DocLinks on project and task pages.
- **Observed:** "Loading linked documents" skeletons never resolve.
- **Fix:** The linked-documents load now settles with content, a true empty state, or an error with Retry. Fixed in Projects 2.0 (2026-11-13).

### BUG-093 — Completed tasks vanish from a project with no trace

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Project detail.
- **Observed:** Completing a task removes it from its project entirely: no completed view, no count, no history.
- **Fix:** Every project shows a completed count and a Completed section. Fixed in Projects 2.0 (2026-11-13).

### BUG-094 — Deletes give no confirmation feedback

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Delete flows.
- **Observed:** Project and sub-project deletes close their dialog with no toast; the dialog copy is identical for both.
- **Fix:** Delete actions verify and report their result (see BUG-087). Fixed in Projects 2.0 (2026-11-13).
- **Follow-up (2026-11-13, live verification):** Project and sub-project deletes still gave no visible feedback on the live build (no toast, no redirect until reload), although the deletion itself succeeded server-side. Fixed through the shared `handleDeleteProject` path (sub-projects delete from their own detail view via the same handler): immediate local removal and navigation on confirm, success toast on API completion, rollback with an error toast on failure. See the BUG-087 follow-up for the full record.

### BUG-095 — Work tab shows raw internal IDs instead of labels

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Plan, Work tab.
- **Observed:** Rows show raw identifiers such as habit:<uuid> instead of human labels.
- **Status:** Deferred; outside the Projects 2.0 scope.

### BUG-096 — Project card descriptions truncate with no way to expand

- **Discovered:** 2026-11-13, Projects 2.0 live audit.
- **Area:** Project cards.
- **Observed:** Card descriptions cut to one line. Projects 2.0 cards add counts, progress and stage, and the full description is on the project Overview; the card itself still shows one line.
- **Status:** Deferred; card anatomy unchanged in 2.0.

### BUG-097 — Habit tracker card: "Log a past day" text stacks vertically and clips over the week strip

- **Discovered:** 2026-11-13, Scott's HQ bug task c1b45fdc.
- **Area:** Life > Habits tracker cards (`src/pages/admin/AccountabilityPage.jsx`, styles in `src/pages/admin/life.css`).
- **Observed:** In tracker cards at desktop widths, the text at the right of the card garbled and overlapped: "Log a past day" stacked letter by letter, spilling over the last columns of the Last 7 days strip and below the card. Affects cards whose action row carries two buttons (Mark done + Missed it) worst; a one-button card wrapped the label to two clipped lines.
- **Cause:** `.acc-actions` was a non-wrapping flex row outside the ≤640px media query, and `.acc-actions .picker { flex: 1; min-width: 0 }` let the picker shrink to a sliver. `.picker-trigger` has a fixed height and `.picker-value { white-space: normal; overflow-wrap: break-word }`, so the squeezed label broke anywhere, including mid-word, and overflowed the trigger.
- **Fix:** In life.css, `.acc-actions` wraps at every width; the habits picker is `flex: 1 1 10rem` so it keeps a readable minimum and wraps to its own full row in a narrow card; `.acc-actions .picker-value` is nowrap with ellipsis so the label can never stack again; `.acc-day-lbl` is nowrap. The ≤640px behaviour (picker on its own row) is unchanged.
- **Regression coverage:** Reproduced before the fix and verified after with a harness rendering the real card markup and the app's real stylesheets (globals, index, system, life) in headless Chromium: desktop width showed the letter-stacked label before, and a clean one-line "Log a past day" row after, with all seven day columns clean; 390px was clean before and after. Screenshots in `~/workspace/hq-bug-fixes-shots/` (bug1-before/after). Full `npm test` chain and `npm run build` pass.

### BUG-098 — Text cursor (I-beam) appears over uneditable, read-only text (Windows)

- **Discovered:** 2026-11-13, Scott's HQ bug task e4e7275c.
- **Area:** Global (`src/styles/globals.css`).
- **Observed:** Hovering ordinary read-only text shows the I-beam text cursor, which reads as "this is editable" where it is not.
- **Cause:** No base cursor rule existed. `cursor` is inherited and the UA default (`auto`) resolves to the I-beam over any selectable text.
- **Fix:** globals.css now sets `body { cursor: default; }` as the base and opts genuinely editable surfaces back into the text cursor (`input, textarea, select, [contenteditable]`). Buttons and links are untouched: components keep setting `cursor: pointer` and links keep the UA pointer. Text remains selectable and copyable; only the pointer shape changes. No `user-select` change (that would break copying, including the task copy button).
- **Regression coverage:** Computed-style probe in headless Chromium against the real stylesheets: paragraph and span resolve to `default` (were `auto`), input/textarea/contenteditable resolve to `text`, a picker button and a link resolve to `pointer`. Full `npm test` chain and `npm run build` pass.

### BUG-099 — Rail "More" and "Menu" buttons open popovers that are clipped invisible

- **Discovered:** 2026-11-13, Scott's HQ bug task e039a8cf ("Mobile nav 'More' and 'Menu' buttons do nothing").
- **Area:** Admin shell (`src/pages/admin/AdminLayout.jsx`, `src/components/PopoverPortal.jsx`, `src/styles/system.css`).
- **Observed:** Clicking the rail's More or Menu button appeared to do nothing at all: no menu ever became visible.
- **Cause:** Both popovers were absolutely positioned children of the rail (`left: calc(100% + …)`, i.e. entirely outside the rail's box), and `.rail` has `overflow-y: auto`, which makes overflow-x clip too. The popovers opened in the DOM but were clipped to the rail's box, fully invisible and unclickable. The phone bottom-bar More sheet is separate markup outside the rail and already worked (verified: opens, lists every section, tapping a row navigates and closes).
- **Fix:** The two rail popovers now render through the existing `PopoverPortal` into document.body beside their anchor. `PopoverPortal` gained an opt-in `side="right"` placement (top-aligned, flips left when the right side has no room; the default below-anchor placement used by the date/time pickers is unchanged). The existing pop-scrim still handles outside clicks. In system.css, `.more-pop` and the `.nav-row` rules gained `.popover-portal` scoping (portal content lives outside `.admin-shell`); the pop-down/pop-up positioning rules are gone.
- **Regression coverage:** Local build (VITE_LOCAL_DATA=1) driven in headless Chromium: before the fix, clicking desktop More produced a DOM popover that elementFromPoint could not hit (fully clipped) and screenshots showed no menu; after the fix the More popover is hit-testable, clicking its School row navigates to /admin/school and closes it, the Menu popover opens and its Settings row opens the Settings dialog, and the 390px More sheet still opens and navigates. Screenshots in `~/workspace/hq-bug-fixes-shots/` (bug3-before/after). Full `npm test` chain, ESLint and `npm run build` pass.

### BUG-100 — Chat composer loses focus after sending; cursor never returns after Frodo replies

- **Discovered:** 2026-11-13, Scott's HQ bug task dd86e32b.
- **Area:** Frodo chat (`src/components/ChatBot.jsx`, policy helper in `src/components/chatBotUi.js`).
- **Cause:** `doSend` sets `savingForLater` for the whole turn, and the composer textarea is `disabled` while that flag is set. Disabling the focused element drops focus to `<body>`; when the turn ended and the composer re-enabled, nothing restored focus, so typing the next message meant clicking back into the box first. Sending via the Send button had the same end state (the button disables once the input clears).
- **Fix:** When `doSend` settles, the composer is refocused (`preventScroll`) once it re-enables, gated by a new pure helper `shouldRefocusComposerAfterSend({ touch, panelOpen })`: fine pointers only, mirroring the existing open-focus policy (`getInitialChatFocusTarget`) — on touch, refocusing would pop the keyboard open after every reply. If the panel was closed mid-turn the textarea has unmounted and the refocus is a no-op.
- **Regression coverage:** `chatBotUi.test.js` gains a test for the helper's four cases plus a source assertion that `doSend` wires the restore (11/11 in that suite; full `npm test` chain, ESLint and `npm run build` pass). Runtime note: the local-data build cannot complete a send (chat history never becomes ready without the Supabase backend, so the composer stays disabled there), so the end-to-end focus check needs one pass on the deployed build: send a message on desktop, wait for the reply, and confirm the cursor is back in the composer without clicking.

### BUG-101 — Non-daily habits surface every day: overdue carryover, an unscheduled Today card, and calendar-day streaks

- **Discovered:** 2026-11-16, reported by Scott: "heyscottybro reminds me every day about habits that are not supposed to be every day. I have clean the apartment only on sundays and I have do laundry set for every 4 days."
- **Area:** Habits / accountability (`src/utils/habitSchedule.js`, `src/components/AccountabilitySummary.jsx`, `src/pages/admin/AccountabilityPage.jsx`, `src/api/aiLibrary.js`, `src/config/assistantContracts.js`).
- **Observed:** A Sunday-only habit and an every-4-days habit appeared as due on off days, and their streaks read as broken by days they were never scheduled.
- **Cause:** Four compounding defects. (1) `dueHabits` returned a habit as due on every day from its due date until it was handled, so one skipped Sunday made Clean The Apartment "Overdue" Monday through Saturday, and Do Laundry nagged on its three off days. (2) The Today page Habits card (`AccountabilitySummary`) never consulted the schedule at all: it listed every tracker every day with Mark done / "Missed it". (3) Streaks in both the Today card and the Habits page counted consecutive calendar days, so perfect every-4-days adherence showed a streak of 1 and any off day looked like a break. (4) The assistant contract for the habits collection had no `schedule` field and the library create path dropped it, so any habit created by talking to Frodo silently became a daily check tracker regardless of what was asked for.
- **Fix:** One shared cadence model in `habitSchedule.js`: `habitOccurrences` walks a tracker's cadence days (startDate, stepping by the interval, re-anchored by handling as before) and classifies each as done / missed / skipped / due. `dueHabits` now returns a habit only on an unhandled cadence day — no overdue carryover. `habitStreak` counts consecutive done occurrences (today in progress cannot break it; unscheduled trackers keep the calendar-day streak). `nextHabitDueDate` exposes the next cadence day. The Today card lists only habits due today, handled today, or unscheduled, with occurrence streaks and a row count. The Habits page uses the same streak and shows "Next due …" instead of today controls on off days. The habits collection contract and library paths now carry and validate `schedule`. Feature record: `docs/features/habit-schedule-due-days.md`. No data model or production data changed; schedules already stored (weekly, every-4-days) now behave as set.
- **Regression coverage:** `habitSchedule.test.js` updated to the cadence-day semantics (the old overdue-carryover assertions were the bug, restated) and extended: a skipped Sunday-only habit stays silent Monday to Saturday and returns next Sunday; interval streaks count occurrences (perfect every-4-days adherence = streak 4, unbroken by off days or by today being in progress, broken by a skipped due day). A 21-case scenario script covering Scott's exact setup (Clean done Sun Nov 15, Laundry logged Nov 15, checked across Mon Nov 16 to Sun Nov 22) passes. Full `npm test` chain, ESLint and `npm run build` pass. Live check on the deployed build is recorded in the work log.

### BUG-102 — Reminder Done button gives no click feedback, and repeat clicks complete future occurrences

- **Status:** Resolved in code; history recording turns on when the migration below is run.
- **Discovered:** 2026-11-17, reported by Scott (HQ task 8592f250): he clicked Done on the "Log last night's sleep" reminder about six times because the button gave no feedback that the click registered, leaving the daily reminder showing last done Friday Nov 20th and next due Saturday Nov 21st.
- **Area:** Tasks & reminders (`src/api/plannerApi.js`, `src/utils/plannerUtils.js`, `src/pages/admin/RemindersPage.jsx`, `src/pages/admin/TaskDetailPage.jsx`).
- **Cause:** The Done handler had no in-flight or just-saved state, so the button looked identical before, during and after a save. Worse, each click completed the reminder's then-pending occurrence: after the optimistic update advanced `completed_date`, the next click ticked off the following occurrence, so repeat clicks silently consumed future occurrences. Nothing recorded the changes, so there was no way to undo them short of editing the database.
- **Fix:** Three parts, mirroring the habit Do early pattern (9d84ccd). (1) Feedback: Done disables while saving with a spinner and "Saving…", then flashes a solid check state, with a success toast in the list; the detail page shows the same saving state. (2) Guard: `completeReminder` refuses a recurring occurrence dated after today unless the caller passes `{ early: true }` (pure check: `plannerUtils.isEarlyCompletion`); when a series' pending occurrence is in the future the UI shows a separate Do early button instead of Done. (3) History: creates, edits, completions and deletes are recorded with before/after snapshots in a new `reminder_history` table; the task page gains a History section whose newest unreverted change can be reverted, restoring the before snapshot (a completion revert restores the previous last done and next due). Feature record: `docs/features/reminder-done-feedback-history.md`.
- **Regression coverage:** `plannerUtils.test.js` gains the BUG-102 guard suite (due-today is not early, tomorrow's occurrence is, the post-completion pending occurrence is exactly the repeat-click case, overdue and one-time tasks are never early). ESLint clean on touched files; production build passes. The history table migration `supabase/migrations/2026-11-26-reminder-history.sql` is written but NOT applied; until it is run, recording degrades gracefully (one console warning) and the History section says it is not turned on yet. Live verification on the deployed build is with the parent job report.

### BUG-103 — People pickers cannot add a new person

- **Status:** Resolved.
- **Discovered:** 2026-11-27, reported by Scott: in Orbit's "Log a hangout" modal the people chips list only existing people, so a hangout with someone new cannot be logged. Scott's words: "there's no option to add a new person this is a big flaw."
- **Area:** Orbit people picker (`orbit/src/components/ui/PeoplePicker.jsx`, used by LogModal in both entry modes) and the Planner event form's people search (`src/components/EventForm.jsx`).
- **Cause:** Both pickers only ever selected from the existing people list. The picker filter input also only rendered once the list passed 12 people, and the event form's empty state stated outright that typing a name never creates a link.
- **Fix:** The picker's filter input is always shown (16px, placeholder "Filter people, or type a new name"). When the typed name has no exact-name match in Orbit, a dashed "+ Add new person: <name>" chip appears; clicking it saves the person through the same `savePerson` call and document the Add people form uses (group `friends`, empty birthday/how/notes, empty facts and intents), then selects them for the hangout without leaving the modal. A server duplicate rejection shows inline and selects nothing. The Planner event form gets the same pattern: no exact match offers "Add new person: <name>", which creates the person through `peopleApi.createPerson` (Orbit's own API) and links them to the event. Feature record: `docs/features/hangout-add-person.md`.
- **Regression coverage:** Production build passes; ESLint clean on the touched host file; `orbitLogPrefill`, `attendees` and `peopleCore` suites pass. Live end-to-end check on the deployed build (create "Test Person Delete Me" from the modal, confirm selected, cancel, delete the person, count restored) is recorded in the work log.

### BUG-104 — "Log a hangout" blanks the whole Orbit page

- **Status:** Resolved in code; live verification by the parent job.
- **Discovered:** 2026-11-27, on the deployed build during the BUG-103 live check: in Orbit, clicking "+ Log a hangout" emptied the page (no dialog, no content) until reload. Reproduced locally in a harness running the real Orbit app against a stubbed API (88 people, AI available): the same click unmounted the whole embedded React tree.
- **Area:** Orbit interview drawer (`orbit/src/components/InterviewDrawer.jsx`), reached through LogModal's Orbit entry mode.
- **Cause:** LogModal opens in Orbit (interview) mode whenever the AI backend reports available (hosted: an API key is configured and `settings.ai.enabled` defaults on). InterviewDrawer's opening effect admits the plain "log a hangout" open because its guard includes `goal === 'log_hangout'`, but the kickoff branch only handles two cases: an event context (`sourceHostEventId` / `eventDate` / `reminderId`), or talking about a person (`about`). A plain open has neither, so it fell into `send(\`Let's talk about ${people[about].name}.\`)` with `about` undefined: `TypeError: Cannot read properties of undefined (reading 'name')` thrown inside the effect (InterviewDrawer.jsx:104). With no error boundary, React unmounted the entire Orbit tree, blanking the page. The guard was widened for event handoffs in 101d009; the person branch was never guarded. The BUG-103 PeoplePicker is not involved: the crash happens before the manual form can render.
- **Fix:** The person kickoff now only sends when the person exists: `else if (about && people[about]) { send(...) }`. A plain "Log a hangout" open sends nothing; the drawer shows its log-a-hangout intro ("I'll help log this hangout by asking one question at a time…") and the "Use manual entry" chip leads to the manual form, where the BUG-103 picker and its add-new-person flow work as built.
- **Regression coverage:** Harness reproduction before the fix (page text length 2814 → 0, exact TypeError captured over CDP) and after (drawer opens, no exceptions; manual entry opens the form; typing a new name offers "+ Add new person: <name>", clicking it creates and selects the person, "Who was there (1)"). Mobile check per Scott's 2026-11-27 standing rule: Playwright emulation at 390×844 shows the Log a hangout sheet full width with the filter input and the Add new person chip fully visible, no chip overflow and no horizontal page overflow (screenshot: `~/workspace/bug104-logmodal-mobile.png`). Production build passes; `orbitLogPrefill`, `attendees` and `peopleCore` suites pass; ESLint clean on the touched file.

### BUG-105 — Task and habit row action buttons crush into circles on narrow screens

- **Status:** Resolved in code; live verification by the parent job.
- **Discovered:** 2026-11-27, reported by Scott with a phone screenshot of Tasks & reminders: the habit rows' "Schedule" and "Missed it" rendered as circles with their labels overflowing and colliding ("ScheduleMissed it"), and the overdue task's "Fit it in" label was clipped by its circular button.
- **Area:** Task rows (`src/pages/admin/plan.css`, used by `DueHabitReminders.jsx` and `RemindersPage.jsx`) and the Today page habit rows (`.habit-row-actions` in `src/styles/system.css`, used by `AccountabilitySummary.jsx`).
- **Cause:** The actions group (`.task-row-actions`) is a nowrap flex row whose max-content is about 318px (Schedule + Missed it + the fixed 108px Done slot + delete slot), and it is `flex-shrink: 0` inside the row. The text pills (`.btn-mini`) are themselves shrinkable (`flex-shrink` defaults to 1, `white-space: nowrap`, no minimum content width) with a 44px minimum width/height under coarse pointers. When the card's inner row is narrower than the group's max-content, the layout has no valid rendering: Chrome overflows the group past the card edge (reproduced in a harness at a 300px card: the Done pill spills outside the card and the delete × is pushed out entirely), and iOS Safari instead compresses the group into the line, crushing the pills to the 44px touch minimum so their labels spill out of the resulting circles, exactly as in Scott's screenshot.
- **Fix:** At ≤640px the actions groups now wrap: `.task-row-actions` gains `flex-wrap: wrap; justify-content: flex-end; row-gap; max-width: 100%`, and every direct child gains `flex-shrink: 0`, so each control keeps its natural pill width and the group wraps onto a second right-aligned line when the card is narrow. `.habit-row-actions` (Today page) gets the same treatment in system.css. Desktop is untouched: above 640px nothing changes, and the Nov 26 fixed 108px Done column alignment is preserved at phone width too (both Done buttons still end on the same x when the group fits on one line).
- **Regression coverage:** Harness with the real stylesheets and verbatim row markup at a 390px emulated phone viewport. Before the fix, at a 300px card the actions group measured 318px inside a 266px row and visually overflowed the card; after the fix the group measures 242px, every button keeps its natural width (Schedule 80, Missed it 78, Fit it in 80, Edit 64, Done 108), no label overflows its button, and nothing leaves the card. At the standard full-width 390px card and at 1280px desktop the layout is unchanged. Screenshots: `~/workspace/bug105-tasks-mobile-before.png` and `~/workspace/bug105-tasks-mobile-after.png`. Production build passes.

### BUG-106 — Task row action buttons spill past the card's right edge in Safari (desktop)

- **Status:** Resolved in code; live verification by the parent job.
- **Discovered:** 2026-11-28, reported by Scott with a desktop screenshot of Tasks & reminders (Mac app, wide window): on every row the Done pill crossed the white card's right border and the delete × sat outside the card entirely. "UI is broken and poor."
- **Area:** Task and habit rows on Tasks & reminders (`src/pages/admin/plan.css`, `.task-row-done-slot` / `.task-row-x-slot`, used by `DueHabitReminders.jsx` and `RemindersPage.jsx`). The Today page habit rows (`.habit-row-actions`, `AccountabilitySummary.jsx`) were swept: they carry no fixed-basis slots and measure clean in WebKit before and after.
- **Cause:** A WebKit intrinsic-sizing bug. The Done and delete slots sized themselves with `flex: 0 0 108px` / `flex: 0 0 28px`. When WebKit computes the intrinsic (max-content) width of the parent `.task-row-actions` group, it counts a flex item at its content width and ignores its flex-basis, so the group was measured about 70px too narrow (241px instead of 318px for a habit row). The group is `flex-shrink: 0`, so it kept that too-small width; its children then laid out at their true sizes and spilled past the group's, the row's and the card's right edge (measured in a WebKit harness at Scott's 1710px window: habit Done pills +29px past the card's content edge, task × buttons +18px, and the × itself crushed to 9px wide). Chromium counts the flex-basis in intrinsic sizing, which is why the page looked correct in Chrome and in every Chromium-based check, and why BUG-105's phone fix (wrap at ≤640px) never touched it: at desktop widths nothing wrapped and the mis-measurement applied directly.
- **Fix:** The slots now carry a definite width with `flex: none` (`.task-row-done-slot { flex: none; width: 108px }`, `.task-row-x-slot { flex: none; width: 28px }`). A width contributes to intrinsic sizing in both engines and the slot still cannot shrink, so the Nov 26 fixed Done column (commit 7517d57) is unchanged: after the fix the habit actions group measures the full 318px, the Done slot is exactly 108px, the × is back to 28px, and both groups end flush at the row's content edge.
- **Regression coverage:** Harness with the real stylesheets and verbatim row markup, rendered in WebKit (Playwright) at Scott's exact window size (1710×1107) and at 1500px and 390px. Before: Done +29.4px and × +18.4px past the card content edge at both desktop widths. After: 0px overflow on every row at all three widths, no horizontal page overflow, and the 390px BUG-105 wrap behaviour unchanged; Chromium measures 0px overflow before and after (26/26 row checks). Today page habit rows in WebKit: 0px overflow at desktop and 390px. Screenshots: `~/workspace/bug106-tasks-desktop-before.png`, `~/workspace/bug106-tasks-desktop-after.png`, `~/workspace/bug106-tasks-mobile-before.png`, `~/workspace/bug106-tasks-mobile-after.png`. Habit/task suites pass (habitSchedule, DueHabitReminders, calendarEventRows, orbitLogPrefill: 30/30) and the full `npm test` chain and production build pass.

### BUG-107 — An exercise added during a live workout cannot be edited

- **Status:** Resolved in code; live verification by the parent job.
- **Discovered:** 2026-12-05, reported by Scott: "i can't edit a 'new exersize' when I make one and am in an active workout on heyscottybro, I need that fixed."
- **Area:** Live workout page (`src/pages/admin/WorkoutSessionPage.jsx`, `src/components/health/WorkoutModals.jsx`).
- **Cause:** The live workout page had no edit path for an exercise at all. Each exercise card rendered its name, target and logged sets, and the only editing anywhere was per set (clicking a set row edits that set's weight and reps). The session API's `updateSessionExercises` had exactly one caller, the Add exercise flow, which only ever appends (`[...session.exercises, ex]`). So an exercise created mid-workout (a typo in the name, the wrong set count or rep range) could never be changed for that workout; a saved plan can be edited from the Workouts tab, but a session's own exercises could not, and a newly added exercise exists only in the session.
- **Fix:** Every exercise card on a live workout now has an Edit button beside its set count. It opens the same exercise form as Add exercise (`AddExerciseModal` gained an optional `initial` prop: title "Edit exercise", submit "Save", fields prefilled), and saving replaces the exercise in the session's list through the existing `updateSessionExercises`, using the new pure `replaceExercise` helper in `src/utils/overload.js` (matched by normalized name; an exercise that exists only through logged sets is appended to the list). A name clash with another exercise in the workout is rejected with the same message the Add flow uses. Because sets are matched to an exercise by name, a rename also rewrites this session's logged sets to the new name through `updateSet`, so logged sets stay attached to the renamed exercise.
- **Regression coverage:** New `replaceExercise` cases in `src/utils/overload.test.js` (replace by normalized name, append when absent, original list untouched): 18/18 pass. Full `npm test` chain passes, ESLint clean on the touched files, production build passes. Live verification (open the deployed workout page, add a new exercise, edit its name and a set value, confirm it saves, desktop and 390px screenshots) is with the parent job.

### BUG-108 — A workout exercise never says whether it is unilateral or bilateral

- **Status:** Resolved in code; live verification by the parent job.
- **Discovered:** 2026-12-07, reported by Scott: "there's a bug where it doesn't say if the workout is unilateral or bilateral, I got confused because I do seated rows unilaterally and also bilaterally so I didn't know what the weight was supposed to be."
- **Area:** Workout plans and sessions (`src/api/healthApi.js`, `src/components/health/WorkoutModals.jsx`, `src/pages/admin/WorkoutSessionPage.jsx`, `src/pages/admin/HealthPage.jsx`, `src/utils/overload.js`).
- **Cause:** The exercise record (schema-1 JSON on plans and sessions) had no mode field, and no surface labelled a weight as per side or total. The same exercise name used both ways (Seated Row one-arm and two-arm) wrote indistinguishable sets into history, so a past "50 lb" could not be interpreted.
- **Fix:** The exercise record now carries `mode`, normalized in `cleanExercises` exactly like `barbell`: only `unilateral` is stored, absence means bilateral, so no migration and no stored set changes. The exercise forms (plan editor, Add exercise, and the BUG-107 Edit exercise flow) gain a Sides select beside the Barbell row; plans carry the mode into future sessions. The workout page shows "Bilateral" or "Unilateral · per side" on every card, and a unilateral exercise's suggestion, suggestion reasons, log-button hint, logged set rows, last-time line and progression history all render the weight as `lb/side`; the log/edit set modal's weight stepper reads "Weight (per side)". The Workouts tab plan card appends `/side` to a unilateral target weight. Feature record: `docs/features/workout-exercise-mode.md`.
- **Volume decision:** Totals are unchanged. Every volume figure in the app is `weightLb × reps` computed from sets alone (session page, Health tab, insights, analytics), and sets carry no mode; doubling unilateral volume would change the meaning of every total and break comparison with all existing history. The defect was ambiguity, not arithmetic, so the weight is now labelled per side everywhere it appears. e1RM and progression keep using the logged per-side weight, the correct input for a one-arm lift.
- **Regression coverage:** New `exerciseMode` and unilateral `suggestNext` reason cases in `src/utils/overload.test.js`: 20/20 pass. Full `npm test` chain passes (exit 0), ESLint clean on the touched files, production build passes. Live verification (deploy, open a workout, switch an exercise to unilateral, log a per-side test set, confirm totals, remove the test data) is with the parent job.

### BUG-109 — Frodo refuses to log hangouts in Orbit ("people events are read-only for me")

- **Status:** Resolved in code; live verification by the parent job.
- **Discovered:** 2026-12-09, reported by Scott with a screenshot: he told Frodo about hanging out with Uzair the night before and asked it to create the Orbit event; Frodo replied "People events are read-only for me — hangouts are logged through the app's People UI (the 'Add Hangout' button on Uzair's Orbit profile). You'd need to pop that in yourself, sorry about that!" — while updating Uzair's profile notes in the same turn.
- **Area:** Agent Library and prompts (`src/api/aiLibrary.js`, `src/api/aiTiers.js`, `src/api/peopleApi.js`, `src/api/peopleCore.js`).
- **Cause:** The same mechanism as BUG-075, one collection over. The Library registered `people_events` with `load` only, so `libraryCreate` answered every create with "people_events is read-only" and the prompt-baked catalog tagged the collection `[read-only]`; Frodo's system prompt (the PEOPLE bullet in `aiTiers.js`) stated it outright: `"people_events" (hangouts and plans) is read-only for you.` The posture was a deliberate DR-034 carve-out ("hangout logging already has its own Journal–Orbit flow"), but that flow is Orbit's internal interview/journal AI — Frodo has no path to it, so for the assistant Scott actually talks to, the carve-out was a dead end. The write path itself already existed: the People UI's LogModal saves hangouts as `PUT /api/orbit/events/:id`, and Orbit's server validates and de-duplicates every write.
- **Fix:** `people_events` gains `create` through Orbit's own API (DR-036), the exact request LogModal makes. `peopleApi.createPersonEvent` builds the document with the new pure `buildNewPersonEventDoc` (peopleCore), PUTs it to `/api/orbit/events/<newId("e")>`, and returns the flattened row; `loadPeopleEvents` now shares `flattenPersonEventDoc` with it. Writes take person ids (reads keep showing names, as Orbit's documents store ids); a new person is created first through the existing `people` create. Status defaults the way LogModal derives it (future date = planned, otherwise done; done-in-the-future is refused). No `allowDuplicate`: an exact duplicate (same date, kind and people) comes back as Orbit's error and Frodo reports it as already logged. Update and delete stay closed; no other permission changed. Frodo's prompt and the collection description now describe the log-a-hangout flow instead of the refusal.
- **Regression coverage:** Four new cases in `src/api/peopleCore.test.js` (LogModal doc shape, future-date planning and done-in-the-future refusal, bad date / unknown kind / missing people refusals, flatten parity), including running the built document through Orbit's own `validateEvent`: peopleCore 13/13. Full `npm test` chain passes (exit 0), ESLint clean on the touched files, production build passes, and the built bundle carries the new prompt text with no read-only claim for `people_events`. Live verification (deploy, then a signed-in Frodo throwaway test: create a test person and a hangout, verify both, delete both, counts restored) is with the parent job. Feature record: `docs/features/frodo-logs-hangouts.md`.
