import { AccountDB, edit } from "../../data/local/db";
import { defaults } from "../../lib/theme";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heading } from "../../components/UI";
import { cloud } from "../../data/remote/client";
import { identifier, usernamePattern } from "./username";
export function AuthPage() {
  const nav = useNavigate(),
    [register, mode] = useState(false),
    [name, set] = useState(""),
    [pw, password] = useState(""),
    [confirm, repeat] = useState(""),
    [msg, status] = useState(""),
    [busy, wait] = useState(false);
  const title = register ? "Create Account" : "Sign In";
  return (
    <div className="narrow">
      <Heading title={title} overline="Your Account" />
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!cloud) return;
          wait(true);
          status("");
          try {
            if (register && pw !== confirm)
              throw Error("Passwords must match.");
            const credentials = { email: identifier(name), password: pw };
            const result = register
              ? await cloud.auth.signUp(credentials)
              : await cloud.auth.signInWithPassword(credentials);
            if (result.error)
              throw Error(
                register && result.error.code === "user_already_exists"
                  ? "Username already taken."
                  : result.error.message,
              );
            if (!result.data.session)
              throw Error(
                "Registration requires automatic confirmation in the server settings.",
              );
            if (register) {
              const account = new AccountDB(result.data.session.user.id);
              try {
                await edit(account, "profile", account.owner, (old) => ({
                  ...defaults,
                  ...old,
                  interfaceStyle: "modern",
                }));
              } finally {
                account.close();
              }
            }
            const dest = sessionStorage.getItem("gymbunny:return");
            sessionStorage.removeItem("gymbunny:return");
            nav(dest?.startsWith("/") && !dest.startsWith("//") ? dest : "/", {
              replace: true,
            });
          } catch (e) {
            status(e instanceof Error ? e.message : "Sign-in failed.");
          } finally {
            wait(false);
          }
        }}
      >
        {!cloud && (
          <p>
            Connect a Supabase project to enable accounts. See the project
            README.
          </p>
        )}
        <label className="field">
          Username
          <input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            pattern={usernamePattern}
            title="3–24 letters, numbers or underscores"
            required
            value={name}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label className="field">
          Password
          <input
            type="password"
            required
            minLength={register ? 8 : 1}
            autoComplete={register ? "new-password" : "current-password"}
            value={pw}
            onChange={(e) => password(e.target.value)}
          />
        </label>
        {register && (
          <>
            <label className="field">
              Confirm password
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => repeat(e.target.value)}
              />
            </label>
            <p>
              Save your password. Self-service password recovery is unavailable.
            </p>
          </>
        )}
        <button disabled={!cloud || busy} className="button">
          {title}
        </button>
        {msg && <p role="alert">{msg}</p>}
        <button
          className="link"
          type="button"
          onClick={() => {
            mode(!register);
            status("");
            repeat("");
          }}
        >
          {register ? "Use Existing Account" : "Create an Account"}
        </button>
      </form>
    </div>
  );
}
