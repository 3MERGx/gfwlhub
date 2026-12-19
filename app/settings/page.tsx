"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useCSRF } from "@/hooks/useCSRF";
import { useState, useEffect, useCallback } from "react";
import { safeLog } from "@/lib/security";
import {
  FaExclamationTriangle,
  FaDownload,
} from "react-icons/fa";
import { useTheme } from "@/components/ThemeProvider";
import CheckDraw from "@/components/motion/CheckDraw";
import DeleteAccountDialog from "@/components/settings/DeleteAccountDialog";
import AccountDeleted from "@/components/settings/AccountDeleted";
import BackLink from "@/components/BackLink";
import {
  accountColumnClass,
  accountPageClass,
  sectionClass,
  sectionHeadingClass,
} from "@/components/AccountPage";
import { useToast } from "@/components/ui/toast-context";
import { expectSessionEnd } from "@/lib/session-signout";

interface UserSettings {
  showStatistics: boolean;
  theme?: string;
}

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { csrfToken } = useCSRF();
  let theme: "dark" | "light" = "dark";
  let setTheme: (theme: "dark" | "light") => void = () => {};
  try {
    const themeHook = useTheme();
    theme = themeHook.theme;
    setTheme = themeHook.setTheme;
  } catch {
    // ThemeProvider not available, use default
  }
  const [settings, setSettings] = useState<UserSettings>({
    showStatistics: true,
    theme: "dark",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [providerDisplayName, setProviderDisplayName] =
    useState<string>("OAuth");

  // Load settings on mount
  useEffect(() => {
    if (status === "authenticated" && session?.user?.id) {
      fetchSettings();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, session]);

  // Fetch provider info
  useEffect(() => {
    // Fetch provider info from user API
    const fetchProviderInfo = async () => {
      if (session?.user?.id) {
        try {
          const response = await fetch(`/api/users/${session.user.id}`);
          if (response.ok) {
            const data = await response.json();
            const provider =
              data.providerInfo?.provider || data.provider || "oauth";
            setProviderDisplayName(
              provider === "github"
                ? "GitHub"
                : provider === "discord"
                ? "Discord"
                : provider === "google"
                ? "Google"
                : "OAuth"
            );
          }
        } catch (error) {
          safeLog.error("Error fetching provider info:", error);
        }
      }
    };
    fetchProviderInfo();
  }, [session]);

  const fetchSettings = async () => {
    try {
      const response = await fetch(`/api/users/${session?.user?.id}/settings`);
      if (response.ok) {
        const data = await response.json();
        setSettings(data);
        // Don't apply theme from database on page load - let ThemeProvider manage it
        // The database theme is only used to display the current preference in the UI
        // The actual theme is managed by ThemeProvider via localStorage
        // This prevents unwanted theme switches when navigating to settings page
      }
    } catch (error) {
      safeLog.error("Error fetching settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (
    key: keyof UserSettings,
    value: boolean | string
  ) => {
    const newSettings = { ...settings, [key]: value };
    const previousTheme = theme;
    setSettings(newSettings);
    setSaving(true);

    // If updating theme, apply it immediately
    if (key === "theme" && typeof value === "string") {
      setTheme(value as "dark" | "light");
    }

    try {
      const response = await fetch(`/api/users/${session?.user?.id}/settings`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken || "",
        },
        body: JSON.stringify({ [key]: value }),
      });

      if (response.ok) {
        showToast("Settings saved", 3000, "success");

        // Refresh UI
        if (pathname === "/settings") {
          router.refresh();
        }
      } else {
        throw new Error("Failed to save settings");
      }
    } catch {
      showToast("Failed to save settings. Please try again.", 5000, "error");
      // Revert the change
      setSettings(settings);
      // Revert theme if it was changed
      if (key === "theme") {
        setTheme(previousTheme);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const response = await fetch(`/api/users/${session?.user?.id}/export`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `gfwl-hub-data-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        showToast("Data exported", 3000, "success");
      } else {
        throw new Error("Failed to export data");
      }
    } catch {
      showToast("Failed to export data. Please try again.", 5000, "error");
    } finally {
      setExporting(false);
    }
  };

  const closeDialog = useCallback(() => setShowDeleteModal(false), []);
  const goHome = useCallback(() => window.location.assign("/"), []);

  const deleteAccount = async () => {
    expectSessionEnd(true);
    const response = await fetch(`/api/users/${session?.user?.id}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrfToken || "" },
    }).catch(() => null);

    if (!response?.ok) {
      expectSessionEnd(false);
      const data = await response?.json().catch(() => null);
      throw new Error(data?.error || "Failed to delete account");
    }

    setDeleted(true);
    // Clear the cookie now, so closing the tab here leaves nothing behind
    await signOut({ redirect: false });
  };

  // Comes first: the session is already gone by now
  if (deleted) return <AccountDeleted onContinue={goHome} />;

  // Settings only load for a signed-in visitor, so only they wait for them
  if (status === "loading" || (status === "authenticated" && loading)) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-link mx-auto"></div>
            <p className="text-gray-700 dark:text-[rgb(var(--text-secondary))] mt-4">
              Loading settings...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-8 text-center">
            <p className="text-gray-700 dark:text-[rgb(var(--text-secondary))]">
              Please sign in to access settings.
            </p>
            <Link
              href="/auth/signin"
              className="mt-4 inline-block px-4 py-2 bg-olive text-white rounded-lg hover:bg-olive-hover transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={accountPageClass}>
      <div className={accountColumnClass}>
        <div className="mb-6">
          <BackLink />
          <h1 className="text-2xl md:text-3xl font-bold text-[rgb(var(--text-primary))]">
            Settings
          </h1>
        </div>

        <div className="space-y-5">
          <section className={sectionClass}>
            <h2 className={sectionHeadingClass}>Account</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ["Name", session.user.name || "Not set"],
                ["Email", session.user.email || "Not available"],
                [
                  "Role",
                  session.user.role === "openlive"
                    ? "OpenLIVE developer"
                    : session.user.role === "admin"
                    ? "Admin"
                    : session.user.role === "reviewer"
                    ? "Reviewer"
                    : "User",
                ],
                ["Sign-in provider", providerDisplayName],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-[rgb(var(--text-secondary))] mb-1">
                    {label}
                  </dt>
                  <dd className="font-medium break-words text-[rgb(var(--text-primary))]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-[rgb(var(--text-secondary))]">
              Your provider handles signing in. We never store your password.
            </p>
            <div className="mt-4 pt-4 border-t border-[rgb(var(--border-color))]">
              <button
                onClick={handleExportData}
                disabled={exporting}
                className="flex min-h-[44px] items-center gap-2 px-4 py-2 bg-olive hover:bg-olive-hover text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FaDownload size={16} />
                {exporting ? "Exporting..." : "Export My Data"}
              </button>
              <p className="text-[rgb(var(--text-secondary))] text-xs mt-2">
                Download a copy of all your data in JSON format
              </p>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className={sectionHeadingClass}>Privacy</h2>
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <p
                  id="show-activity-label"
                  className="text-[rgb(var(--text-primary))] font-medium"
                >
                  Show Recent Activity
                </p>
                <p
                  id="show-activity-help"
                  className="text-[rgb(var(--text-secondary))] text-sm"
                >
                  Members see your approved submissions on your profile, and
                  reviewers see all of them. Your totals always show, and admins
                  can always see your activity.
                </p>
              </div>
              <label className="relative inline-flex min-h-[44px] shrink-0 items-center cursor-pointer">
                <input
                  type="checkbox"
                  role="switch"
                  aria-labelledby="show-activity-label"
                  aria-describedby="show-activity-help"
                  className="sr-only peer"
                  checked={settings.showStatistics}
                  onChange={(e) =>
                    updateSetting("showStatistics", e.target.checked)
                  }
                  disabled={saving}
                />
                <div className="toggle-squash relative w-11 h-6 bg-[rgb(var(--bg-card-alt))] dark:bg-gray-700 rounded-full peer peer-focus-visible:ring-2 peer-focus-visible:ring-link peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-olive disabled:opacity-50"></div>
              </label>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className={sectionHeadingClass}>Theme</h2>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <button
                    onClick={() =>
                      theme !== "dark" && updateSetting("theme", "dark")
                    }
                    disabled={saving}
                    aria-pressed={theme === "dark"}
                    className={`relative flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                      theme === "dark"
                        ? "border-link bg-olive/10 dark:bg-olive/20"
                        : "border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] hover:border-link/50 hover:bg-olive/5"
                    } disabled:cursor-wait`}
                  >
                    <div className="w-full h-20 rounded bg-gray-900 border-2 border-gray-700 mb-2 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-olive"></div>
                    </div>
                    <span className="text-[rgb(var(--text-primary))] font-medium text-sm">Dark</span>
                    {theme === "dark" && (
                      <div className="absolute top-2 right-2">
                        <CheckDraw size={16} className="text-link" />
                      </div>
                    )}
                  </button>
                  <button
                    onClick={() =>
                      theme !== "light" && updateSetting("theme", "light")
                    }
                    disabled={saving}
                    aria-pressed={theme === "light"}
                    className={`relative flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                      theme === "light"
                        ? "border-link bg-olive/10 dark:bg-olive/20"
                        : "border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] hover:border-link/50 hover:bg-olive/5"
                    } disabled:cursor-wait`}
                  >
                    <div className="w-full h-20 rounded bg-white border-2 border-gray-300 mb-2 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-olive"></div>
                    </div>
                    <span className="text-[rgb(var(--text-primary))] font-medium text-sm">Light</span>
                    {theme === "light" && (
                      <div className="absolute top-2 right-2">
                        <CheckDraw size={16} className="text-link" />
                      </div>
                    )}
                  </button>
                </div>
                <p className="text-[rgb(var(--text-secondary))] text-xs">
              Changes apply immediately and are saved to your account.
            </p>
          </section>

          <section className="bg-red-900/10 border border-red-500/30 rounded-xl p-4 sm:p-6">
            <h2 className="text-lg font-bold text-red-400 mb-4 flex items-center gap-2">
              <FaExclamationTriangle />
              Danger Zone
            </h2>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="min-h-[44px] px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
            >
              Delete Account
            </button>
            <p className="mt-3 text-[rgb(var(--text-secondary))] text-sm">
              Your submissions stay, shown as &quot;Deleted Account&quot;. Sign
              in again within 30 days to restore your account; after that only
              the site&apos;s developers can.
            </p>
          </section>
        </div>

        {showDeleteModal && (
          <DeleteAccountDialog
            onCancel={closeDialog}
            onConfirm={deleteAccount}
          />
        )}
      </div>
    </div>
  );
}
