/**
 * The Library — one generic, token-lean gateway over every collection in the
 * planner, shared by all agent tiers (Frodo/Sam/Gandalf).
 *
 * Instead of one bespoke tool per table (which bloats the prompt and still
 * dumps whole collections into context), the agent browses like a librarian:
 *   - libraryCatalog()  → the card catalog: collections, fields, allowed ops
 *   - libraryQuery()    → filtered, field-projected, row-capped reads
 *   - libraryCreate / libraryUpdate / libraryDelete → validated writes
 *
 * Every write is checked against a per-collection field whitelist (types,
 * enums, required fields) BEFORE touching the API, so bad tool calls are
 * caught here with a corrective message the model can act on — the first
 * rung of the escalation safety net.
 */
import {
  loadReminders, newReminder, updateReminder, deleteReminder,
  loadEvents, newEvent, updateEvent, deleteEvent,
  loadProjects, newProject, updateProject, deleteProject,
  loadJournal, newJournalEntry, updateJournalEntry, deleteJournalEntry,
  loadInitiatives, newInitiative, updateInitiative, deleteInitiative,
  loadEventTypes, newEventType, updateEventType, deleteEventType,
  loadTransactions, newTransaction, updateTransaction, deleteTransaction,
  loadBudgetConfig,
  addRecurringBill, updateRecurringBill, deleteRecurringBill,
  addIncomeSource, updateIncomeSource, deleteIncomeSource,
} from "./plannerApi";
import { loadMembers, deleteMember } from "./hikerApi";
import { getSnippets, createSnippet, updateSnippet, deleteSnippet } from "./snippetsApi";
import { loadBrain, createNode as createBrainNode, updateNode as updateBrainNode, deleteNode as deleteBrainNode } from "./brainApi";
import { loadCourses, createCourse, updateCourse, deleteCourse } from "./coursesApi";
import { loadWorkLog, createWorkLog, updateWorkLog, deleteWorkLog } from "./workLogApi";
import { loadAccountability, saveAccountability } from "./accountabilityApi";
import { validateHabitSchedule } from "../utils/habitSchedule";
import { getConnectionStatus, loadAgentActions } from "./plannerApi";
import { loadGrades } from "./gradesApi";
import { createPerson, createPersonEvent, loadPeople, loadPeopleEvents, updatePerson } from "./peopleApi";
import { PERSON_EVENT_KINDS } from "./peopleCore";
import { loadProfile as loadHealthProfile, loadFood as loadHealthFood, loadWeights as loadHealthWeights, loadHistory as loadLiftHistory } from "./healthApi";
import { loadDocuments } from "./documentsApi";
import { loadReceipts } from "./groceryApi";
import { loadAllWatchers } from "./gapWatchersApi";
import { loadPriceImports } from "./groceryPricesApi";
import { loadAllPlans } from "./mealPlanApi";
import { DEFAULT_CONFIG as UI_BUDGET_DEFAULTS } from "../components/budget/budgetSummary";
import { planReminderRows, normalizeTime } from "../utils/recurrence";
import { toDateStr } from "../utils/plannerUtils";
import {
  expandLibraryOccurrences, filterLibraryRows, hasOnlyExactWhere,
  occurrenceQueryError, searchAcrossCollections, validateLibraryWhere,
} from "./aiQueryCore";
import { HABITS_COLLECTION_CONTRACT } from "../config/assistantContracts";
import { supabase } from "../utils/supabase";
import { uid as authUid } from "./_base";

/**
 * Transaction categories are NOT a constant: the Money space edits them
 * (budget_config.categories) and the UI falls back to budgetSummary's default
 * list. The old hardcoded enum here disagreed with both, so the agent was told
 * "Food" was valid while the UI offered "Groceries". Load at call time.
 */
export async function loadTxCategories() {
  try {
    const cfg = await loadBudgetConfig();
    const cats = Array.isArray(cfg?.categories) ? cfg.categories.filter((c) => typeof c === "string" && c.trim()) : [];
    if (cats.length) return cats;
  } catch (err) {
    console.error("[aiLibrary] couldn't load budget categories, using UI defaults:", err);
  }
  return [...UI_BUDGET_DEFAULTS.categories];
}

const RECUR = ["none", "daily", "weekly", "monthly"];
const SNIPPET_TYPES = ["code", "password", "wifi", "card", "note", "prompt", "other"];

/** Category field shared by transactions + recurring bills: validated against the LIVE list. */
const CATEGORY_FIELD = { type: "enum", dynamic: "categories", required: true, description: "One of Scott's budget categories (live list — see the situation block or query recurring_bills)" };

/* Field spec shorthand: { type, required?, values? (enum), dynamic? (enum resolved at call time), updateOnly?, long? (excluded from default projection) }
 * Collection extras: table? (PostgREST path), maxLimit?, confirmDelete (what a delete destroys), redact(row, opts) (post-read scrub), redactNeeds (columns redact() reads). */
