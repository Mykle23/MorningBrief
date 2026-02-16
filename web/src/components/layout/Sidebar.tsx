import { NavLink } from "react-router";
import {
  LayoutDashboard,
  FolderOpen,
  Rss,
  Newspaper,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/topics", label: "Topics", icon: FolderOpen },
  { to: "/sources", label: "Sources", icon: Rss },
  { to: "/digests", label: "Digests", icon: Newspaper },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  return (
    <aside className="border-border hidden w-56 shrink-0 border-r lg:block">
      <div className="border-border flex h-14 items-center border-b px-4">
        <span className="text-lg font-semibold">MorningBrief</span>
      </div>
      <nav className="flex flex-col gap-1 p-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
