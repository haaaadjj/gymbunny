export const bunnyPath =
  "M8 36c-1-5 2-9 7-12-1-5-1-14 2-18 3-4 7 3 7 13 3-6 8-13 12-13 5 1 0 11-7 18 7 2 12 6 12 12 0 8-8 12-17 12S8 44 8 36Z";
export function Brand() {
  return (
    <span className="brand">
      <span className="brandmark">
        <svg viewBox="0 0 50 54" aria-hidden="true">
          <path
            d={bunnyPath}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
          <circle cx="31" cy="32" r="1.8" fill="currentColor" />
        </svg>
      </span>
      GymBunny
    </span>
  );
}
