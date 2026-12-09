import assert from "node:assert/strict";
import test from "node:test";
import {
  buildNewPersonDoc, buildNewPersonEventDoc, flattenPersonDoc, flattenPersonEventDoc, mergePersonUpdate, parseFactsString,
} from "./peopleCore.js";
import { validateEvent } from "../../orbit/src/lib/validate.js";

test("parseFactsString reads label: value pairs and tolerates empty input", () => {
  assert.deepEqual(parseFactsString("Work: Anderson's Butcher; Gym: wants to train together"), [
    { k: "Work", v: "Anderson's Butcher" },
    { k: "Gym", v: "wants to train together" },
  ]);
  assert.deepEqual(parseFactsString(""), []);
  assert.deepEqual(parseFactsString(undefined), []);
  // A value may itself contain a colon; only the first one splits.
  assert.deepEqual(parseFactsString("Shift: 9:30 start"), [{ k: "Shift", v: "9:30 start" }]);
});

test("parseFactsString rejects a segment with no label or no value", () => {
  assert.throws(() => parseFactsString("just some words"), /needs a label and a value/);
  assert.throws(() => parseFactsString("Work:"), /needs a label and a value/);
  assert.throws(() => parseFactsString(42), /facts must be text/);
});

test("buildNewPersonDoc saves the same shape as the People UI's Add People form", () => {
  const doc = buildNewPersonDoc({
    name: "  Aaron Burke ",
    how: "Used to work with him at Anderson's Butcher",
    facts: "Gym: wants to work out together",
  }, "2026-10-28T16:00:00.000Z");
  assert.deepEqual(doc, {
    name: "Aaron Burke",
    group: "other",
    birthday: "",
    how: "Used to work with him at Anderson's Butcher",
    notes: "",
    photo: "",
    facts: [{ k: "Gym", v: "wants to work out together" }],
    intents: [],
    createdAt: "2026-10-28T16:00:00.000Z",
  });
});

test("buildNewPersonDoc requires a name and refuses open_items", () => {
  assert.throws(() => buildNewPersonDoc({ how: "x" }, "t"), /needs a name/);
  assert.throws(() => buildNewPersonDoc({ name: "A", open_items: "to-do: call" }, "t"), /read-only summary/);
});

test("mergePersonUpdate changes only named scalars and appends facts", () => {
  const before = {
    name: "Aaron Burke",
    group: "other",
    birthday: "",
    how: "Anderson's Butcher",
    notes: "",
    facts: [{ k: "Work", v: "Anderson's Butcher" }],
    intents: [{ id: "i1", kind: "todo", text: "Call him", done: false }],
    createdAt: "2026-10-28T16:00:00.000Z",
  };
  const next = mergePersonUpdate(before, {
    group: "friends",
    notes: "Ran into him at the gym",
    facts: "Gym: wants to work out together",
  });
  assert.equal(next.group, "friends");
  assert.equal(next.notes, "Ran into him at the gym");
  assert.equal(next.how, "Anderson's Butcher"); // untouched scalar survives
  assert.deepEqual(next.facts, [
    { k: "Work", v: "Anderson's Butcher" },
    { k: "Gym", v: "wants to work out together" },
  ]);
  assert.deepEqual(next.intents, before.intents); // intents preserved as-is
  assert.equal(next.createdAt, before.createdAt);
  assert.equal(before.notes, ""); // the stored document is not mutated
});

test("mergePersonUpdate refuses open_items", () => {
  assert.throws(() => mergePersonUpdate({ name: "A" }, { open_items: "to-do: x" }), /read-only summary/);
});

test("flattenPersonDoc matches the Library read model", () => {
  const row = flattenPersonDoc("p_1", {
    name: "Aaron Burke",
    group: "friends",
    how: "Anderson's Butcher",
    birthday: "03-04",
    notes: "n",
    facts: [{ k: "Work", v: "Anderson's Butcher" }],
    intents: [
      { kind: "todo", text: "Call him", done: false },
      { kind: "gift", text: "Old idea", done: true },
    ],
  });
  assert.deepEqual(row, {
    id: "p_1",
    name: "Aaron Burke",
    group: "friends",
    how: "Anderson's Butcher",
    birthday: "03-04",
    notes: "n",
    photo: "",
    facts: "Work: Anderson's Butcher",
    open_items: "to-do: Call him",
  });
});

