import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const publicDir = resolve("public");

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(resolve(publicDir, "catalog", name), "utf8"));
}

const exercise = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  aliases: z.array(z.string()),
  primary: z.array(z.string()).nonempty(),
  secondary: z.array(z.string()),
  movement: z.string().min(1),
  equipment: z.string().min(1),
  type: z.enum([
    "weighted",
    "weighted_bodyweight",
    "assisted",
    "bodyweight",
    "timed",
  ]),
  instructions: z.array(z.string().min(1)).min(2),
  source: z.url(),
  license: z.string().min(1),
  media: z
    .object({
      url: z.string().startsWith("/exercise-media/"),
      kind: z.enum(["image", "video"]),
      credit: z.string().min(1),
    })
    .optional(),
});
const pack = z.object({
  id: z.string(),
  version: z.string().min(1),
  exerciseCount: z.number().int().positive(),
  bytes: z.number().int().positive(),
  assets: z.array(
    z.object({
      exerciseId: z.uuid(),
      url: z.string().regex(/^\/exercise-media\/[0-9a-f-]+\.(mp4|webp)$/),
      bytes: z.number().int().positive(),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
  ),
});

describe("shipped exercise release", () => {
  const catalog = z.array(exercise).parse(readJson("exercises.json"));

  it("contains distinct, classified entries with real instructions and canonical IDs", () => {
    expect(catalog.length).toBeGreaterThanOrEqual(300);
    expect(new Set(catalog.map((e) => e.id)).size).toBe(catalog.length);
    expect(new Set(catalog.map((e) => e.name.toLowerCase())).size).toBe(
      catalog.length,
    );
    expect(new Set(catalog.map((e) => e.type)).size).toBe(5);
    expect(catalog.find((e) => e.aliases.includes("RDL"))?.name).toBe(
      "Romanian Deadlift",
    );
    const seed = readFileSync(
      resolve("scripts/import-exercises/catalog_ids.sql"),
      "utf8",
    );
    for (const e of catalog) {
      expect(seed).toContain(e.id);
      expect(e.instructions.join(" ")).not.toMatch(
        /<\/?(?:p|div|br|h[1-6]|a|li)\b/i,
      );
      expect(e.primary.some((m) => e.secondary.includes(m))).toBe(false);
    }
  });

  it("matches downloadable bytes and digest to the exact exercise and version", () => {
    const packs = z.array(pack).parse(readJson("packs.json"));
    const packagedUrls = new Set<string>();
    for (const group of packs) {
      expect(group.assets).toHaveLength(group.exerciseCount);
      expect(group.assets.reduce((size, asset) => size + asset.bytes, 0)).toBe(
        group.bytes,
      );
      for (const asset of group.assets) {
        const row = catalog.find((e) => e.id === asset.exerciseId);
        expect(row?.media?.url).toBe(asset.url);
        const bytes = readFileSync(resolve(publicDir, asset.url.slice(1)));
        expect(bytes.byteLength).toBe(asset.bytes);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(
          asset.sha256,
        );
        expect(packagedUrls.has(asset.url)).toBe(false);
        packagedUrls.add(asset.url);
      }
    }
    expect(packagedUrls.size).toBe(catalog.filter((e) => e.media).length);
  });

  it("credits the text and each distributed media asset", () => {
    const credit = z.object({
      author: z.string().min(1),
      title: z.string().min(1),
      source: z.url(),
      license: z.enum(["CC BY-SA 3.0", "CC BY-SA 4.0", "CC0 1.0"]),
      changes: z.string().min(1),
    });
    const attributions = z
      .array(
        z.object({
          id: z.uuid(),
          metadata: credit,
          instructions: credit,
          media: credit.extend({ url: z.string() }).optional(),
        }),
      )
      .parse(readJson("attribution.json"));
    expect(attributions).toHaveLength(catalog.length);
    const page = readFileSync(
      resolve(publicDir, "catalog/credits.html"),
      "utf8",
    );
    for (const row of catalog) {
      expect(page).toContain(`id="${row.id}"`);
      expect(attributions.find((a) => a.id === row.id)?.media?.url).toBe(
        row.media?.url,
      );
    }
  });
});
