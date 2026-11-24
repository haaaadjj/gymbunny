import type { Plugin } from "vite";
import { readFileSync, readdirSync } from "node:fs";
/** Only these public assets belong to the text-only release. The archived media stays in source control. */
export function releaseAssets(): Plugin {
  return {
    name: "release-public-assets",
    apply: "build",
    generateBundle() {
      const files = [
        "catalog/exercises.json",
        "catalog/credits.html",
        "catalog/attribution.json",
        ...["icons", "art"].flatMap((dir) =>
          readdirSync("public/" + dir).map((name) => dir + "/" + name),
        ),
      ];
      for (const fileName of files)
        this.emitFile({
          type: "asset",
          fileName,
          source: readFileSync("public/" + fileName),
        });
    },
  };
}
