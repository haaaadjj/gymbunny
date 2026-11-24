/** Calendar arithmetic uses local noon to avoid DST changes at midnight. */
export function localDate(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export const asDate = (day: string) => new Date(day + "T12:00:00");
export function moveDay(day: string, n: number) {
  const d = asDate(day);
  d.setDate(d.getDate() + n);
  return localDate(d);
}
export const prettyDate = (
  day: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    month: "long",
    day: "numeric",
  },
) => asDate(day).toLocaleDateString(undefined, options);
