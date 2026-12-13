import { RoutineChoice } from "../routines/Appearance";
import { countLabel } from "../../lib/count";
import { DisclosureTitle } from "../../components/UI";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { useStore } from "../../app/Store";
import { acquireAvatar } from "../profile/avatarDownload";
import { activeRows } from "../../data/local/db";
import { displayKg } from "../workouts/sets";
import { Section } from "../../components/UI";

export const reactions = { heart: "❤️", fire: "🔥", applause: "👏" };
export type Reaction = keyof typeof reactions;
export type PartnerAction = (
  action: string,
  item?: string | null,
  setting?: string | null,
) => void;
export type SharedDetails = {
  zone: string;
  myDays: number;
  peerDays: number;
  goal: number | null;
  proposed: number | null;
  myProposal: boolean;
  myKg: number | null;
  partnerKg: number | null;
  meId: string;
  peerId: string;
  myPhoto: string | null;
  peerPhoto: string | null;
  inbox: {
    id: string;
    kind: "reaction" | "routine";
    state: string;
    name: string;
    sent: string;
    seen: boolean;
  }[];
};
export function Member({
  name,
  id,
  photo,
  kg,
  completed,
}: {
  name: string;
  id: string;
  photo: string | null;
  kg: number | null;
  completed: boolean;
}) {
  const { prefs } = useStore();
  return (
    <div className="row">
      <PartnerAvatar name={name} id={id} photo={photo} />
      <div>
        <strong>{name}</strong>
        <div>
          {completed ? "Completed" : "No workout yet"}
          {kg != null &&
            " · " +
              Number(displayKg(kg, prefs.unit).toFixed(1)) +
              " " +
              prefs.unit}
        </div>
      </div>
    </div>
  );
}
export function PartnerAvatar({
  name,
  id,
  photo,
  compact = false,
}: {
  name: string;
  id: string;
  photo: string | null;
  compact?: boolean;
}) {
  const { db } = useStore();
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl("");
    if (!db || !photo) return;
    const avatar = acquireAvatar(db.owner, id, photo);
    let live = true,
      image = "";
    void avatar.blob
      .then((blob) => {
        if (live) {
          image = URL.createObjectURL(blob);
          setUrl(image);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
      avatar.release();
      if (image) URL.revokeObjectURL(image);
    };
  }, [db, id, photo]);
  if (compact)
    return (
      <span aria-hidden>
        {url ? <img src={url} alt="" /> : Array.from(name)[0]?.toUpperCase()}
      </span>
    );
  return url ? (
    <img className="partner-photo" src={url} alt="" />
  ) : (
    <UserRound size={30} aria-hidden />
  );
}

const zones =
  (
    Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
  ).supportedValuesOf?.("timeZone") ?? [];
export function SharedTraining({
  data,
  action,
  busy,
}: {
  data: SharedDetails & { me: string; partner: string };
  action: PartnerAction;
  busy: boolean;
}) {
  const { rows, db, act, sync } = useStore(),
    routines = activeRows(rows, "routine");
  const [zone, setZone] = useState(data.zone),
    [target, setTarget] = useState(data.proposed ?? data.goal ?? 3),
    [routine, choose] = useState("");
  useEffect(() => setZone(data.zone), [data.zone]);
  const achieved =
    data.goal !== null && Math.min(data.myDays, data.peerDays) >= data.goal;
  return (
    <>
      <Section title="Weekly Goal">
        <div className="panel stack">
          <strong>
            {achieved
              ? "Goal achieved together"
              : data.goal
                ? countLabel(data.goal, "workout day") + " each"
                : "Choose a goal together"}
          </strong>
          <small>Monday–Sunday</small>
          {(
            [
              [data.me, data.myDays],
              [data.partner, data.peerDays],
            ] as const
          ).map(([name, days]) => (
            <div key={name}>
              <div className="spread">
                <strong>{name}</strong>
                <span>
                  {data.goal
                    ? days + " / " + countLabel(data.goal, "day")
                    : countLabel(days, "day")}
                </span>
              </div>
              {data.goal && (
                <progress
                  aria-label={name + " weekly attendance"}
                  value={Math.min(days, data.goal)}
                  max={data.goal}
                />
              )}
            </div>
          ))}
          {data.proposed !== null && (
            <div>
              <p>
                {data.myProposal
                  ? "Waiting for your partner to agree"
                  : data.partner + " suggests"}{" "}
                · {countLabel(data.proposed, "day")} each
              </p>
              {!data.myProposal && (
                <div className="row">
                  <button
                    className="button tonal"
                    disabled={busy}
                    onClick={() => action("agree", null, String(data.proposed))}
                  >
                    Agree to Goal
                  </button>
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      action("decline_goal", null, String(data.proposed))
                    }
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          )}
          <details>
            <DisclosureTitle>Goal and Timezone Settings</DisclosureTitle>
            <div className="stack">
              <label className="field">
                Workout days per week
                <select
                  value={target}
                  onChange={(e) => setTarget(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button
                className="button tonal"
                disabled={busy}
                onClick={() => action("propose", null, String(target))}
              >
                Propose Goal
              </button>
              <label className="field">
                Shared timezone
                <input
                  list="partner-zones"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                />
              </label>
              <datalist id="partner-zones">
                {[...new Set([data.zone, "Asia/Manila", "UTC", ...zones])].map(
                  (z) => (
                    <option key={z} value={z} />
                  ),
                )}
              </datalist>
              <small>
                Changing the timezone recalculates shared attendance for both of
                you.
              </small>
              <button
                className="button tonal"
                disabled={busy || zone === data.zone || !zone.trim()}
                onClick={() => action("timezone", null, zone.trim())}
              >
                Save Timezone
              </button>
            </div>
          </details>
        </div>
      </Section>
      <Section title="Share a Routine">
        <div className="panel stack">
          {routines.length ? (
            <>
              <label className="field">
                Saved routine
                <RoutineChoice row={routines.find((r) => r.id === routine)}>
                  <select
                    className="control"
                    value={routine}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="">Choose a routine</option>
                    {routines.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.data.name}
                      </option>
                    ))}
                  </select>
                </RoutineChoice>
              </label>
              <small>
                Your partner gets a separate copy. Only the name and measurement
                type of a custom exercise are shared with its planned sets.
              </small>
              <button
                className="button tonal"
                disabled={busy || !routine}
                onClick={() =>
                  void act(async () => {
                    if (!db) return;
                    await sync.flush();
                    const key = "routine:" + routine,
                      row = await db.rows.get(key);
                    if (
                      !row ||
                      row.deleted ||
                      (await db.outbox.where("key").equals(key).count()) ||
                      (await db.conflicts.get(key))
                    )
                      throw Error("Synchronize this routine before sharing.");
                    action("send", routine, String(row.revision));
                  })
                }
              >
                Send Routine
              </button>
            </>
          ) : (
            <p>Save a routine to share it with your partner.</p>
          )}
        </div>
      </Section>
    </>
  );
}
