"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { FaPlus, FaSignInAlt, FaInfoCircle } from "react-icons/fa";
import { Game } from "@/data/games";
import AddGameDetailsModal from "@/components/AddGameDetailsModal";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast-context";
import { UserStatus } from "@/types/crowdsource";

interface DisabledGameBannerProps {
  game: Game;
}

export default function DisabledGameBanner({ game }: DisabledGameBannerProps) {
  const { data: session, status } = useSession();
  const [showModal, setShowModal] = useState(false);
  const { showToast } = useToast();
  const pathname = usePathname();
  const router = useRouter();

  const handleSubmitSuccess = () => {
    showToast(
      "Game details submitted successfully! They will be reviewed shortly.",
      5000
    );
  };

  const handleButtonClick = () => {
    if (!session || !session.user) {
      return;
    }

    const userStatus = session.user.status as UserStatus;

    if (userStatus === "suspended") {
      interface SessionUserWithSuspension {
        suspendedUntil?: string | Date;
      }
      const suspendedUntil = (session.user as SessionUserWithSuspension).suspendedUntil;
      let message =
        "Your account is suspended. You cannot submit game details.";

      if (suspendedUntil) {
        const endDate = new Date(suspendedUntil);
        const now = new Date();
        if (endDate > now) {
          const daysLeft = Math.ceil(
            (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
          );
          message = `Your account is suspended until ${endDate.toLocaleDateString()} (${daysLeft} day${
            daysLeft !== 1 ? "s" : ""
          } remaining). Please contact support if you have questions.`;
        }
      }

      showToast(message, 5000);
      return;
    }

    if (userStatus === "restricted") {
      showToast(
        "Your account is permanently restricted from submitting content. Please contact support if you believe this is an error.",
        5000
      );
      return;
    }

    if (userStatus === "blocked") {
      showToast(
        "Your account is blocked. You cannot submit content. Please contact support.",
        5000
      );
      return;
    }

    setShowModal(true);
  };

  return (
    <>
      <div className="rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] p-5">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 mt-1">
            <FaInfoCircle className="text-link" size={20} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-[rgb(var(--text-primary))] mb-2">
              This game needs details
            </h2>
            <p className="text-[rgb(var(--text-secondary))] text-sm mb-4">
              GFWL Hub is a community effort, and nobody has added enough about
              this game to give it a full page yet. If you know it, add what you
              can. A reviewer checks it before it goes live.
            </p>

            {status === "loading" && (
              <div className="flex items-center gap-2 text-[rgb(var(--text-muted))]">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                <span className="text-sm">Loading...</span>
              </div>
            )}

            {!session && status !== "loading" && (
              <button
                onClick={() => {
                  // Store callbackUrl in localStorage BEFORE navigation
                  if (typeof window !== "undefined" && pathname) {
                    try {
                      localStorage.setItem("gfwl_callback_url", pathname);
                    } catch {
                      // localStorage might be unavailable, continue anyway
                    }
                  }
                  // Navigate to sign-in page with callbackUrl in URL
                  const callbackUrl = encodeURIComponent(pathname);
                  router.push(`/auth/signin?callbackUrl=${callbackUrl}`);
                }}
                className="inline-flex items-center gap-2 bg-olive hover:bg-olive-hover text-white font-semibold py-2 px-4 rounded-lg transition-colors shadow-md focus:outline-none focus:ring-2 focus:ring-link focus:ring-opacity-75"
              >
                <FaSignInAlt />
                Sign In to Add Game Details
              </button>
            )}

            {session && status === "authenticated" && (
              <button
                onClick={handleButtonClick}
                className="inline-flex items-center gap-2 bg-olive hover:bg-olive-hover text-white font-semibold py-2 px-4 rounded-lg transition-colors shadow-md focus:outline-none focus:ring-2 focus:ring-link focus:ring-opacity-75"
              >
                <FaPlus />
                Add Game Details
              </button>
            )}
          </div>
        </div>
      </div>

      {showModal && session && (
        <AddGameDetailsModal
          game={game}
          onClose={() => setShowModal(false)}
          onSubmit={handleSubmitSuccess}
          userId={session.user.id || ""}
          userName={session.user.name || "Anonymous"}
        />
      )}
    </>
  );
}

