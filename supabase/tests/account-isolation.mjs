import { randomUUID as uuid, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const base = process.env.VITE_SUPABASE_URL?.replace(/\/$/, ""),
  apiKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!base || !apiKey)
  throw Error(
    "Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the local test stack.",
  );
for (const service of [base])
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(service).hostname),
    "This test registers disposable local accounts.",
  );
async function request(endpoint, method = "GET", body, user) {
  const headers = {
    "Content-Type": "application/json",
    apikey: apiKey,
    authorization: "Bearer " + (user?.token ?? apiKey),
  };
  const response = await fetch(base + endpoint, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const content = await response.text();
  return {
    status: response.status,
    data: content ? JSON.parse(content) : null,
  };
}
async function identity() {
  const email =
      "qa_" + randomBytes(8).toString("hex") + "@users.gymbunny.invalid",
    password = randomBytes(18).toString("hex");
  const reg = await request("/auth/v1/signup", "POST", { email, password });
  assert.equal(reg.status, 200, reg.data?.msg);
  assert.ok(reg.data.access_token);
  const duplicate = await request("/auth/v1/signup", "POST", {
    email,
    password,
  });
  assert.ok(duplicate.status >= 400);
  const bad = await request("/auth/v1/token?grant_type=password", "POST", {
    email,
    password: uuid(),
  });
  assert.equal(bad.data.error_code, "invalid_credentials");
  const s = await request("/auth/v1/token?grant_type=password", "POST", {
    email,
    password,
  });
  assert.equal(s.status, 200, s.data?.msg);
  return {
    id: reg.data.user.id,
    token: s.data.access_token,
    refresh: s.data.refresh_token,
    email,
  };
}
const a = await identity(),
  b = await identity();
console.log("Two distinct users registered and authenticated");
const api = "/rest/v1/",
  table = api + "training_records",
  rpc = api + "rpc/apply_training_operation";
const exercise = uuid(),
  routine = uuid(),
  schedule = uuid(),
  session = uuid(),
  aOp = uuid();
const custom = {
  id: exercise,
  type: "weighted",
  name: "QA exercise",
  equipment: "Dumbbell",
  movement: "Pull",
  aliases: [],
  primary: ["Back"],
  secondary: [],
  instructions: ["Use the defined range."],
  source: "Personal",
  license: "Private",
};
const measure = { kg: 12.5, reps: 3, seconds: null };
const block = {
  id: uuid(),
  exerciseId: exercise,
  name: custom.name,
  type: "weighted",
  rest: 60,
  notes: "",
  sets: [
    {
      id: uuid(),
      done: false,
      target: { ...measure },
      actual: { kg: null, reps: null, seconds: null },
    },
  ],
};
const plan = {
  name: "QA workout",
  notes: "",
  blocks: [block],
  muscles: [],
  equipment: [],
};
const planned = {
  routineId: routine,
  start: "2026-11-24",
  end: null,
  weekdays: [2, 4],
  exceptions: {},
};
const completed = {
  name: "QA session",
  notes: "",
  blocks: [
    {
      ...block,
      sets: [{ ...block.sets[0], done: true, actual: { ...measure } }],
    },
  ],
  start: "2026-11-24T03:00:00Z",
  end: "2026-11-24T03:20:00Z",
  day: "2026-11-24",
  state: "finished",
  routineId: routine,
  scheduleId: schedule,
  occurrence: "2026-11-24",
  timer: null,
};
async function apply(who, kind, id, body, rev = 0, del = false, op = uuid()) {
  return request(
    rpc,
    "POST",
    {
      op,
      entity_kind: kind,
      entity_id: id,
      expected_revision: rev,
      body,
      is_deleted: del,
    },
    who,
  );
}
function revision(value, expected) {
  assert.equal(value.status, 200, JSON.stringify(value.data));
  assert.equal(value.data.revision, expected);
}
function denied(value) {
  assert.ok(
    [400, 401, 403, 409].includes(value.status),
    "Expected protected call to be rejected: " + value.status,
  );
}
const records = async (who) =>
  request(table + "?select=*", "GET", undefined, who);
const find = async (who, id) => {
  const v = await request(
    table + "?select=*&id=eq." + id,
    "GET",
    undefined,
    who,
  );
  assert.equal(v.status, 200);
  return v.data;
};
revision(await apply(a, "custom", exercise, custom, 0, false, aOp), 1);
revision(await apply(a, "custom", exercise, custom, 0, false, aOp), 1);
revision(await apply(a, "routine", routine, plan), 1);
revision(await apply(a, "favorite", exercise, { exerciseId: exercise }), 1);
revision(await apply(a, "schedule", schedule, planned), 1);
revision(await apply(a, "session", session, completed), 1);
revision(
  await apply(a, "profile", a.id, {
    theme: "dark",
    accent: "#9471c9",
    rest: 60,
    unit: "kg",
    autoRest: true,
  }),
  1,
);
console.log("Six aggregate kinds saved; retry acknowledged original revision");
const all = await records(a);
assert.equal(all.status, 200);
assert.equal(all.data.length, 6);
assert.ok(all.data.every((r) => r.owner_id === a.id));
assert.equal(
  all.data.find((r) => r.kind === "session").completion_date,
  "2026-11-24",
);
assert.deepEqual((await records(b)).data, []);
denied(await records(null));
denied(await apply(null, "custom", exercise, custom));
for (const who of [a, b, null]) {
  const tableRow = {
    owner_id: a.id,
    kind: "custom",
    id: uuid(),
    payload: custom,
    revision: 1,
  };
  denied(await request(table, "POST", tableRow, who));
  denied(
    await request(
      table + "?id=eq." + exercise,
      "PATCH",
      { payload: { ...custom, name: "Edited directly" } },
      who,
    ),
  );
  denied(await request(table + "?id=eq." + exercise, "DELETE", undefined, who));
}
assert.deepEqual(
  (await request(table + "?owner_id=eq." + a.id, "GET", undefined, b)).data,
  [],
);
for (const [kind, id, payload] of [
  ["favorite", exercise, { exerciseId: exercise }],
  ["routine", routine, plan],
  ["schedule", schedule, planned],
  ["session", session, completed],
  [
    "profile",
    a.id,
    { theme: "light", accent: "#123456", rest: 45, unit: "lb", autoRest: true },
  ],
])
  denied(await apply(b, kind, id, payload));
assert.deepEqual((await records(b)).data, []);
console.log(
  "Anonymous private reads/RPC rejected; two-account RLS, direct INSERT/UPDATE/DELETE grants and owner-bound foreign references passed",
);
const stale = await apply(
  a,
  "session",
  session,
  { ...completed, name: "Stale device" },
  0,
);
assert.equal(stale.status, 200);
assert.equal(stale.data.conflict.revision, 1);
assert.equal(stale.data.conflict.payload.name, completed.name);
const sameKey = await apply(a, "routine", routine, plan, 1, false, aOp);
denied(sameKey);
const invalid = { ...completed, blocks: structuredClone(completed.blocks) };
invalid.blocks[0].sets[0].actual.reps = -1;
const failedOp = uuid();
denied(await apply(a, "session", session, invalid, 1, false, failedOp));
assert.equal((await find(a, session))[0].revision, 1);
assert.equal(
  (await find(a, session))[0].payload.blocks[0].sets[0].actual.reps,
  3,
);
revision(
  await apply(
    a,
    "session",
    session,
    { ...completed, name: "Revised session" },
    1,
    false,
    failedOp,
  ),
  2,
);
for (const body of [
  { ...completed, blocks: [] },
  { ...completed, day: "2026-02-31" },
  { ...completed, blocks: [block, block] },
])
  denied(await apply(a, "session", session, body, 2));
revision(await apply(a, "session", session, completed, 2, true), 3);
const deletion = await apply(a, "session", session, completed, 1);
assert.ok(deletion.data.conflict.deleted);
assert.equal(deletion.data.conflict.revision, 3);
console.log(
  "Stale edits preserved server copy; malformed updates/duplicate nested IDs rolled back; retry succeeded; stale delete reversal conflicted",
);
const refreshed = await request(
  "/auth/v1/token?grant_type=refresh_token",
  "POST",
  { refresh_token: b.refresh },
);
assert.equal(refreshed.status, 200);
assert.ok(refreshed.data.access_token);
console.log("Token refresh passed");
