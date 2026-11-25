import { NavLink, Link, Outlet } from "react-router-dom";
import {
  House,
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
export function Layout() {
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
            {links.map(({ to, text, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === "/"}>
                <Icon size={19} />
                <span>{text}</span>
              </NavLink>
            ))}
          </nav>
          <Link
            className="profile"
            aria-label="Profile and Settings"
            to="/settings"
          >
            <UserRound size={20} />
          </Link>
        </div>
      </header>
      <main className="shell main" id="main">
        <Outlet />
      </main>
    </>
  );
}