const COLLECTIONS = {
  reminders: {
    table: "reminders",
    description: "Tasks & reminders (recurring supported)",
    dateField: "date",
    searchFields: ["name", "description"],
    defaultFields: ["id", "name", "date", "time", "recurrence", "recur_until", "completed", "project_id"],
    fields: {
      name: { type: "string", required: true },
      date: { type: "date" },
      time: { type: "time", description: "Clock time, HH:MM (24h) or \"8am\" — normalised to HH:MM on save" },
      description: { type: "string", long: true },
      recurrence: { type: "enum", values: RECUR },
      recur_until: { type: "date" },
      recur_times: { type: "number", description: "Occurrence cap PER ROW (a weekly row with recur_times 6 runs 6 weeks)" },
      weekdays: { type: "array", createOnly: true, description: "Weekly schedule on named days, e.g. [\"tue\",\"fri\"] — expands to one weekly row per day" },
      times_per_week: { type: "number", createOnly: true, description: "N times a week with no days named — auto-spaced (2 → Tue+Fri, 3 → Mon/Wed/Fri)" },
      weeks: { type: "number", createOnly: true, description: "How many weeks a weekly schedule runs (sets recur_times on every row)" },
      project_id: { type: "string" },
      course_id: { type: "string", description: "Link to a courses row — makes this a school deadline (shows in School + Plan)" },
      show_on_calendar: { type: "boolean" },
      completed: { type: "boolean", updateOnly: true },
      priority: { type: "enum", values: ["low", "medium", "high"], description: "Task priority (needs the 2026-10-18 task-priority migration; saves drop it until then)" },
      source_type: { type: "string", description: "Connected Pages provenance: what generated this task (event, meal_plan_item, meal_plan_week, watcher). Read-mostly — set by cascades, not by hand." },
      source_id: { type: "string", description: "Connected Pages provenance: the owning record's id" },
      source_key: { type: "string", description: "Connected Pages provenance: the task's role within its source (cook, prep, shopping, brief:…)" },
      generator: { type: "string", description: "Connected Pages provenance: the rule that generated this task" },
      managed_state: { type: "enum", values: ["manual", "generated", "detached"], description: "manual = Scott's own task; generated = cascade-managed; detached = was generated, Scott edited it by hand" },
    },
    load: loadReminders, create: createReminderPlanned, update: updateReminder, remove: deleteReminder,
    echoFields: ["id", "name", "date", "time", "recurrence", "recur_until", "recur_times", "project_id"],
  },
  habits: {
    ...HABITS_COLLECTION_CONTRACT,
    // No `table`: trackers are a jsonb blob inside accountability_state (one
    // row per user), so there is no PostgREST path — reads go through load().
    confirmDelete: "Deleting a habit tracker also wipes ALL of its logged history — every day it was ever checked off is gone with it.",
    load: async () => (await loadAccountability()).trackers,
    create: async (data) => {
      const state = await loadAccountability();
      // BUG-101: carry the schedule the caller asked for — dropping it made
      // every agent-created check tracker silently daily.
      if (data.schedule !== undefined) validateHabitSchedule(data.schedule);
      const tracker = { id: crypto.randomUUID(), name: data.name, emoji: data.emoji || "", color: "var(--accent)", mode: data.mode || "check", created: toDateStr(new Date()), ...(data.schedule !== undefined ? { schedule: data.schedule } : {}) };
      await saveAccountability({ ...state, trackers: [...state.trackers, tracker] });
      return tracker;
    },
    update: async (id, data) => {
      const state = await loadAccountability();
      if (!state.trackers.some((t) => t.id === id)) throw new Error(`no habit tracker with id ${id}`);
      if (data.schedule !== undefined) validateHabitSchedule(data.schedule);
      await saveAccountability({ ...state, trackers: state.trackers.map((t) => (t.id === id ? { ...t, ...data } : t)) });
    },
    remove: async (id) => {
      const state = await loadAccountability();
      await saveAccountability({ ...state, trackers: state.trackers.filter((t) => t.id !== id), logs: state.logs.filter((l) => l.trackerId !== id), misses: state.misses.filter((m) => m.trackerId !== id) });
    },
    echoFields: ["id", "name", "emoji", "mode", "schedule"],
  },
  events: {
    table: "events",
    description: "Calendar events (recurring supported; event_type_id auto-creates dependency tasks)",
    dateField: "date",
    searchFields: ["title", "description"],
    defaultFields: ["id", "title", "date", "start_time", "end_time", "recurrence", "recur_until", "project_id", "event_type_id"],
    fields: {
      title: { type: "string", required: true },
      date: { type: "date", required: true },
      end_date: { type: "date", description: "Last day of a multi-day event (inclusive). Omit for a single day." },
      start_time: { type: "time", description: "HH:MM 24h — when it starts. Omit for all-day." },
      end_time: { type: "time", description: "HH:MM 24h — when it ends" },
      description: { type: "string", long: true },
      project_id: { type: "string" },
      event_type_id: { type: "string" },
      recurrence: { type: "enum", values: RECUR },
      recur_until: { type: "date" },
      recur_times: { type: "number" },
    },
    load: loadEvents, create: newEvent, update: updateEvent, remove: deleteEvent,
    echoFields: ["id", "title", "date", "end_date", "start_time", "end_time", "recurrence", "project_id"],
  },
  projects: {
    table: "projects",
    description: "Projects & nested sub-projects (delete cascades to tasks — needs confirm)",
    searchFields: ["name", "description"],
    defaultFields: ["id", "name", "color", "parent_id"],
    confirmDelete: "Deleting a project removes its tasks and sub-projects.",
    fields: {
      name: { type: "string", required: true },
      description: { type: "string", long: true },
      color: { type: "string" },
      parent_id: { type: "string" },
    },
    load: loadProjects, create: newProject, update: updateProject, remove: deleteProject,
  },
  journal: {
    table: "journal",
    description: "Journal entries (entry body is long — request the 'entry' field only when needed)",
    dateField: "date",
    searchFields: ["title", "entry"],
    defaultFields: ["id", "title", "date", "mood"],
    fields: {
      title: { type: "string", required: true },
      entry: { type: "string", required: true, long: true },
      date: { type: "date" },
      mood: { type: "string", description: "Free-text mood word for the day (the Overseer reads it)" },
    },
    load: loadJournal, create: newJournalEntry, update: updateJournalEntry, remove: deleteJournalEntry,
  },
  initiatives: {
    table: "initiatives",
    description: "Recurring commitments attached to projects",
    searchFields: ["name", "description"],
    defaultFields: ["id", "name", "recurrence", "project_id", "active"],
    fields: {
      name: { type: "string", required: true },
      description: { type: "string", long: true },
      recurrence: { type: "enum", values: ["daily", "weekly", "monthly"] },
      project_id: { type: "string" },
      active: { type: "boolean" },
    },
    load: () => loadInitiatives(), create: newInitiative, update: updateInitiative, remove: deleteInitiative,
  },
  event_types: {
    table: "event_types",
    description: "Event templates with auto-task dependencies (offset_days relative to event date)",
    searchFields: ["name"],
    defaultFields: ["id", "name", "color", "auto_tasks"],
    fields: {
      name: { type: "string", required: true },
      color: { type: "string" },
      auto_tasks: { type: "array" },
    },
    load: loadEventTypes, create: newEventType, update: updateEventType, remove: deleteEventType,
  },
  transactions: {
    table: "transactions",
    description: "Money in/out. type: expense | income | future (planned spend) | savings (money moved to savings — a transfer OUT of spendable cash, NOT an expense; use category 'Savings'). Amounts stored signed automatically.",
    dateField: "date",
    searchFields: ["description", "notes", "category"],
    defaultFields: ["id", "description", "amount", "type", "category", "date"],
    fields: {
      description: { type: "string", required: true },
      amount: { type: "number", required: true },
      type: { type: "enum", values: ["expense", "income", "future", "savings"], required: true },
      category: CATEGORY_FIELD,
      date: { type: "date", required: true },
      notes: { type: "string", long: true },
    },
    load: loadTransactions, create: newTransaction, update: updateTransaction, remove: deleteTransaction,
  },
  recurring_bills: {
    description: "Monthly bills/subscriptions (dueDay = day of month)",
    searchFields: ["name", "notes", "category"],
    defaultFields: ["id", "name", "amount", "category", "dueDay"],
    fields: {
      name: { type: "string", required: true },
      amount: { type: "number", required: true },
      category: CATEGORY_FIELD,
      startDate: { type: "date" },
      dueDay: { type: "number" },
      notes: { type: "string", long: true },
    },
    load: async () => (await loadBudgetConfig()).recurringBills || [],
    create: addRecurringBill, update: updateRecurringBill, remove: deleteRecurringBill,
  },
  income_sources: {
    description: "Recurring monthly income",
    searchFields: ["name", "notes"],
    defaultFields: ["id", "name", "amount", "startDate", "endDate"],
    fields: {
      name: { type: "string", required: true },
      amount: { type: "number", required: true },
      startDate: { type: "date" },
      endDate: { type: "date" },
      notes: { type: "string", long: true },
    },
    load: async () => (await loadBudgetConfig()).incomeSources || [],
    create: addIncomeSource, update: updateIncomeSource, remove: deleteIncomeSource,
  },
  hikers: {
    description: "SJHC hike club members (read + delete only; use search, the list is large)",
    searchFields: ["first", "last", "email"],
    defaultFields: ["id", "first", "last", "email", "attendance"],
    fields: {}, // read-only — no create/update
    load: () => loadMembers(""), loadSearch: (q) => loadMembers(q), remove: deleteMember,
  },
  snippets: {
    table: "snippets",
    description: "The Vault — saved passwords, codes, Wi-Fi logins, cards, notes, prompts. type tells you what it is; value is the stored content. For rows with secret: true the value is WITHHELD from query results unless you pass reveal: true — only do that when Scott explicitly asks for the secret itself.",
    searchFields: ["title", "value", "notes"],
    defaultFields: ["id", "title", "type", "secret", "notes"],
    fields: {
      title: { type: "string", required: true },
      value: { type: "string", required: true, long: true },
      type: { type: "enum", values: SNIPPET_TYPES },
      secret: { type: "boolean" },
      notes: { type: "string", long: true },
    },
    // Secrets never leave the Vault by accident: a secret row's value is
    // replaced unless the query says reveal: true (QF-10 in spirit — the
    // agent transcript is persisted, so a leaked value would be stored twice).
    redactNeeds: ["secret"],
    redact: (row, { reveal } = {}) => (row?.secret === true && !reveal && row.value !== undefined
      ? { ...row, value: "[secret — withheld; re-query with reveal: true if Scott asked for it]" }
      : row),
    load: getSnippets, create: createSnippet, update: updateSnippet, remove: deleteSnippet,
  },
  work_log: {
    table: "work_log",
    description: "Daily work log (Plan › Work): what Scott did, notes, and the project it was for",
    dateField: "date",
    searchFields: ["task", "notes"],
    defaultFields: ["id", "date", "task", "project_id", "minutes"],
    fields: {
      date: { type: "date", required: true },
      task: { type: "string", required: true },
      notes: { type: "string", long: true },
      project_id: { type: "string" },
      minutes: { type: "number" },
    },
    load: loadWorkLog, create: createWorkLog, update: updateWorkLog, remove: deleteWorkLog,
    echoFields: ["id", "date", "task", "project_id", "minutes"],
  },
  courses: {
    table: "courses",
    description: "School courses (School space). Deadlines are reminders with course_id set; grades live in the Grade Tracker. Use this to answer 'what courses is Scott taking' and to tag school deadlines.",
    searchFields: ["code", "name", "instructor"],
    defaultFields: ["id", "code", "name", "term", "instructor", "target_grade"],
    fields: {
      code: { type: "string", required: true },
      name: { type: "string", required: true },
      term: { type: "string" },
      instructor: { type: "string" },
      target_grade: { type: "number" },
    },
    load: () => loadCourses({ includeArchived: true }), create: createCourse, update: updateCourse, remove: deleteCourse,
  },
  brain: {
    table: "brain_nodes",
    description: "Scott's knowledge graph / second brain (Tools › Brain) — notes synced from his Obsidian + Claude memory vault. Each node is a markdown note; body holds its content. Read to recall context about Scott, his projects, and decisions.",
    searchFields: ["title", "body", "slug"],
    defaultFields: ["id", "slug", "title", "type", "tags"],
    fields: {
      slug: { type: "string", required: true },
      title: { type: "string", required: true },
      body: { type: "string", long: true },
      type: { type: "string" },
      tags: { type: "array" },
      source: { type: "string" },
    },
    load: brainLoadNodes, create: createBrainNode, update: updateBrainNode, remove: deleteBrainNode,
  },

  // ── Read-only shelves (query only) ─────────────────────────────────────────
  // Same registration shape; no create/update/remove, so the catalog lists
  // "query" alone and the write tools refuse them with a clear message.
  grades: {
    table: "grades",
    description: "Grade Tracker assessments (School › Grades) — read-only. earned is null until graded; weight is % of the final mark. course is the course code/name text.",
    searchFields: ["course", "name", "feedback"],
    defaultFields: ["id", "course", "name", "earned", "max", "weight"],
    fields: {
      course: { type: "string" },
      name: { type: "string" },
      earned: { type: "number" },
      max: { type: "number" },
      weight: { type: "number" },
      feedback: { type: "string", long: true },
    },
    load: loadGrades,
  },
  // No `table`: the People space (Orbit) keeps each record as a jsonb doc and owns every
  // write (validation, duplicate checks, cascades) through /api/orbit. Reads flatten the
  // docs here; create/update call that same API from peopleApi (DR-034), never the rows.
  people: {
    description: "People Scott knows (People space, the Orbit CRM) — you can add and edit people here; writes go through Orbit's own API, which validates and refuses exact-name duplicates. group is partner/family/friends/sjhc/sjlc/carrick/school/other; how = how he knows them; facts = what he's saved about them (on create/update, pass 'label: value' pairs separated by '; ' — they are appended as saved facts); photo = the person's picture: to set it from a screenshot attached in this conversation, pass the staged path the conversation gives you and it is saved permanently as their picture; an empty string clears it; open_items = to-dos and gift ideas (read-only summary — save follow-ups in notes instead). No delete: removing a person stays Scott's call in the People UI.",
    searchFields: ["name", "how", "notes", "facts", "open_items"],
    defaultFields: ["id", "name", "group", "how", "birthday", "photo"],
    fields: {
      name: { type: "string", required: true },
      group: { type: "enum", values: ["partner", "family", "friends", "sjhc", "sjlc", "carrick", "school", "other"] },
      how: { type: "string" },
      birthday: { type: "string", description: "YYYY-MM-DD, or MM-DD with no year" },
      notes: { type: "string", long: true },
      photo: { type: "string", description: "The person's picture: a staged screenshot path from this conversation, an existing People picture path, or an empty string to clear it" },
      facts: { type: "string", long: true },
      open_items: { type: "string", long: true },
    },
    load: loadPeople,
    create: createPerson,
    update: updatePerson,
  },
  // Writable through Orbit's own API, exactly like `people` (DR-036): logging a
  // hangout is the same PUT the People UI's LogModal makes, so Orbit's
  // validation, unknown-person refusal and duplicate refusal govern it.
  people_events: {
    description: "Time Scott spent with people (People space): hangouts, calls, texts, plans — you can log new ones with create_item, through Orbit's own API (this is how a hangout gets recorded in Orbit). Reads show people as names; on create, people = an array of person ids from the people collection — query people for the id first, and create the person there first if they're new. title defaults to the kind. status defaults to planned for a future date, done otherwise; a future date can only be planned. An exact duplicate (same date, kind and people) is refused by Orbit — report it as already logged, never force it. No update or delete: corrections stay Scott's call in the People UI.",
    dateField: "date",
    searchFields: ["title", "kind", "people", "notes"],
    defaultFields: ["id", "date", "title", "kind", "people", "status"],
    fields: {
      date: { type: "date", required: true },
      title: { type: "string" },
      kind: { type: "enum", values: PERSON_EVENT_KINDS, description: "The occasion kind; defaults to Hangout" },
      status: { type: "enum", values: ["done", "planned", "skipped"] },
      people: { type: "array", required: true, description: "On create: an array of person ids from the people collection. Reads return the people's names as text instead." },
      notes: { type: "string", long: true },
    },
    load: loadPeopleEvents,
    create: createPersonEvent,
  },
  gap_watchers: {
    description: "Connected Pages gap watchers — read-only. One row per watcher episode: watcher_key (meals-week, grocery-budget-week), scope_id (the week start), status (active, resolved, suppressed, expired), and the reminder it raised. Watchers are driven by the app, not by hand.",
    dateField: "scope_start",
    searchFields: ["watcher_key", "scope_id", "status"],
    defaultFields: ["id", "watcher_key", "scope_id", "scope_start", "status", "episode", "reminder_id"],
    fields: {
      watcher_key: { type: "string" },
      scope_type: { type: "string" },
      scope_id: { type: "string" },
      scope_start: { type: "date" },
      scope_end: { type: "date" },
      status: { type: "enum", values: ["active", "resolved", "suppressed", "expired"] },
      episode: { type: "number" },
      reminder_id: { type: "string" },
    },
    load: loadAllWatchers,
  },
  grocery_price_imports: {
    description: "Connected Pages grocery price snapshots — read-only. One row per imported dataset (source, capture date, row/rejected counts, status imported or superseded). Meal Plan costs come from the active import's items.",
    dateField: "captured_at",
    searchFields: ["source_name", "status"],
    defaultFields: ["id", "source_name", "captured_at", "row_count", "rejected_count", "status"],
    fields: {
      source_name: { type: "string" },
      captured_at: { type: "date" },
      imported_at: { type: "date" },
      row_count: { type: "number" },
      rejected_count: { type: "number" },
      status: { type: "enum", values: ["imported", "failed", "superseded"] },
    },
    load: loadPriceImports,
  },
  meal_plans: {
    description: "Connected Pages week meal plans — read-only. One row per week (week_start, status draft/ready/completed/cancelled, chosen shopping store). Items, shopping, and costs live behind the Meal Plan tab in Health.",
    dateField: "week_start",
    searchFields: ["status", "shopping_store_name"],
    defaultFields: ["id", "week_start", "status", "shopping_store_name"],
    fields: {
      week_start: { type: "date" },
      status: { type: "enum", values: ["draft", "ready", "completed", "cancelled"] },
      shopping_store_key: { type: "string" },
      shopping_store_name: { type: "string" },
    },
    load: loadAllPlans,
  },
  // Health space (Achilles, DR-018) — read-only here; log_food / log_weight write.
  food_log: {
    description: "What Scott ate (Health › Food), last 90 days — read-only; use log_food to add. calories and grams per entry.",
    dateField: "date",
    searchFields: ["name", "description"],
    defaultFields: ["id", "date", "meal_type", "name", "calories", "protein_g"],
    fields: {
      date: { type: "date" },
      meal_type: { type: "enum", values: ["breakfast", "lunch", "dinner", "snack"] },
      name: { type: "string" },
      description: { type: "string", long: true },
      calories: { type: "number" },
      protein_g: { type: "number" },
      carbs_g: { type: "number" },
      fat_g: { type: "number" },
    },
    load: async () => {
      const p = await loadHealthProfile();
      const since = new Date(); since.setDate(since.getDate() - 90);
      return loadHealthFood(p.id, { from: toDateStr(since) });
    },
  },
  body_weight: {
    description: "Scott's weigh-ins in pounds (Health › Body) — read-only; use log_weight to add.",
    dateField: "date",
    searchFields: ["note"],
    defaultFields: ["id", "date", "weight_lb", "note"],
    fields: { date: { type: "date" }, weight_lb: { type: "number" }, note: { type: "string" } },
    load: async () => {
      const p = await loadHealthProfile();
      return (await loadHealthWeights(p.id)).map((w) => ({ id: w.id, date: w.date, weight_lb: w.weightLb, note: w.note }));
    },
  },
  workout_sets: {
    description: "Every set Scott has lifted (Health › Workouts) — read-only. One row per set: exercise, weight_lb × reps, the workout's date. Workouts are run live in Health.",
    dateField: "date",
    searchFields: ["exercise"],
    defaultFields: ["date", "exercise", "set_number", "weight_lb", "reps"],
    maxLimit: 100,
    fields: { date: { type: "date" }, exercise: { type: "string" }, set_number: { type: "number" }, weight_lb: { type: "number" }, reps: { type: "number" }, rpe: { type: "number" } },
    load: async () => (await loadLiftHistory()).map((s) => ({
      id: s.id, date: toDateStr(new Date(s.startedAt)), exercise: s.exercise, set_number: s.setNumber, weight_lb: s.weightLb, reps: s.reps, rpe: s.rpe,
    })),
  },
  documents: {
    table: "documents",
    description: "Uploaded documents (School › Documents / Vault) — owner-scoped metadata search. To find saved Frodo screenshots, query documents including id, name, filename, description, tags and mime_type; description holds the user's chat context. Cite a match with /admin/vault?tab=documents&open=<id> using its real id. Images open in the Documents preview and are not readable through read_document. For a specific PDF, DOCX or TXT, use read_document with its id and question; reading is bounded and returns cited excerpts. Scanned PDFs and other formats are not readable.",
    searchFields: ["name", "filename", "description"],
    defaultFields: ["id", "name", "filename", "mime_type", "size_bytes", "tags", "created_at"],
    fields: {
      name: { type: "string" },
      filename: { type: "string" },
      mime_type: { type: "string" },
      size_bytes: { type: "number" },
      description: { type: "string", long: true },
      tags: { type: "array" },
    },
    load: loadDocuments,
  },
  receipts: {
    // No `table`: the loader joins the store name + item count, which the raw
    // grocery_receipts row doesn't carry.
    description: "Grocery receipts (Money › Receipts) — read-only. One row per shop: store_name, purchase_date, total, and how many line items were read.",
    dateField: "purchase_date",
    searchFields: ["store_name"],
    defaultFields: ["id", "purchase_date", "store_name", "subtotal", "total", "item_count"],
    fields: {
      purchase_date: { type: "date" },
      store_name: { type: "string" },
      subtotal: { type: "number" },
      total: { type: "number" },
      item_count: { type: "number" },
    },
    load: loadReceipts,
  },
  agent_actions: {
    table: "agent_actions",
    description: "The agents' own audit trail — read-only, most recent 50 at most. Every write tool call by any agent (tool, collection, item_id, ok/error). Use it to check what you or another agent already did before repeating it.",
    dateField: "created_at",
    maxLimit: 50,
    searchFields: ["tool", "collection", "error"],
    defaultFields: ["id", "agent_id", "tool", "collection", "item_id", "status", "error", "created_at"],
    fields: {
      agent_id: { type: "string" },
      tool: { type: "string" },
      collection: { type: "string" },
      item_id: { type: "string" },
      status: { type: "enum", values: ["ok", "error"] },
      error: { type: "string", long: true },
      args: { type: "string", long: true },
    },
    load: () => loadAgentActions(50),
  },
};

