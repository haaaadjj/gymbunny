import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { it, expect } from "vitest";
import { routineSchema } from "../../src/lib/model";

it("authorizes partner downloads, copies plans once, and recomputes shared calendar goals and reactions", async () => {
  const db = new PGlite();
  const [a, b, e, ex, r, w] = Array.from({ length: 6 }, () =>
    crypto.randomUUID(),
  );
  const scalar = async (sql: string, args: unknown[] = []) =>
    (await db.query<{ v: unknown }>("select " + sql + " as v", args)).rows[0]
      ?.v;
  const login = async (id: string) => {
    await db.exec("reset role;set role authenticated");
    await scalar("set_config('test.uid',$1,false)", [id]);
  };
  try {
    await db.exec(`create role authenticated;create role anon;create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,updated_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid',true)::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
 grant usage on schema auth to authenticated;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,updated_at timestamptz default now());alter table storage.objects enable row level security;
 create function storage.allow_only_operation(text) returns boolean language sql stable as $$select $1=current_setting('test.operation',true)$$;
 grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;`);
    for (const f of readdirSync("supabase/migrations")
      .sort()
      .filter(
        (f) =>
          !f.endsWith("_username.sql") && !f.endsWith("_password_only.sql"),
      ))
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    for (const [i, id] of [a, b, e].entries())
      await db.query("insert into auth.users(id,email) values($1,$2)", [
        id,
        "gym" + i + "@example.invalid",
      ]);
    await db.query(
      "insert into storage.objects(bucket_id,name) values('profile-pictures',$1)",
      [a + "/avatar.jpg"],
    );
    await login(a);
    const code = await scalar("partner_connection('invite')");
    await login(b);
    const pair = await scalar("partner_connection('join',$1)", [code]);
    const action = (
      act: string,
      item: string | null = null,
      setting: string | null = null,
    ) => scalar("partner_action($1,$2,$3,$4)", [pair, act, item, setting]);
    const dashboard = async () =>
      (await scalar("partner_dashboard()")) as {
        goal: number | null;
        myDays: number;
        peerDays: number;
        inbox: { id: string; name: string; state: string }[];
        current: number;
      };
    const avatars = async (op: string) => {
      await scalar("set_config('test.operation',$1,false)", [op]);
      return (await db.query("select name from storage.objects")).rows.length;
    };
    expect(await avatars("storage.object.sign")).toBe(0);
    expect(await avatars("storage.object.get_authenticated")).toBe(1);
    expect(await avatars("object.get_authenticated_info")).toBe(1);
    await login(e);
    expect(await avatars("storage.object.get_authenticated")).toBe(0);
    expect(await avatars("object.get_authenticated_info")).toBe(0);
    await expect(action("propose", null, "2")).rejects.toThrow(/active/);
    await login(a);
    const apply = (kind: string, id: string, body: unknown) =>
      scalar("apply_training_operation(gen_random_uuid(),$1,$2,0,$3,false)", [
        kind,
        id,
        body,
      ]);
    await apply("custom", ex, {
      id: ex,
      name: "Band press",
      type: "weighted",
      equipment: "Band",
      movement: "Push",
      aliases: [],
      primary: [],
      secondary: [],
      instructions: ["secret exercise detail"],
      source: "Personal",
      license: "Private",
      media: null,
    });
    const set = {
      id: crypto.randomUUID(),
      done: false,
      target: { kg: 12, reps: 6, seconds: null },
      actual: { kg: null, reps: null, seconds: null },
    };
    const block = {
      id: crypto.randomUUID(),
      exerciseId: ex,
      name: "Band press",
      type: "weighted",
      rest: 45,
      notes: "secret note",
      sets: [set],
    };
    const plan = {
      name: "Press day",
      icon: "flame",
      color: "#AABBCC",
      notes: "secret",
      blocks: [block],
      muscles: [],
      equipment: [],
    };
    await apply("routine", r, plan);
    await action("send", r, "1");
    await action("send", r, "1");
    await action("propose", null, "1");
    await expect(action("agree", null, "1")).rejects.toThrow(/proposal/);
    await login(b);
    const offer = (await dashboard()).inbox[0];
    await action("agree", null, "1");
    await action("accept", offer.id);
    await action("accept", offer.id);
    const rows = (
      await db.query<{ kind: string; id: string; payload: unknown }>(
        "select kind,id,payload from training_records order by kind",
      )
    ).rows;
    expect(rows.map((x) => x.kind)).toEqual(["custom", "routine"]);
    const copy = routineSchema.parse(rows[1].payload);
    expect(copy).toMatchObject({ icon: "flame", color: "#AABBCC" });
    expect(copy.blocks[0]).toMatchObject({
      name: block.name,
      rest: 45,
      notes: "",
      sets: [{ target: set.target }],
    });
    expect(JSON.stringify(rows)).not.toMatch(/secret/);
    expect(copy.blocks[0].exerciseId).not.toBe(ex);
    expect(copy.blocks[0].sets[0].id).not.toBe(set.id);
    expect(await dashboard()).toMatchObject({
      zone: "Asia/Manila",
      partnerKg: null,
      myKg: null,
      goal: 1,
    });
    await db.exec(
      "reset role;update gym_private.partnerships set started=now()-interval '14 days'",
    );
    const stamp = new Date().toISOString();
    await db.query(
      "insert into body_records values($1,'weight',gen_random_uuid(),$2,1,false)",
      [a, { kg: 70, day: stamp.slice(0, 10), recorded: stamp }],
    );
    await login(a);
    await scalar("weight_visibility(true)");
    for (const [owner, id] of [
      [a, w],
      [a, crypto.randomUUID()],
      [b, crypto.randomUUID()],
    ]) {
      await db.exec("reset role");
      await db.query(
        "insert into training_records(owner_id,kind,id,payload,revision,completion_date) values($1,'session',$2,$3,1,current_date)",
        [owner, id, { name: "Lift", start: stamp, end: stamp, blocks: [] }],
      );
    }
    await login(b);
    expect(await dashboard()).toMatchObject({
      myDays: 1,
      peerDays: 1,
      current: 1,
      partnerKg: 70,
    });
    await action("react", w, "heart");
    await action("react", w, "heart");
    await action("react", w, "fire");
    await login(a);
    expect((await dashboard()).inbox).toMatchObject([{ state: "fire" }]);
    expect(await scalar("partner_status()")).toMatchObject({ unread: 1 });
    await login(b);
    await action("react", w, null);
    await action("timezone", null, "America/Los_Angeles");
    await expect(action("timezone", null, "Invalid/Place")).rejects.toThrow(
      /timezone/,
    );
    // The two finishes straddle midnight in Manila but share a Los Angeles date.
    await db.exec(
      "reset role;update training_records set deleted=true where kind='session'",
    );
    for (const [owner, hour] of [
      [a, 15],
      [b, 16],
    ])
      await db.query(
        `update training_records set deleted=false,payload=jsonb_set(payload,'{end}',to_jsonb((date_trunc('day',now() at time zone 'UTC')-interval '2 days'+$2::int*interval '1 hour') at time zone 'UTC')) where owner_id=$1 and kind='session'`,
        [owner, hour],
      );
    await login(b);
    expect(await dashboard()).toMatchObject({ longest: 1 });
    await action("timezone", null, "Asia/Manila");
    expect(await dashboard()).toMatchObject({ longest: 0 });
    await login(a);
    expect((await dashboard()).inbox).toHaveLength(0);
    await scalar("partner_connection('disconnect','',$1)", [pair]);
    await login(b);
    expect(await avatars("storage.object.get_authenticated")).toBe(0);
    expect(await avatars("object.get_authenticated_info")).toBe(0);
    expect(await scalar("partner_dashboard()")).toBeNull();
    await expect(action("accept", offer.id)).rejects.toThrow(/active/);
    expect(
      (await db.query("select id from training_records where kind='routine'"))
        .rows,
    ).toHaveLength(1);
  } finally {
    await db.close();
  }
}, 30000);