test("photo rides through create, update and the read model as a plain path", () => {
  const path = "owner-123/people/p_1/1234567890-abc.jpg";
  const doc = buildNewPersonDoc({ name: "Aaron Burke", photo: path }, "2026-10-28T16:00:00.000Z");
  assert.equal(doc.photo, path);
  const before = { name: "Aaron Burke", group: "other", birthday: "", how: "", notes: "", photo: path, facts: [], intents: [], createdAt: "t" };
  assert.equal(mergePersonUpdate(before, { notes: "x" }).photo, path); // untouched when unnamed
  assert.equal(mergePersonUpdate(before, { photo: "" }).photo, ""); // empty string clears
  assert.equal(flattenPersonDoc("p_1", before).photo, path);
});

test("a non-string photo is refused on create and update", () => {
  assert.throws(() => buildNewPersonDoc({ name: "A", photo: 42 }, "t"), /photo must be a stored image path/);
  assert.throws(() => mergePersonUpdate({ name: "A" }, { photo: { path: "x" } }), /photo must be a stored image path/);
});

test("buildNewPersonEventDoc saves the same shape as the People UI's LogModal", () => {
  const doc = buildNewPersonEventDoc({
    date: "2026-12-08",
    people: ["p_uzair", "p_uzair", "p_scott"],
    notes: "  Watched Kill Tony, Dominos on him  ",
  }, "2026-12-09");
  assert.deepEqual(doc, {
    date: "2026-12-08",
    kind: "Hangout",
    title: "Hangout",
    people: ["p_uzair", "p_scott"],
    updates: {},
    notes: "Watched Kill Tony, Dominos on him",
    status: "done",
  });
  // The built document must pass Orbit's own server validation unchanged in kind.
  const v = validateEvent(doc, "2026-12-09");
  assert.equal(v.ok, true, v.errors?.join("; "));
});

test("buildNewPersonEventDoc plans future dates and refuses done-in-the-future", () => {
  const doc = buildNewPersonEventDoc({ date: "2026-12-20", kind: "Dinner", title: "Family dinner", people: ["p_1"] }, "2026-12-09");
  assert.equal(doc.status, "planned");
  assert.equal(doc.title, "Family dinner");
  assert.throws(
    () => buildNewPersonEventDoc({ date: "2026-12-20", people: ["p_1"], status: "done" }, "2026-12-09"),
    /future event can only be planned/,
  );
});

test("buildNewPersonEventDoc refuses bad dates, unknown kinds and missing people", () => {
  assert.throws(() => buildNewPersonEventDoc({ date: "2026-02-31", people: ["p_1"] }, "2026-12-09"), /real date/);
  assert.throws(() => buildNewPersonEventDoc({ date: "2026-12-08", people: ["p_1"], kind: "Brunch" }, "2026-12-09"), /unknown kind/);
  assert.throws(() => buildNewPersonEventDoc({ date: "2026-12-08", people: [] }, "2026-12-09"), /at least one person/);
  assert.throws(() => buildNewPersonEventDoc({ date: "2026-12-08", people: "Uzair" }, "2026-12-09"), /at least one person/);
  assert.throws(() => buildNewPersonEventDoc({ date: "2026-12-08", people: ["p_1"], status: "maybe" }, "2026-12-09"), /unknown status/);
});

test("flattenPersonEventDoc joins names and defaults the status, like the reads always did", () => {
  const row = flattenPersonEventDoc("e_1",
    { date: "2026-12-08", title: "Kill Tony night", kind: "Hangout", people: ["p_1", "p_gone"], notes: "n" },
    { p_1: "Uzair" });
  assert.deepEqual(row, {
    id: "e_1", date: "2026-12-08", title: "Kill Tony night", kind: "Hangout",
    status: "done", people: "Uzair, p_gone", notes: "n",
  });
});