// brain_nodes loader: the library expects an array of rows.
async function brainLoadNodes() {
  const { nodes } = await loadBrain();
  return nodes;
}

export const COLLECTION_NAMES = Object.keys(COLLECTIONS);

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const MAX_STR = 280;
const OCCURRENCE_FIELDS = ["source_id", "source_date", "occurrence_date", "is_occurrence", "span_day", "span_total", "first_day", "last_day"];
// Vault content is deliberately not included. Global discovery must never turn
// a broad question into an accidental secret search/reveal path.
const GLOBAL_SEARCH_COLLECTIONS = Object.freeze(COLLECTION_NAMES.filter((name) => !["snippets", "agent_actions"].includes(name)));
const whereUsesField = (where, field) => Object.entries(where || {}).some(([key, value]) => key === field || (key === "or" && Array.isArray(value) && value.some((alternative) => whereUsesField(alternative, field))));

const truncate = (v) => (typeof v === "string" && v.length > MAX_STR ? `${v.slice(0, MAX_STR)}…` : v);

function project(row, fields) {
  const out = { id: row.id };
  fields.forEach((f) => { if (f !== "id" && row[f] !== undefined) out[f] = truncate(row[f]); });
  return out;
}

/**
 * Coerce the tool's `data` argument into a plain field→value object.
 * Some tool-call paths wrap the object in a single-element array
 * (e.g. `[{ name: "x" }]`), which made Object.entries() read positional
 * indexes as field names and reject every real field as "unknown". Unwrap
 * that case; reject anything else that isn't a plain object.
 */
