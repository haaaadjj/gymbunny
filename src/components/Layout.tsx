import { useStore } from "../app/Store";
import { Picture } from "../features/profile/Picture";
import { useOnline } from "../features/profile/useOnline";
import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import {
  House,
  Layers3,
  CalendarDays,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  UserRound,
} from "lucide-react";
import { Brand } from "./Brand";
const links = [
  { to: "/", text: "Home", icon: House },
  { to: "/plan", text: "Plan", icon: CalendarDays },
  { to: "/exercises", text: "Exercises", icon: BookOpen },
  { to: "/progress", text: "Progress", icon: ChartNoAxesColumnIncreasing },
];
const modernLinks = links.map((link) =>
  link.to === "/exercises"
    ? { to: "/routines", text: "Routines", icon: Layers3 }
    : link,
);
export function Layout() {
  const { db, prefs } = useStore(),
    online = useOnline();
  const screen = useLocation().pathname.split("/")[1] || "home";
  return (
    <>
      <a className="skip" href="#main">
        Skip to Content
      </a>
      <header className="top">
        <div className="shell top-inner">
          <Link to="/" aria-label="GymBunny Home">
            <Brand />
          </Link>
          <nav className="tabs" aria-label="Main">
            {(prefs.interfaceStyle === "modern" ? modernLinks : links).map(
              ({ to, text, icon: Icon }) => (
                <NavLink
                  className={({ isActive }) =>
                    isActive ||
                    (to === "/routines" &&
                      ["routine", "exercises"].includes(screen))
                      ? "active"
                      : ""
                  }
                  key={to}
                  to={to}
                  end={to === "/"}
                >
                  <Icon size={19} />
                  <span>{text}</span>
                </NavLink>
              ),
            )}
          </nav>
          {db && prefs.interfaceStyle === "modern" ? (
            <Picture key={db.owner} owner={db.owner} online={online} header />
          ) : (
            <Link
              className="profile"
              aria-label="Profile and Settings"
              to="/profile"
            >
              <UserRound size={20} />
            </Link>
          )}
        </div>
      </header>
      <main data-screen={screen} className="shell main" id="main">
        <Outlet />
      </main>
    </>
  );
}
