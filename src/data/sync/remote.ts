import { createClient } from "@supabase/supabase-js";
import { cloud } from "../remote/client";
import { pageSize, type Transport } from "./engine";
export async function accountClient(owner: string, refresh: boolean) {
  if (!cloud) throw Error("Sign in to synchronize.");
  const client = cloud;
  const current = refresh
    ? await client.auth.refreshSession()
    : await client.auth.getSession();
  if (current.error) throw current.error;
  if (current.data.session?.user.id !== owner)
    throw Error("Sign in to synchronize.");
  const token = current.data.session.access_token;
  // Send all requests with this verified session token, including if another tab switches accounts mid-sync.
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return createClient(url, key, { accessToken: async () => token });
}
export async function connected(
  owner: string,
  refresh: boolean,
): Promise<Transport> {
  const api = await accountClient(owner, refresh);
  return {
    async push(op) {
      const { data, error } = await api.rpc(
        op.kind === "weight" || op.kind === "body"
          ? "apply_body_operation"
          : "apply_training_operation",
        {
          op: op.operation,
          entity_kind: op.kind,
          entity_id: op.id,
          expected_revision: op.base,
          body: op.data,
          is_deleted: op.deleted,
        },
      );
      if (error) throw new Error(error.message);
      return data;
    },
    async page(offset) {
      const { data, error } = await api
        .from("account_sync_records")
        .select("owner_id,kind,id,revision,payload,deleted")
        .eq("owner_id", owner)
        .order("kind")
        .order("id")
        .range(offset, offset + pageSize - 1);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  };
}