function normalizeData(data) {
  if (Array.isArray(data)) {
    if (data.length === 1 && data[0] && typeof data[0] === "object" && !Array.isArray(data[0])) return data[0];
    return null; // a real array isn't a valid record body
  }
  if (data && typeof data === "object") return data;
  return null;
}

/** A real calendar date — "2026-02-31" has the right shape but isn't one. */
export function isRealDate(v) {
  const s = String(v ?? "");
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Resolve enums that depend on live data (budget categories) once per write. */
async function resolveDynamicEnums(spec) {
  const out = {};
  for (const [k, f] of Object.entries(spec.fields)) {
    if (f.dynamic === "categories") out[k] = await loadTxCategories();
  }
  return out;
}

/** enums: { field: [...] } for dynamic enum fields (from resolveDynamicEnums). */
function validate(spec, data, { partial, enums = {} }) {
  const errors = [];
  const clean = {};
  const allowed = Object.keys(spec.fields);
  const record = normalizeData(data);
  if (record === null) {
    return { errors: [`data must be an object of field values (got ${Array.isArray(data) ? "an array" : typeof data})`], clean };
  }
  for (const [k, v] of Object.entries(record)) {
    const f = spec.fields[k];
    if (!f) { errors.push(`unknown field "${k}" — allowed: ${allowed.join(", ")}`); continue; }
    if (!partial && f.updateOnly) { errors.push(`"${k}" can only be set on update`); continue; }
    if (partial && f.createOnly) { errors.push(`"${k}" can only be set on create — edit date/recurrence directly instead`); continue; }
    if (v == null) { clean[k] = v; continue; }
    if (f.type === "enum") {
      const values = f.dynamic ? (enums[k] || []) : f.values;
      if (!values.includes(v)) errors.push(`${k} must be one of: ${values.join(" | ")}`);
    }
    else if (f.type === "number" && Number.isNaN(Number(v))) errors.push(`${k} must be a number`);
    else if (f.type === "date" && !isRealDate(v)) errors.push(`${k} must be a real calendar date, YYYY-MM-DD (got "${v}")`);
    else if (f.type === "time") {
      // Accept "8am" / "8:30 pm" / "20:30", store HH:MM 24h only.
      const t = normalizeTime(v);
      if (!t) { errors.push(`${k} must be a clock time as HH:MM (24h), e.g. "08:30" or "20:15" (got "${v}")`); continue; }
      clean[k] = t;
      continue;
    }
    else if (f.type === "array" && !Array.isArray(v)) errors.push(`${k} must be an array`);
    else if (f.type === "boolean" && typeof v !== "boolean") errors.push(`${k} must be true or false`);
    clean[k] = v;
  }
  if (!partial) {
    for (const [k, f] of Object.entries(spec.fields)) {
      if (f.required && (clean[k] == null || clean[k] === "")) errors.push(`missing required field "${k}"`);
    }
  }
  return { errors, clean };
}

function getSpec(collection) {
  const spec = COLLECTIONS[collection];
  if (!spec) throw new Error(`unknown collection "${collection}" — one of: ${COLLECTION_NAMES.join(", ")}`);
  return spec;
}

/** Catalog rendering of one field's type: "enum (a|b)", "enum (live budget categories)", "date*", "time". */
const fieldTypeLabel = (f) =>
  `${f.type}${f.required ? "*" : ""}${f.dynamic === "categories" ? " (live budget categories)" : f.values ? ` (${f.values.join("|")})` : ""}`;

/** The card catalog. Counts are optional because they require loading every shelf. */
export async function libraryCatalog({ include_counts = false } = {}) {
  const catalog = {};
  for (const [name, spec] of Object.entries(COLLECTIONS)) {
    catalog[name] = {
      description: spec.description,
      fields: Object.fromEntries(Object.entries(spec.fields).map(([k, f]) => [k, fieldTypeLabel(f)])),
      operations: [
        "query",
        ...(spec.create ? ["create"] : []),
        ...(spec.update ? ["update"] : []),
        ...(spec.remove ? ["delete"] : []),
      ],
    };
    if (include_counts) {
      try { catalog[name].count = (await spec.load()).length; }
      catch (err) { catalog[name].count_error = err.message; }
    }
  }
  return { collections: catalog };
}

/**
 * Server-side query path (Phase 5): for collections that map 1:1 to a table,
 * push where/search/date/order/limit down to PostgREST instead of loading the
 * whole table into the browser and filtering in JS. Falls back to the legacy
 * in-JS path on any error (offline/local mode/odd filters).
 */
async function queryTable(spec, { fields, where, search, date_from, date_to, limit, offset = 0, order_by, direction, mode = "rows", reveal = false }) {
  const userId = await authUid();
  const lim = Math.min(Number(limit) || DEFAULT_LIMIT, spec.maxLimit || MAX_LIMIT);
  const wanted = Array.isArray(fields) && fields.length
    ? ["id", ...fields.filter((f) => f !== "id" && (spec.fields[f] || spec.defaultFields.includes(f)))]
    : spec.defaultFields;
  // Columns the redaction hook needs even when the caller didn't ask for them.
  const selectCols = [...new Set([...wanted, ...(spec.redactNeeds || [])])].join(",");
  const scrub = (r) => (spec.redact ? spec.redact(r, { reveal }) : r);
  const asc = (direction || spec.defaultDirection) !== "desc";

  const apply = (q) => {
    q = q.eq("user_id", userId);
    if (where && typeof where === "object") {
      for (const [k, v] of Object.entries(where)) {
        if (k !== "id" && !spec.fields[k] && !spec.defaultFields.includes(k)) throw new Error(`unknown field "${k}"`);
        q = q.eq(k, v);
      }
    }
    if (search && spec.searchFields?.length) {
      const safe = String(search).replace(/[%,()]/g, " ").trim();
      if (safe) q = q.or(spec.searchFields.map((f) => `${f}.ilike.%${safe}%`).join(","));
    }
    if (spec.dateField && date_from) q = q.gte(spec.dateField, date_from);
    if (spec.dateField && date_to) q = q.lte(spec.dateField, date_to);
    return q;
  };

  if (mode === "count") {
    const { count, error } = await apply(supabase.from(spec.table).select("id", { count: "exact", head: true }));
    if (error) throw error;
    return { collection: spec.__name, count: count ?? 0 };
  }

  if (mode === "summary") {
    const { count, error } = await apply(supabase.from(spec.table).select("id", { count: "exact", head: true }));
    if (error) throw error;
    const { data: sample, error: e2 } = await apply(supabase.from(spec.table).select(selectCols)).limit(5);
    if (e2) throw e2;
    const out = { collection: spec.__name, count: count ?? 0, sample: (sample || []).map((r) => project(scrub(r), wanted)) };
    if (spec.dateField && count > 0) {
      const { data: lo } = await apply(supabase.from(spec.table).select(spec.dateField)).order(spec.dateField, { ascending: true }).limit(1);
      const { data: hi } = await apply(supabase.from(spec.table).select(spec.dateField)).order(spec.dateField, { ascending: false }).limit(1);
      if (lo?.[0]) out.earliest = lo[0][spec.dateField];
      if (hi?.[0]) out.latest = hi[0][spec.dateField];
    }
    return out;
  }

  let q = apply(supabase.from(spec.table).select(selectCols, { count: "exact" }));
  q = q.order(order_by && (spec.fields[order_by] || spec.defaultFields.includes(order_by)) ? order_by : (spec.dateField || "created_at"), { ascending: asc });
  q = q.range(offset, offset + lim - 1);
  const { data, count, error } = await q;
  if (error) throw error;
  const capped = spec.maxLimit && (count ?? 0) > spec.maxLimit;
  return {
    collection: spec.__name,
    total: count ?? (data || []).length,
    returned: (data || []).length,
    ...((count ?? 0) > offset + lim && !capped ? { next_offset: offset + lim } : {}),
    ...(capped ? { note: `this collection serves at most the ${spec.maxLimit} most recent rows` } : {}),
    items: (data || []).map((r) => project(scrub(r), wanted)),
  };
}

export async function libraryQuery({ collection, fields, where, search, date_from, date_to, limit, offset = 0, order_by, direction, mode = "rows", reveal = false, expand_occurrences = false }) {
  const spec = getSpec(collection);
  const whereError = validateLibraryWhere(spec, where);
  if (whereError) return { error: whereError };
  const occurrenceError = occurrenceQueryError(collection, expand_occurrences, date_from, date_to);
  if (occurrenceError) return { error: occurrenceError };
  if (expand_occurrences && whereUsesField(where, spec.dateField)) {
    return { error: `When expand_occurrences is true, use date_from/date_to for occurrence dates instead of filtering the seed ${spec.dateField} field.` };
  }
  let warning;
  // PostgREST can faithfully express the historic exact-match form. Rich
  // predicates and generated occurrences deliberately use one shared local
  // predicate so online and fallback answers cannot disagree.
  if (spec.table && !expand_occurrences && hasOnlyExactWhere(where)) {
    try {
      return await queryTable({ ...spec, __name: collection }, { fields, where, search, date_from, date_to, limit, offset, order_by, direction, mode, reveal });
    } catch (err) {
      // QF-3: never swallow. Log it, then answer from the in-JS path and SAY
      // that we did — a server-side failure the agent can't see is how "the
      // query worked" turns into a wrong answer.
      console.error(`[aiLibrary] server-side query on "${collection}" failed; answering from a full in-browser load:`, err);
      warning = `server-side query failed (${err?.message || err}); this answer comes from a full in-browser load of ${collection}${getConnectionStatus() === false ? " — Supabase is unreachable, so it may be THIS BROWSER's local copy only" : ""}.`;
    }
  } else if (spec.table) {
    warning = expand_occurrences
      ? "occurrences were generated locally from authenticated source records; no generated occurrence was stored."
      : "rich filters were evaluated after an authenticated collection load so every operator has identical fallback semantics.";
  }

  // Hikers can filter server-side on search — cheaper than loading the whole club.
  let rows = search && spec.loadSearch ? await spec.loadSearch(search) : await spec.load();
  if (spec.redact) rows = rows.map((r) => spec.redact(r, { reveal }));
  const withWarning = (out) => (warning ? { ...out, warning } : out);

  rows = filterLibraryRows(rows, where);
  if (search && !spec.loadSearch) {
    const q = search.toLowerCase();
    rows = rows.filter((r) => spec.searchFields.some((f) => String(r[f] || "").toLowerCase().includes(q)));
  }
  if (!expand_occurrences && spec.dateField && (date_from || date_to)) {
    rows = rows.filter((r) => {
      const d = r[spec.dateField];
      if (!d) return false;
      return (!date_from || d >= date_from) && (!date_to || d <= date_to);
    });
  }
  if (expand_occurrences) {
    // Date filtering must happen AFTER expansion: filtering the seed row first
    // is the exact bug that hid a weekly event from its actual occurrence day.
    rows = expandLibraryOccurrences(collection, rows, date_from, date_to);
  }
  if (order_by) {
    const dir = direction === "desc" ? -1 : 1;
    rows = rows.slice().sort((a, b) => String(a[order_by] ?? "").localeCompare(String(b[order_by] ?? "")) * dir);
  }

  if (mode === "count") return withWarning({ collection, count: rows.length });

  if (mode === "summary") {
    const dates = spec.dateField ? rows.map((r) => r[spec.dateField]).filter(Boolean).sort() : [];
    return withWarning({
      collection,
      count: rows.length,
      ...(dates.length ? { earliest: dates[0], latest: dates[dates.length - 1] } : {}),
      sample: rows.slice(0, 5).map((r) => project(r, spec.defaultFields)),
    });
  }

  const lim = Math.min(Number(limit) || DEFAULT_LIMIT, spec.maxLimit || MAX_LIMIT);
  const wanted = Array.isArray(fields) && fields.length
    ? fields.filter((f) => f === "id" || spec.fields[f] || spec.defaultFields.includes(f) || (expand_occurrences && OCCURRENCE_FIELDS.includes(f)))
    : [...spec.defaultFields, ...(expand_occurrences ? OCCURRENCE_FIELDS : [])];
  const page = rows.slice(offset, offset + lim);
  return withWarning({
    collection,
    total: rows.length,
    returned: page.length,
    ...(rows.length > offset + lim ? { next_offset: offset + lim } : {}),
    items: page.map((r) => project(r, wanted)),
  });
}

/**
 * Read-only workspace retrieval. The optional queryCollection seam lets the
 * deterministic fan-out/ranking contract be tested without a browser session.
 */
export async function libraryGlobalSearch({ query, collections, limit = 20 } = {}, { queryCollection = libraryQuery } = {}) {
  return searchAcrossCollections({ query, collections, limit, availableCollections: GLOBAL_SEARCH_COLLECTIONS, queryCollection, maxLimit: MAX_LIMIT });
}

/**
 * Find one row by id, or null. Table-backed shelves ask PostgREST (scoped to
 * the user); blob/derived shelves scan their loader. Used to verify writes
 * actually had a target — the APIs' update/delete calls return nothing useful
 * when 0 rows match, which is how "updated!" got reported for a bad id.
 */
async function findRow(spec, id) {
  if (spec.table && getConnectionStatus() !== false) {
    try {
      const userId = await authUid();
      const { data, error } = await supabase.from(spec.table).select(selectForEcho(spec)).eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw error;
      return data || null;
    } catch (err) {
      console.error(`[aiLibrary] lookup of ${spec.table}/${id} failed; falling back to a full load:`, err);
    }
  }
  const rows = await spec.load();
  return rows.find((r) => String(r.id) === String(id)) || null;
}

const selectForEcho = (spec) => [...new Set(["id", ...(spec.echoFields || spec.defaultFields || [])])].join(",");

const localOnlyWarning = () => (getConnectionStatus() === false
  ? "Supabase was unreachable — this was saved to THIS BROWSER's local storage only and will not appear on other devices. Tell Scott plainly."
  : undefined);

/** Reminders: derive dates/time/spacing deterministically, then insert one row per planned occurrence. */
async function createReminderPlanned(clean) {
  const now = new Date();
  let plan;
  try {
    plan = planReminderRows(clean, { todayStr: toDateStr(now), nowMinutes: now.getHours() * 60 + now.getMinutes() });
  } catch (e) {
    throw new Error(`reminder not created: ${e.message}`, { cause: e });
  }
  const rows = [];
  for (const r of plan.rows) rows.push(await newReminder(r));
  const first = rows[0] || {};
  return { ...first, _rows: rows, _notes: plan.notes };
}

function echo(spec, row) {
  if (!row || typeof row !== "object") return undefined;
  const keys = spec.echoFields || spec.defaultFields || ["id"];
  const out = {};
  for (const k of keys) if (row[k] != null) out[k] = row[k];
  return out;
}

export async function libraryCreate({ collection, data }) {
  const spec = getSpec(collection);
  if (!spec.create) return { error: `${collection} is read-only` };
  const enums = await resolveDynamicEnums(spec);
  const { errors, clean } = validate(spec, data, { partial: false, enums });
  if (errors.length) return { error: `validation failed: ${errors.join("; ")}` };
  const created = await spec.create(clean);
  const result = { success: true, ...(created?.id ? { id: created.id } : {}) };
  // Echo what was actually stored so the model confirms real values, not what it hoped it sent.
  if (Array.isArray(created?._rows) && created._rows.length > 1) result.created = created._rows.map((r) => echo(spec, r));
  else if (created) result.created = echo(spec, created);
  if (created?._notes?.length) result.notes = created._notes;
  const warning = localOnlyWarning();
  if (warning) result.warning = warning;
  return result;
}

export async function libraryUpdate({ collection, id, data }) {
  const spec = getSpec(collection);
  if (!spec.update) return { error: `${collection} cannot be updated` };
  if (!id) return { error: "id is required — get it from query first" };
  const enums = await resolveDynamicEnums(spec);
  const { errors, clean } = validate(spec, data, { partial: true, enums });
  if (errors.length) return { error: `validation failed: ${errors.join("; ")}` };
  if (!Object.keys(clean).length) return { error: "no fields to update" };
  // Verify the target exists BEFORE writing: the underlying update matches 0
  // rows silently for a wrong id, and this used to report success anyway.
  const before = await findRow(spec, id);
  if (!before) return { error: `no row with id ${id} in ${collection} — query for the real id first` };
  await spec.update(id, clean);
  const after = await findRow(spec, id);
  const result = { success: true, id, updated: Object.keys(clean) };
  if (after) result.now = echo(spec, after);
  else result.warning = `the update ran, but ${collection}/${id} could not be read back afterwards — confirm it in the UI before telling Scott it's done`;
  const warning = localOnlyWarning();
  if (warning) result.warning = result.warning ? `${result.warning}. ${warning}` : warning;
  return result;
}

const DEFAULT_CONFIRM = "Deletes are permanent — there is no undo.";

export async function libraryDelete({ collection, id, confirm }) {
  const spec = getSpec(collection);
  if (!spec.remove) return { error: `${collection} cannot be deleted` };
  if (!id) return { error: "id is required — get it from query first" };
  const target = await findRow(spec, id);
  if (!target) return { error: `no row with id ${id} in ${collection} — nothing was deleted; query for the real id first` };
  // EVERY delete needs confirm: true — the tool result names exactly what
  // would go so the agent can put a real question to Scott, not a vague one.
  if (confirm !== true) {
    return {
      error: `NOT deleted — confirmation required. ${spec.confirmDelete || DEFAULT_CONFIRM} Tell Scott exactly what would be deleted (below), get a clear yes, then retry with confirm: true.`,
      would_delete: { collection, ...echo(spec, target) },
    };
  }
  await spec.remove(id);
  const still = await findRow(spec, id);
  if (still) return { error: `delete ran but ${collection}/${id} is still there — the API reported no error; check the UI and tell Scott it did NOT delete` };
  const result = { success: true, deleted: { collection, ...echo(spec, target) } };
  const warning = localOnlyWarning();
  if (warning) result.warning = warning;
  return result;
}

/** Compact catalog block baked into the system prompt so the model knows the shelves without spending a tool call. */
export function catalogPromptBlock() {
  return Object.entries(COLLECTIONS)
    .map(([name, spec]) => {
      const fields = Object.entries(spec.fields)
        .map(([k, f]) => `${k}${f.required ? "*" : ""}${f.dynamic === "categories" ? "(live budget categories)" : f.values ? `(${f.values.join("|")})` : ""}`)
        .join(", ");
      const ro = !spec.create && !spec.update && !spec.remove ? " [read-only]" : "";
      return `- ${name}${ro}: ${spec.description}${fields ? ` — fields: ${fields}` : ""}`;
    })
    .join("\n");
}
