import type { Exercise } from "../../lib/model";
export const unique = (values: string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b));
export function filterLibrary(
  items: Exercise[],
  query: string,
  muscle: string,
  equipment: string,
) {
  const q = query.trim().toLowerCase();
  return items.filter(
    (x) =>
      (!q || [x.name, ...x.aliases].some((n) => n.toLowerCase().includes(q))) &&
      (!muscle || [...x.primary, ...x.secondary].includes(muscle)) &&
      (!equipment || x.equipment === equipment),
  );
}
export const readable = (text: string) =>
  text.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase());
