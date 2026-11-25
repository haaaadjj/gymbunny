#!/usr/bin/env python3
"""Build or verify the offline exercise release using only Python's standard library."""
import argparse
import gzip
import hashlib
import html
import json
import re
import sys
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from uuid import UUID

ROOT = Path(__file__).resolve().parents[2]
SOURCE_DIR = Path(__file__).resolve().parent
LICENSES = {
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
    "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
}
TYPES = {"weighted", "bodyweight", "weighted_bodyweight", "assisted", "timed"}
EQUIPMENT = {"Barbell", "Dumbbell", "Cable", "Machine", "Bodyweight", "Kettlebell", "Resistance band", "Other"}


def compact(value):
    return " ".join(value.replace("\u200b", "").replace("\xad", "").split()).strip()


class Instructions(HTMLParser):
    """Keep source list-item boundaries and discard markup before rendering text."""
    def __init__(self):
        super().__init__()
        self.items = []
        self.buffer = []
        self.in_item = False

    def flush(self):
        value = compact("".join(self.buffer)).strip(" •")
        if value:
            self.items.append((self.in_item, value))
        self.buffer = []

    def handle_starttag(self, tag, attrs):
        if tag in {"p", "li", "div", "br", "h2", "h3", "ol", "ul"}:
            self.flush()
        if tag == "li":
            self.in_item = True

    def handle_endtag(self, tag):
        if tag in {"p", "li", "div", "h2", "h3", "ol", "ul"}:
            self.flush()
        if tag == "li":
            self.in_item = False

    def handle_data(self, data):
        self.buffer.append(data)


