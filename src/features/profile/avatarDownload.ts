import { accountClient } from "../../data/sync/remote";

// Share only while an authorized view is mounted. Never persist private images.
const active = new Map<string, { users: number; blob: Promise<Blob> }>();
export function acquireAvatar(owner: string, id: string, version: string) {
  const key = [owner, id, Date.parse(version) || version].join("/");
  let entry = active.get(key);
  if (!entry) {
    const blob = (async () => {
      const api = await accountClient(owner, false);
      const result = await api.storage
        .from("profile-pictures")
        .download(
          id + "/avatar.jpg",
          { cacheNonce: crypto.randomUUID() },
          { cache: "no-store" },
        );
      if (result.error) throw result.error;
      return result.data;
    })();
    entry = { users: 0, blob };
    active.set(key, entry);
  }
  entry.users++;
  return {
    blob: entry.blob,
    release: () => {
      if (--entry.users === 0) active.delete(key);
    },
  };
}
