import { useState } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { TelegramSection } from "@/components/settings/TelegramSection";
import { useAuth } from "@/lib/auth-provider";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "profile", label: "Profile" },
  { id: "telegram", label: "Telegram" },
  { id: "account", label: "Account" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("profile");
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader title="Settings" />

      <div className="border-border flex gap-1 border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "border-b-2 px-4 py-2 text-sm font-medium transition-colors",
              activeTab === tab.id
                ? "border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "profile" && <ProfileForm />}

      {activeTab === "telegram" && <TelegramSection />}

      {activeTab === "account" && (
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Manage your account settings.
          </p>
          <button
            onClick={handleSignOut}
            className="bg-destructive text-destructive-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-destructive/90"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}
