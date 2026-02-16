import { useAuth } from "@/lib/auth-provider";
import { LogOut, User } from "lucide-react";
import { useNavigate } from "react-router";
import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

export function TopBar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <header className="border-border flex h-14 items-center justify-between border-b px-4 lg:px-6">
      <span className="text-lg font-semibold lg:hidden">MorningBrief</span>
      <div className="hidden lg:block" />
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="hover:bg-accent flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors"
        >
          <User className="h-4 w-4" />
          <span className="hidden sm:inline">{user?.name}</span>
        </button>
        <div
          className={cn(
            "bg-popover border-border absolute right-0 top-full mt-1 w-48 rounded-md border py-1 shadow-md",
            menuOpen ? "block" : "hidden",
          )}
        >
          <button
            onClick={handleSignOut}
            className="hover:bg-accent flex w-full items-center gap-2 px-3 py-2 text-sm"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
