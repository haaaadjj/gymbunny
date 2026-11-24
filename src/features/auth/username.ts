export const usernamePattern = "[A-Za-z0-9_]{3,24}";
export function identifier(name: string) {
  if (!/^[a-z0-9_]{3,24}$/i.test(name.trim()))
    throw Error("Use 3–24 letters, numbers or underscores.");
  return name.trim().toLowerCase() + "@users.gymbunny.invalid";
}
