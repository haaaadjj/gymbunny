import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { it, expect } from "vitest";

it("limits pairing, projects completed sets, recomputes UTC streaks and revokes alerts", async () => {
  const db = new PGlite();
  const [alice, bob, eve, workout] = Array.from({ length: 4 }, () =>
    crypto.randomUUID(),
  );
  async function scalar(query: string, args: unknown[] = []) {
    const { rows } = await db.query<{ v: unknown }>(query, args);
    return rows[0]?.v;
  }
  const login = async (user: string) => {
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('test.uid',$1,false)", [user]);
  };
  const connect = (action: string, code = "", pair: string | null = null) =>
    scalar("select partner_connection($1,$2,$3) v", [action, code, pair]);
  const dash = () => scalar("select partner_dashboard() v");
  try {
    await db.exec(`create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid',true)::uuid$$;
 grant usage on schema auth to authenticated;`);
    for (const name of ["202611240001_storage", "20261125041818_gym_partner"])
      await db.exec(
        readFileSync("supabase/migrations/" + name + ".sql", "utf8"),
      );
    for (const [id, name] of [
      [alice, "alice"],
      [bob, "bob"],
      [eve, "eve"],
    ])
      await db.query("insert into auth.users values($1,$2)", [
        id,
        name + "@users.gymbunny.invalid",
      ]);
    await db.exec("set role anon");
    await expect(dash()).rejects.toThrow(/permission denied/);
    await login(alice);
    const expired = String(await connect("invite"));
    await expect(connect("join", expired)).rejects.toThrow(/unavailable/);
    await db.exec(
      "reset role;update gym_private.partner_invites set expires=now()-interval '1 second'",
    );
    await login(bob);
    await expect(connect("join", expired)).rejects.toThrow(/unavailable/);
    await login(alice);
    const code = String(await connect("invite"));
    await login(bob);
    const pair = String(await connect("join", code));
    await expect(connect("invite")).rejects.toThrow(/Disconnect/);
    await login(eve);
    await expect(connect("join", code)).rejects.toThrow(/unavailable/);
    await connect("disconnect", "", pair);
    expect(await dash()).toBe(null);
    await db.exec(
      "reset role;update gym_private.partnerships set started=(now() at time zone 'UTC')::date - interval '2 days'",
    );
    // Two shared days, an extra session today and one day before pairing.
    for (const owner of [alice, bob])
      for (const day of [0, 0, 1, 3]) {
        const end = new Date();
        end.setUTCDate(end.getUTCDate() - day);
        const payload = {
          name: "Lift",
          state: "finished",
          start: end.toISOString(),
          end: end.toISOString(),
          notes: "private",
          blocks: [
            {
              name: "Press",
              notes: "secret",
              sets: [
                {
                  done: true,
                  actual: { kg: 10, reps: 5, seconds: null, extra: "private" },
                },
                { done: false },
              ],
            },
          ],
        };
        await db.query(
          "insert into public.training_records(owner_id,kind,id,payload,revision,completion_date) values($1,'session',$2,$3,1,$4)",
          [
            owner,
            owner === alice && day === 1 ? workout : crypto.randomUUID(),
            payload,
            end.toISOString().slice(0, 10),
          ],
        );
      }
    await db.query(
      "insert into public.training_records(owner_id,kind,id,payload,revision) values($1,'session',gen_random_uuid(),'{\"name\":\"Hidden draft\"}',1)",
      [alice],
    );
    await login(alice);
    for (let n = 0; n < 2; n++)
      await scalar("select partner_notify($1,$2) v", [pair, workout]);
    await login(bob);
    expect(
      await scalar(
        "select count(*)::int v from training_records where owner_id=$1",
        [alice],
      ),
    ).toBe(0);
    expect(await dash()).toMatchObject({
      current: 2,
      longest: 2,
      me: "bob",
      partner: "alice",
      mineToday: true,
      partnerToday: true,
      alerts: [{ id: workout, seen: false }],
    });
    expect(JSON.stringify(await dash())).not.toMatch(
      /private|secret|Hidden draft/,
    );
    await scalar("select partner_read($1,$2) v", [pair, [workout]]);
    expect(await scalar("select partner_status() v")).toMatchObject({
      unread: 0,
    });
    await db.exec("reset role");
    await db.query(
      "update training_records set payload=jsonb_set(payload,'{end}',to_jsonb(now()::text)) where id=$1",
      [workout],
    );
    await login(bob);
    expect(await dash()).toMatchObject({ current: 1, longest: 1 });
    await db.exec("reset role");
    await db.query(
      "update training_records set deleted=true where owner_id=$1",
      [alice],
    );
    await login(bob);
    expect(await dash()).toMatchObject({
      current: 0,
      longest: 0,
      history: [],
      alerts: [],
    });
    await connect("disconnect", "", pair);
    await login(alice);
    expect(await dash()).toBe(null);
    expect(
      await scalar("select partner_notify($1,$2) v", [pair, workout]),
    ).toBe(false);
  } finally {
    await db.close();
  }
});