def steps_from(source):
    if isinstance(source, list):
        cleaned = [compact(re.sub(r"<[^>]+>", "", html.unescape(step))) for step in source]
        return [step for step in cleaned if step and step.lower().rstrip(":") not in {"steps", "preparation", "starting position"}]
    parser = Instructions()
    parser.feed(source)
    parser.close()
    parser.flush()
    listed = [text for is_item, text in parser.items if is_item]
    if len(listed) > 1:
        return listed
    blocks = [text for _, text in parser.items if not text.endswith(":")]
    return [s for block in blocks for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", block) if s]


def packed(data):
    return (json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n").encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def credits_page(records):
    """Build a same-origin offline credit page with a stable anchor for each entry."""
    esc = html.escape
    toc = []
    for row in records:
        sections = []
        for field in ["metadata", "instructions", "media"]:
            item = row.get(field)
            if not item:
                continue
            sections.append(
                f'<p><b>{field.capitalize()}</b> · {esc(item["title"])} · {esc(item["author"])} · '
                f'<a href="{esc(item["source"])}">Source</a> · '
                f'<a href="{esc(LICENSES[item["license"]])}">{esc(item["license"])}</a>. '
                f'{esc(item["changes"])}</p>'
            )
            for key, label in [("authorUrl", "Creator"), ("objectUrl", "Credited Source"), ("derivativeUrl", "Earlier Work")]:
                if item.get(key, "").startswith(("https://", "http://")):
                    sections.append(f'<a href="{esc(item[key])}">{label}</a> ')
        toc.append(f'<section id="{row["id"]}"><h2>{esc(row["name"])}</h2>{"".join(sections)}</section>')
    return (
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" '
        'content="width=device-width,initial-scale=1"><title>Exercise Credits · GymBunny</title>'
        '<style>html{color-scheme:light dark}body{font:1rem/1.55 -apple-system,BlinkMacSystemFont,'
        'system-ui,sans-serif;margin:0 auto;padding:1.5rem;max-width:48rem}section{padding:.6rem 0 1rem;'
        'border-bottom:1px solid GrayText;scroll-margin-top:1rem}a{color:LinkText;overflow-wrap:anywhere}'
        'p{overflow-wrap:anywhere}</style><main><a href="/exercises">Back to Exercises</a>'
        '<h1>Exercise Credits</h1><p>Each adapted entry and media file is distributed under the '
        'license shown alongside its creator. Downloaded packs contain the same media used here.</p>'
        + "".join(toc) + "</main></html>\n"
    ).encode()


def build():
    with gzip.open(SOURCE_DIR / "sources.json.gz", "rt", encoding="utf-8") as stream:
        snapshot = json.load(stream)
    exercises, credits, groups = [], [], defaultdict(list)
    known_ids, known_names, used_urls = set(), set(), set()
    for row in sorted(snapshot["entries"], key=lambda r: r["name"].casefold()):
        ident = str(UUID(row["id"]))
        name = compact(row["name"])
        key = re.sub(r"[^a-z0-9]", "", name.lower())
        if ident in known_ids or key in known_names:
            raise ValueError(f"Duplicate exercise: {name}")
        known_names.add(key)
        known_ids.add(ident)
        steps = steps_from(row["directions"])
        if len(steps) < 2 or not all(steps) or not row["primary"] or not row["movement"]:
            raise ValueError(f"Missing exercise instructions or classification: {name}")
        if row["type"] not in TYPES or row["equipment"] not in EQUIPMENT:
            raise ValueError(f"Unsupported tracking type or equipment: {name}")
        entry = {
            "id": ident, "name": name, "aliases": sorted({compact(a) for a in row["aliases"] if compact(a).casefold() != name.casefold()}),
            "primary": row["primary"], "secondary": row["secondary"], "movement": row["movement"],
            "equipment": row["equipment"], "type": row["type"], "instructions": steps,
            "source": row["metadata"]["source"], "license": row["instructionsCredit"]["license"],
        }
        credit = {"id": ident, "name": name, "metadata": row["metadata"], "instructions": row["instructionsCredit"]}
        asset = row.get("media")
        if asset:
            url = asset["url"]
            if not re.fullmatch(r"/exercise-media/[0-9a-f-]+\.(mp4|webp)", url) or url in used_urls:
                raise ValueError(f"Invalid or duplicate media path: {url}")
            used_urls.add(url)
            payload = (ROOT / "public" / url.lstrip("/")).read_bytes()
            if len(payload) != asset["bytes"] or digest(payload) != asset["sha256"]:
                raise ValueError(f"Media failed integrity check: {url}")
            entry["media"] = {k: asset[k] for k in ("kind", "url", "credit")}
            credit["media"] = asset
            groups[row["primary"][0]].append({k: asset[k] for k in ("url", "bytes", "sha256")} | {"exerciseId": ident})
        for item in [credit["metadata"], credit["instructions"], *([credit["media"]] if asset else [])]:
            if not item["author"] or item["license"] not in LICENSES or not item["source"].startswith("https://"):
                raise ValueError(f"Missing approved license or attribution: {name}")
        exercises.append(entry)
        credits.append(credit)
    packs = []
    for muscle, assets in sorted(groups.items()):
        members = sorted(assets, key=lambda a: a["exerciseId"])
        packs.append({
            "id": muscle.lower().replace(" ", "-"), "name": muscle, "exerciseCount": len(members),
            "version": digest(packed(members))[:16], "bytes": sum(a["bytes"] for a in members), "assets": members,
        })
    sql = "-- Generated by scripts/import-exercises/import.py. Keep retired IDs for historical sessions.\n"
    sql += "insert into public.catalog_ids (id) values\n"
    sql += ",\n".join(f"  ('{i}')" for i in sorted(known_ids)) + "\non conflict (id) do nothing;\n"
    return {
        ROOT / "public/catalog/exercises.json": packed(exercises),
        ROOT / "public/catalog/packs.json": packed(packs),
        ROOT / "public/catalog/attribution.json": packed(credits),
        ROOT / "public/catalog/credits.html": credits_page(credits),
        SOURCE_DIR / "catalog_ids.sql": sql.encode(),
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true", help="compare generated bytes with the release in place")
    args = cli.parse_args()
    for path, data in build().items():
        if args.check:
            if not path.exists() or path.read_bytes() != data:
                sys.exit(f"Release differs: {path.relative_to(ROOT)}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    print("Verified catalog release." if args.check else "Built catalog release.")


if __name__ == "__main__":
    main()
