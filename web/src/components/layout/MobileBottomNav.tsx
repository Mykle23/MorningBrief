import { NavLink } from "react-router";
import { LayoutDashboard, FolderOpen, Newspaper, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/topics", label: "Topics", icon: FolderOpen },
  { to: "/digests", label: "Digests", icon: Newspaper },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function MobileBottomNav() {
  return (
    <nav className="border-border bg-background fixed bottom-0 left-0 right-0 z-50 flex border-t lg:hidden">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          className={({ isActive }) =>
            cn(
              "flex flex-1 flex-col items-center gap-1 py-2 text-xs transition-colors",
              isActive
                ? "text-foreground"
                : "text-muted-foreground",
            )
          }
        >
          <item.icon className="h-5 w-5" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
