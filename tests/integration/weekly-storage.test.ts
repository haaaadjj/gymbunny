import "fake-indexeddb/auto";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { AccountDB, edit } from "../../src/data/local/db";
import {
  synchronize,
  type Transport,
  type WireRecord,
} from "../../src/data/sync/engine";
import { defaults } from "../../src/lib/theme";
import { uuid } from "../../src/lib/model";
import { startWorkout } from "../../src/features/workouts/actions";

it("keeps weekly fields across old-client writes, retries, conflicts and a fresh download", async () => {
  const sql = new PGlite();
  const owner = uuid(),
    routine = uuid();
  let local = new AccountDB(owner);
  try {
    await sql.exec(`create role authenticated;create role anon;create schema auth;
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,updated_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid',true)::uuid$$;
      create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
      grant usage on schema auth to authenticated;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text,updated_at timestamptz default now());alter table storage.objects enable row level security;
      create function storage.allow_only_operation(text) returns boolean language sql stable as $$select false$$;
      grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;`);
    for (const file of readdirSync("supabase/migrations").sort()) {
      if (file.endsWith("_username.sql") || file.endsWith("_password_only.sql"))
        continue;
      await sql.exec(readFileSync("supabase/migrations/" + file, "utf8"));
    }
    await sql.query("insert into auth.users(id,email) values($1,$2)", [
      owner,
      "weekly@example.invalid",
    ]);
    await sql.exec("set role authenticated");
    await sql.query("select set_config('test.uid',$1,false)", [owner]);
    const apply = async (
      kind: string,
      id: string,
      revision: number,
      body: unknown,
      op: string = uuid(),
    ) =>
      (
        await sql.query<{ result: Awaited<ReturnType<Transport["push"]>> }>(
          "select apply_training_operation($1,$2,$3,$4,$5,false) as result",
          [op, kind, id, revision, JSON.stringify(body)],
        )
      ).rows[0].result;
    const remote: Transport = {
      push: (op) => apply(op.kind, op.id, op.base, op.data, op.operation),
      page: async (offset) =>
        (
          await sql.query<WireRecord>(
            "select owner_id,kind,id,payload,deleted,revision::integer from account_sync_records where owner_id=$1 order by kind,id limit 100 offset $2",
            [owner, offset],
          )
        ).rows,
    };
    const history = [
      { effectiveMonday: "2025-12-29", days: 3 },
      { effectiveMonday: "2026-01-05", days: 2 },
    ];
    const plan = {
      name: "Push",
      blocks: [],
      equipment: [],
      muscles: [],
      notes: "",
    };
    await edit(local, "profile", owner, () => ({
      ...defaults,
      weeklyGoals: history,
    }));
    await edit(local, "routine", routine, () => ({
      ...plan,
      color: "#112233",
      icon: "rabbit",
    }));
    const session = (await startWorkout(local, routine)).split("/").pop()!;
    await synchronize(local, remote);
    expect(await local.outbox.count()).toBe(0);
    const records = await remote.page(0);
    expect(records).toHaveLength(3);
    for (const row of records) {
      const body = { ...(row.payload as Record<string, unknown>) };
      delete body.weeklyGoals;
      delete body.color;
      delete body.icon;
      delete body.routineColor;
      if (row.kind === "profile") body.unit = "lb";
      else body.name = "Old client edit";
      const op: string = uuid();
      expect(await apply(row.kind, row.id, 1, body, op)).toEqual({
        revision: 2,
      });
      expect(await apply(row.kind, row.id, 1, body, op)).toEqual({
        revision: 2,
      });
      expect(await apply(row.kind, row.id, 1, body)).toMatchObject({
        conflict: { revision: 2 },
      });
    }
    const legacySession = (await remote.page(0)).find((r) => r.id === session)!
      .payload as Record<string, unknown>;
    await expect(
      apply("session", session, 2, {
        ...legacySession,
        routineColor: "#AABBCC",
      }),
    ).rejects.toThrow();
    await expect(
      apply("routine", routine, 2, { ...plan, color: "red" }),
    ).rejects.toThrow();
    await expect(
      apply("profile", owner, 2, {
        ...defaults,
        weeklyGoals: history.slice(1),
      }),
    ).rejects.toThrow();
    expect(
      await apply("routine", routine, 2, { ...plan, color: "#ABCDEF" }),
    ).toEqual({ revision: 3 });
    await local.delete();
    local = new AccountDB(owner);
    await synchronize(local, remote);
    expect((await local.rows.get("profile:" + owner))?.data).toMatchObject({
      unit: "lb",
      weeklyGoals: history,
    });
    expect((await local.rows.get("routine:" + routine))?.data).toMatchObject({
      color: "#ABCDEF",
      icon: "rabbit",
    });
    expect(await local.rows.get("session:" + session)).toMatchObject({
      revision: 2,
      data: { name: "Old client edit", routineColor: "#112233" },
    });
  } finally {
    await local.delete();
    await sql.close();
  }
});
