import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
it("restricts avatar reads, replacement, moves and deletion to the account path", async () => {
  const pg = new PGlite(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID();
  try {
    await pg.exec(`create role authenticated; create schema auth;create schema storage;
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
 alter table storage.objects enable row level security;
 grant usage on schema storage,auth to authenticated;grant select,insert,update,delete on storage.objects to authenticated;`);
    const f = readdirSync("supabase/migrations").find((f) =>
      f.endsWith("_private_avatars.sql"),
    )!;
    await pg.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    expect(
      (await pg.query("select public,file_size_limit from storage.buckets"))
        .rows[0],
    ).toMatchObject({ public: false, file_size_limit: 131072 });
    await pg.exec("set role authenticated");
    const login = (id: string) =>
      pg.query("select set_config('test.uid',$1,false)", [id]);
    await login(a);
    await pg.query(
      "insert into storage.objects values('profile-pictures',$1)",
      [a + "/avatar.jpg"],
    );
    await expect(
      pg.query("update storage.objects set name=$1", [b + "/avatar.jpg"]),
    ).rejects.toThrow();
    await login(b);
    expect((await pg.query("select * from storage.objects")).rows).toHaveLength(
      0,
    );
    await expect(
      pg.query("insert into storage.objects values('profile-pictures',$1)", [
        a + "/avatar.jpg",
      ]),
    ).rejects.toThrow();
    expect(
      (await pg.query("delete from storage.objects returning name")).rows,
    ).toHaveLength(0);
    await login(a);
    expect(
      (await pg.query("delete from storage.objects returning name")).rows,
    ).toHaveLength(1);
  } finally {
    await pg.close();
  }
});
