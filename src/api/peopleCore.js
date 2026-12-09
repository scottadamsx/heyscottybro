// src/api/peopleCore.js — pure document logic for agent writes to the People
// space (Orbit). peopleApi.js does the IO; everything here is testable without
// a session. Shapes mirror what Orbit's own validation accepts
// (orbit/src/lib/validate.js) and what the People UI's Add People form saves.
import { KINDS } from "../../orbit/src/lib/constants.js";
import { isYMD } from "../../orbit/src/lib/validate.js";

/** The same summary strings the Library's people reads show (peopleApi). */
export const factText = (facts = []) => facts.map((f) => `${f.k}: ${f.v}`).join("; ");
export const intentText = (intents = []) =>
  intents.filter((i) => !i.done).map((i) => `${i.kind === "gift" ? "gift idea" : "to-do"}: ${i.text}${i.due ? ` (due ${i.due})` : ""}`).join("; ");

/** One Orbit person document flattened into the Library's read-model row. */
export function flattenPersonDoc(id, doc = {}) {
  return {
    id,
    name: doc.name,
    group: doc.group,
    how: doc.how || "",
    birthday: doc.birthday || "",
    notes: doc.notes || "",
    photo: doc.photo || "",
    facts: factText(doc.facts),
    open_items: intentText(doc.intents),
  };
}

/** Scalar person fields an agent write may set; facts are handled separately. */
export const PERSON_SCALAR_FIELDS = ["name", "group", "birthday", "how", "notes", "photo"];

/**
 * The Library's flattened people fields are a read model. Scalars and facts
 * round-trip safely; intents (shown as open_items) do not — they carry ids,
 * kinds and due dates the summary string cannot reproduce. Refuse them loudly
 * instead of silently dropping or mangling someone's to-dos.
 */
function guardWriteData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("person data must be an object of field values");
  }
  if (data.open_items !== undefined) {
    throw new Error("open_items is a read-only summary — save follow-ups in notes instead; Orbit intents keep their own ids and due dates");
  }
  if (data.photo !== undefined && typeof data.photo !== "string") {
    throw new Error("photo must be a stored image path (text) or an empty string to clear it");
  }
}

/** "Work: Anderson's Butcher; Gym: wants to train together" → [{ k, v }, …]. */
export function parseFactsString(text) {
  if (text == null || text === "") return [];
  if (typeof text !== "string") throw new Error('facts must be text like "label: value; label: value"');
  return text.split(";").map((s) => s.trim()).filter(Boolean).map((segment) => {
    const colon = segment.indexOf(":");
    const k = colon < 0 ? "" : segment.slice(0, colon).trim();
    const v = colon < 0 ? "" : segment.slice(colon + 1).trim();
    if (!k || !v) throw new Error(`fact "${segment}" needs a label and a value, like "Work: Anderson's Butcher"`);
    return { k, v };
  });
}

/** The document the People UI's Add People form saves, built from Library fields. */
export function buildNewPersonDoc(data, nowIso) {
  guardWriteData(data);
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (!name) throw new Error("a new person needs a name");
  return {
    name,
    group: data.group || "other",
    birthday: data.birthday || "",
    how: data.how || "",
    notes: data.notes || "",
    photo: data.photo || "",
    facts: parseFactsString(data.facts),
    intents: [],
    createdAt: nowIso,
  };
}

/**
 * Merge Library fields onto the person's current Orbit document. Only the
 * named scalars change; parsed facts append (Orbit's save de-duplicates exact
 * repeats); intents, createdAt and linked facts are preserved untouched.
 */
export function mergePersonUpdate(doc, data) {
  guardWriteData(data);
  const next = { ...doc };
  for (const k of PERSON_SCALAR_FIELDS) if (data[k] !== undefined) next[k] = data[k];
  if (data.facts !== undefined) next.facts = [...(doc.facts || []), ...parseFactsString(data.facts)];
  return next;
}

/** Orbit's occasion kinds (Hangout, Call, Text, …) — the LogModal's Select options. */
export const PERSON_EVENT_KINDS = KINDS.map((k) => k.id);
export const PERSON_EVENT_STATUSES = ["done", "planned", "skipped"];

/** One Orbit event document flattened into the Library's read-model row. */
export function flattenPersonEventDoc(id, doc = {}, namesById = {}) {
  return {
    id,
    date: doc.date,
    title: doc.title,
    kind: doc.kind,
    status: doc.status || "done",
    people: (doc.people || []).map((p) => namesById[p] || p).join(", "),
    notes: doc.notes || "",
  };
}

/**
 * The document the People UI's LogModal saves for a new hangout, built from
 * Library fields. People are Orbit person ids (the read model shows names;
 * the stored document holds ids, like every Orbit write). Status defaults
 * the way LogModal derives it: a future date can only be planned.
 */
export function buildNewPersonEventDoc(data, todayStr) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("event data must be an object of field values");
  }
  if (!isYMD(data.date)) throw new Error("a new event needs a real date, YYYY-MM-DD");
  if (!Array.isArray(data.people) || !data.people.length || data.people.some((p) => typeof p !== "string" || !p.trim())) {
    throw new Error("a new event needs at least one person — pass people as an array of person ids from the people collection (create the person there first if they're new)");
  }
  const kind = data.kind || "Hangout";
  if (!PERSON_EVENT_KINDS.includes(kind)) {
    throw new Error(`unknown kind "${kind}" — one of: ${PERSON_EVENT_KINDS.join(", ")}`);
  }
  const status = data.status || (data.date > todayStr ? "planned" : "done");
  if (!PERSON_EVENT_STATUSES.includes(status)) {
    throw new Error(`unknown status "${status}" — one of: ${PERSON_EVENT_STATUSES.join(", ")}`);
  }
  if (status === "done" && data.date > todayStr) {
    throw new Error("a future event can only be planned — pass status \"planned\" for a future date");
  }
  return {
    date: data.date,
    kind,
    title: (typeof data.title === "string" && data.title.trim()) || kind,
    people: [...new Set(data.people)],
    updates: {},
    notes: typeof data.notes === "string" ? data.notes.trim() : "",
    status,
  };
}
