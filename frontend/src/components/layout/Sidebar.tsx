import { NavLink } from "react-router-dom";

import {
  LayoutDashboard,
  Landmark,
  Calendar,
  Wrench,
} from "lucide-react";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/rooms", label: "Rooms", icon: Landmark },
  { to: "/appointments", label: "Appointments", icon: Calendar },
  { to: "/equipments", label: "Equipments", icon: Wrench },
];

type SidebarProps = {
  collapsed: boolean;
  onNavigate?: () => void;
};

export default function Sidebar({ collapsed, onNavigate }: SidebarProps) {
  return (
    <aside className="h-full bg-white/95 dark:bg-slate-950 md:flex md:min-h-screen md:flex-col">
      <div
        className={`flex border-b border-slate-200 px-4 py-5 dark:border-slate-800 ${collapsed ? "items-center justify-center" : "flex-col"}`}
      >
        {!collapsed ? (
          <>
            <h1 className="font-heading text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
              Campus
            </h1>
            <p className="mt-1 text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
              Interaction Platform
            </p>
          </>
        ) : (
          <span className="font-heading text-lg font-semibold text-slate-950 dark:text-slate-50">
            C
          </span>
        )}
      </div>

      <nav className="space-y-1 p-2 md:flex-1">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center border ${collapsed ? "justify-center" : "gap-3"} rounded-none px-3 py-2 text-sm transition ${
                  isActive
                    ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                    : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-900"
                }`
              }
            >
              <Icon size={18} />
              {!collapsed && <span>{link.label}</span>}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
