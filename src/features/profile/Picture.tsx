import { acquireAvatar } from "./avatarDownload";
import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { accountClient } from "../../data/sync/remote";
import { useStore } from "../../app/Store";

export function Picture({
  owner,
  online,
  preview = false,
  header = false,
}: {
  owner: string;
  online: boolean;
  preview?: boolean;
  header?: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const { act } = useStore(),
    canvas = useRef<HTMLCanvasElement>(null),
    [photo, setPhoto] = useState(""),
    [file, choose] = useState<File | null>(null),
    [source, setSource] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1),
    [x, setX] = useState(50),
    [y, setY] = useState(50),
    [tick, refresh] = useState(0),
    [busy, lock] = useState(false),
    [message, report] = useState("");
  const path = owner + "/avatar.jpg";
  useEffect(() => {
    let release: (() => void) | undefined;
    let live = true,
      url = "";
    setPhoto("");
    report("");
    if (online)
      void (async () => {
        const storage = (await accountClient(owner, false)).storage.from(
          "profile-pictures",
        );
        const list = await storage.list(owner, { search: "avatar.jpg" });
        if (list.error) throw list.error;
        const file = list.data.find((o) => o.name === "avatar.jpg");
        if (!file || !live) return;
        const avatar = acquireAvatar(
          owner,
          owner,
          file.updated_at ?? file.created_at ?? path,
        );
        release = avatar.release;
        const blob = await avatar.blob;
        if (live) {
          url = URL.createObjectURL(blob);
          setPhoto(url);
        }
      })().catch(() => {
        if (live) report("Could not load the profile picture.");
      });
    return () => {
      live = false;
      release?.();
      if (url) URL.revokeObjectURL(url);
    };
  }, [owner, online, path, tick]);
  useEffect(() => {
    setSource(null);
    if (!file) return;
    let live = true;
    const url = URL.createObjectURL(file),
      img = new Image();
    img.onload = () => {
      if (live) setSource(img);
    };
    img.onerror = () => {
      if (live) {
        report("Choose a readable JPEG, PNG or WebP image.");
        choose(null);
      }
    };
    img.src = url;
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    if (!source || !canvas.current) return;
    const c = canvas.current.getContext("2d");
    if (!c) return;
    const side = Math.min(source.width, source.height) / zoom;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 320, 320);
    c.drawImage(
      source,
      ((source.width - side) * x) / 100,
      ((source.height - side) * y) / 100,
      side,
      side,
      0,
      0,
      320,
      320,
    );
  }, [source, zoom, x, y]);
  async function save(remove: boolean) {
    lock(true);
    await act(async () => {
      const bucket = (await accountClient(owner, false)).storage.from(
        "profile-pictures",
      );
      if (remove) {
        const { error } = await bucket.remove([path]);
        if (error) throw Error(error.message);
      } else {
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.current?.toBlob(
            (b) =>
              b ? resolve(b) : reject(Error("Picture compression failed.")),
            "image/jpeg",
            0.78,
          ),
        );
        if (blob.size > 131072) throw Error("Choose a smaller crop.");
        const { error } = await bucket.upload(path, blob, {
          upsert: true,
          contentType: "image/jpeg",
          cacheControl: "0",
        });
        if (error) throw Error(error.message);
      }
      choose(null);
      refresh((i) => i + 1);
    });
    lock(false);
  }
  const avatar = photo ? <img src={photo} alt="" /> : <UserRound size={38} />;
  if (header)
    return (
      <Link
        className="profile modern-avatar"
        aria-label="Profile and Settings"
        to="/profile"
      >
        {avatar}
      </Link>
    );
  if (preview)
    return (
      <Link
        className="profile-avatar"
        to="?view=photo"
        aria-label="Edit Profile Picture"
      >
        {avatar}
      </Link>
    );
  return (
    <section className="panel stack">
      <div className="profile-identity">
        <button
          disabled={!online || busy}
          className="profile-avatar"
          onClick={() => picker.current?.click()}
          aria-label="Edit Profile Picture"
        >
          {avatar}
        </button>
        <button
          disabled={!online || busy}
          className="link"
          onClick={() => picker.current?.click()}
        >
          Change Photo
        </button>
      </div>
      <input
        ref={picker}
        hidden
        aria-label="Choose a picture"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={!online || busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 20 * 1024 * 1024) {
            report("Choose a picture smaller than 20 MB.");
            return;
          }
          setZoom(1);
          setX(50);
          setY(50);
          report("");
          choose(f);
        }}
      />
      {file && (
        <>
          <canvas
            ref={canvas}
            width={320}
            height={320}
            style={{ width: "min(100%, 220px)", height: "auto" }}
            aria-label="Square crop preview"
          />
          {(
            [
              ["Zoom", zoom, setZoom, 1, 3, 0.05],
              ["Horizontal position", x, setX, 0, 100, 1],
              ["Vertical position", y, setY, 0, 100, 1],
            ] as const
          ).map(([label, value, set, min, max, step]) => (
            <label className="field" key={label}>
              {label}
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => set(Number(e.target.value))}
              />
            </label>
          ))}
          <button
            className="button"
            disabled={!online || busy || !source}
            onClick={() => void save(false)}
          >
            Save Cropped Picture
          </button>
          <button className="link" disabled={busy} onClick={() => choose(null)}>
            Cancel
          </button>
        </>
      )}
      {photo && !file && (
        <button
          className="link danger"
          disabled={busy || !online}
          onClick={() => void save(true)}
        >
          Remove Picture
        </button>
      )}
      {message && <small>{message}</small>}
    </section>
  );
}
