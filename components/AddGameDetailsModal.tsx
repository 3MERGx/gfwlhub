"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDialog } from "@/hooks/useDialog";
import { FaTimes, FaPlus, FaTrash } from "react-icons/fa";
import { Game } from "@/data/games";
import UrlSafetyIndicator from "@/components/UrlSafetyIndicator";
import CoverImagePreview from "@/components/CoverImagePreview";
import ListField from "@/components/ListField";
import { getUrlValidationError } from "@/lib/url-validation";
import { getLinkError, isLinkField } from "@/lib/link-detection";
import {
  TRANSLATED_FIELDS,
  newEntries,
  toEnglish,
  toNotes,
} from "@/lib/translation-shared";
import { useTranslation } from "@/hooks/useTranslation";
import TranslationReview from "@/components/TranslationReview";
import { getFieldDisplayName } from "@/lib/field-display";
import { formatReleaseDate, toDateInputValue } from "@/lib/release-date";
import { safeLog } from "@/lib/security";
import { useToast } from "@/components/ui/toast-context";
import { useCSRF } from "@/hooks/useCSRF";
import { isNsfwDomainBlocked, isDirectDownloadLink } from "@/lib/nsfw-blacklist";

interface AddGameDetailsModalProps {
  game: Game;
  onClose: () => void;
  onSubmit: () => void;
  userId: string;
  userName: string;
  /**
   * "suggest" sends a submission for review. "edit" and "add" are for admins,
   * and save directly.
   */
  mode?: "suggest" | "edit" | "add";
}

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Covers can be files served by this site, which aren't full web addresses. */
const isSitePath = (value: string) => /^\/(?!\/)/.test(value);

export default function AddGameDetailsModal({
  game,
  onClose,
  onSubmit,
  userId,
  userName,
  mode = "suggest",
}: AddGameDetailsModalProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { csrfToken } = useCSRF();
  const translation = useTranslation(csrfToken);
  const [formData, setFormData] = useState({
    title: game.title || "",
    description: game.description || "",
    releaseDate: game.releaseDate || "",
    developer: game.developer || "",
    publisher: game.publisher || "",
    genres: game.genres || [],
    platforms: game.platforms || [],
    activationType: game.activationType || "Legacy (5x5)",
    status: game.status || "testing",
    imageUrl: game.imageUrl || "",
    discordLink: game.discordLink || "",
    redditLink: game.redditLink || "",
    wikiLink: game.wikiLink || "",
    steamDBLink: game.steamDBLink || "",
    downloadLink: game.downloadLink || "",
    purchaseLink: game.purchaseLink || "",
    gogDreamlistLink: game.gogDreamlistLink || "",
    virusTotalUrl: game.virusTotalUrl || "",
    instructions: game.instructions || [],
    knownIssues: game.knownIssues || [],
    communityTips: game.communityTips || [],
    activationNotes: game.activationNotes || "",
    additionalDRM: game.additionalDRM || "",
    playabilityStatus: game.playabilityStatus || "",
    isUnplayable: game.isUnplayable || false,
    communityAlternativeName: game.communityAlternativeName || "",
    communityAlternativeUrl: game.communityAlternativeUrl || "",
    communityAlternativeDownloadLink:
      game.communityAlternativeDownloadLink || "",
    remasteredName: game.remasteredName || "",
    remasteredPlatform: game.remasteredPlatform || "",
    submitterNotes: "",
  });
  const [initialData] = useState(() => formData);
  const changed = (key: string, data: typeof formData = formData) =>
    JSON.stringify(data[key as keyof typeof formData]) !==
    JSON.stringify(initialData[key as keyof typeof formData]);
  // null until the page address is typed, so it follows the title.
  const [slugInput, setSlugInput] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [urlErrors, setUrlErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [datePickerValue, setDatePickerValue] = useState<string>("");

  // Handle array fields
  const [currentInstruction, setCurrentInstruction] = useState("");
  const [currentIssue, setCurrentIssue] = useState("");
  const [currentTip, setCurrentTip] = useState("");
  const [currentGenre, setCurrentGenre] = useState("");
  const [currentPlatform, setCurrentPlatform] = useState("");

  const isDirty =
    Object.keys(formData).some((key) => changed(key)) ||
    slugInput !== null ||
    [currentInstruction, currentIssue, currentTip, currentGenre, currentPlatform].some(
      (value) => value.trim()
    );

  // Closing by accident shouldn't throw away what was typed.
  const requestClose = () => {
    if (isSubmitting) return;
    if (confirmDiscard) setConfirmDiscard(false);
    else if (isDirty) setConfirmDiscard(true);
    else onClose();
  };
  const dialogRef = useDialog(true, requestClose);

  // Initialize date picker value from releaseDate
  useEffect(() => {
    if (formData.releaseDate) {
      setDatePickerValue(toDateInputValue(formData.releaseDate));
    }
    // Only run on mount to initialize, not when formData.releaseDate changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Validate URL
  const isValidUrl = (url: string): boolean => {
    if (!url || url.trim() === "") return true; // Empty is valid (optional field)
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  // Check if URL is blacklisted
  const checkUrlBlacklist = (
    url: string
  ): { isBlocked: boolean; reason?: string } => {
    if (!url || typeof url !== "string") {
      return { isBlocked: false };
    }

    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname.toLowerCase();

      // Check NSFW domains
      const nsfwCheck = isNsfwDomainBlocked(url);
      if (nsfwCheck.isBlocked) {
        return nsfwCheck;
      }

      // Block URL shorteners for security
      const urlShorteners = [
        "bit.ly",
        "tinyurl.com",
        "t.co",
        "goo.gl",
        "ow.ly",
        "is.gd",
      ];

      for (const shortener of urlShorteners) {
        if (domain === shortener || domain.endsWith(`.${shortener}`)) {
          return {
            isBlocked: true,
            reason: "URL shorteners are not allowed for security reasons",
          };
        }
      }

      return { isBlocked: false };
    } catch {
      return { isBlocked: false };
    }
  };

  // Validate all URLs before submission
  const validateUrls = (): string | undefined => {
    const errors: Record<string, string> = {};

    const urlFields = [
      { key: "imageUrl", value: formData.imageUrl, label: "Image URL" },
      {
        key: "discordLink",
        value: formData.discordLink,
        label: "Discord Link",
      },
      { key: "redditLink", value: formData.redditLink, label: "Reddit Link" },
      { key: "wikiLink", value: formData.wikiLink, label: "Wiki Link" },
      {
        key: "steamDBLink",
        value: formData.steamDBLink,
        label: "SteamDB Link",
      },
      {
        key: "downloadLink",
        value: formData.downloadLink,
        label: "Download Link",
      },
      {
        key: "purchaseLink",
        value: formData.purchaseLink,
        label: "Purchase Link",
      },
      {
        key: "gogDreamlistLink",
        value: formData.gogDreamlistLink,
        label: "GOG Dreamlist Link",
      },
      {
        key: "virusTotalUrl",
        value: formData.virusTotalUrl,
        label: "VirusTotal URL",
      },
      {
        key: "communityAlternativeUrl",
        value: formData.communityAlternativeUrl,
        label: "Community Alternative Website URL",
      },
      {
        key: "communityAlternativeDownloadLink",
        value: formData.communityAlternativeDownloadLink,
        label: "Community Alternative Download Link",
      },
    ];

    urlFields.forEach(({ key, value, label }) => {
      // Only what was changed, so an old value can't block an unrelated edit.
      if (value && changed(key) && !(key === "imageUrl" && isSitePath(value))) {
        if (!isValidUrl(value)) {
          errors[key] = `${label} must be a valid URL`;
        } else {
          // Check domain-specific validation
          const domainError = getUrlValidationError(key, value);
          if (domainError) {
            errors[key] = domainError;
          } else {
            // Check blacklist (NSFW, unsafe domains, URL shorteners)
            const blacklistCheck = checkUrlBlacklist(value);
            if (blacklistCheck.isBlocked) {
              errors[key] = blacklistCheck.reason || "This URL is not allowed";
            } else {
              // For non-download fields, check if URL is a direct download link
              if (key !== "downloadLink" && key !== "communityAlternativeDownloadLink") {
                const downloadCheck = isDirectDownloadLink(value);
                if (downloadCheck.isDirectDownload) {
                  errors[key] = downloadCheck.reason || "Direct download links are not allowed in this field";
                }
              }
            }
          }
        }
      }
    });

    setUrlErrors(errors);
    // The first one in the order the fields appear
    return Object.keys(errors)[0];
  };

  const clearUrlError = (key: string) =>
    setUrlErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });

  // Helper to handle URL field changes with validation
  const handleUrlChange = (key: string, value: string) => {
    setFormData({ ...formData, [key]: value });
    // Clear error when user types
    if (urlErrors[key]) clearUrlError(key);
  };

  // Helper to validate URL on blur
  const handleUrlBlur = (key: string, value: string, label: string) => {
    if (value) {
      if (!isValidUrl(value)) {
        setUrlErrors({
          ...urlErrors,
          [key]: `${label} must be a valid URL`,
        });
      } else {
        // Check domain-specific validation
        const domainError = getUrlValidationError(key, value);
        if (domainError) {
          setUrlErrors({
            ...urlErrors,
            [key]: domainError,
          });
        } else {
          // Check blacklist (NSFW, unsafe domains, URL shorteners)
          const blacklistCheck = checkUrlBlacklist(value);
          if (blacklistCheck.isBlocked) {
            setUrlErrors({
              ...urlErrors,
              [key]: blacklistCheck.reason || "This URL is not allowed",
            });
          } else {
            // For non-download fields, check if URL is a direct download link
            if (key !== "downloadLink" && key !== "communityAlternativeDownloadLink") {
              const downloadCheck = isDirectDownloadLink(value);
              if (downloadCheck.isDirectDownload) {
                setUrlErrors({
                  ...urlErrors,
                  [key]: downloadCheck.reason || "Direct download links are not allowed in this field",
                });
                return;
              }
            }
            // Clear error if URL is valid and not blacklisted
            if (urlErrors[key]) {
              const newErrors = { ...urlErrors };
              delete newErrors[key];
              setUrlErrors(newErrors);
            }
          }
        }
      }
    }
  };

  const addGenre = () => {
    if (!currentGenre.trim()) return;
    setFormData({
      ...formData,
      genres: [...formData.genres, currentGenre.trim()],
    });
    setCurrentGenre("");
  };
  const addPlatform = () => {
    if (!currentPlatform.trim()) return;
    setFormData({
      ...formData,
      platforms: [...formData.platforms, currentPlatform.trim()],
    });
    setCurrentPlatform("");
  };

  const slug = slugInput ?? slugify(formData.title);

  /** The form as it should be saved, including text not yet added to a list. */
  const withPending = () => {
    const data = { ...formData };
    const lists = [
      ["instructions", currentInstruction],
      ["knownIssues", currentIssue],
      ["communityTips", currentTip],
      ["genres", currentGenre],
      ["platforms", currentPlatform],
    ] as const;
    for (const [key, typed] of lists) {
      const items = typed.trim() ? [...data[key], typed] : data[key];
      // An untouched list is left exactly as it was saved.
      if (JSON.stringify(items) !== JSON.stringify(initialData[key])) {
        data[key] = items.map((item) => item.trim()).filter(Boolean);
      }
    }
    return data;
  };

  /** Bring the problem into view; the form is long. */
  const revealField = (key?: string) => {
    const field = key ? document.getElementById(`game-${key}`) : null;
    if (!field) {
      dialogRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const saveDirectly = async (data: typeof formData) => {
    if (!csrfToken) {
      showToast("Security token not ready. Please wait...", 3000, "error");
      return;
    }

    const fields: Record<string, unknown> = { ...data };
    delete fields.submitterNotes;

    let body: Record<string, unknown>;
    if (mode === "add") {
      if (!data.title.trim() || !slugify(slug)) {
        setError("Give the game a title and a page address.");
        revealField(data.title.trim() ? "slug" : "title");
        return;
      }
      body = { ...fields, slug: slugify(slug) };
    } else {
      const changes = Object.fromEntries(
        Object.entries(fields).filter(([key]) => changed(key, data))
      );
      if (Object.keys(changes).length === 0) {
        onClose();
        return;
      }
      body = { changes };
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        mode === "add"
          ? "/api/admin/games/add"
          : `/api/admin/games/${encodeURIComponent(game.slug)}`,
        {
          method: mode === "add" ? "POST" : "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify(body),
        }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save the game");
      }
      onSubmit();
      onClose();
      showToast(
        mode === "add"
          ? `${formData.title} added. It stays hidden until you enable it.`
          : `${formData.title || game.title} saved`,
        5000,
        "success"
      );
    } catch (error) {
      safeLog.error("Error saving game:", error);
      // Shown in the form, which stays open with what was typed.
      setError(error instanceof Error ? error.message : "Failed to save the game");
      dialogRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevent duplicate submissions
    if (isSubmitting) {
      showToast("Please wait, submission in progress...", 2000, "error");
      return;
    }

    // Clear previous errors
    setError("");

    // Shown in the lists too, so the form matches what is sent
    const data = withPending();
    setFormData(data);
    setCurrentInstruction("");
    setCurrentIssue("");
    setCurrentTip("");
    setCurrentGenre("");
    setCurrentPlatform("");

    // DMCA Protection: Prevent download links if game is still being sold
    if (
      data.downloadLink &&
      ["downloadLink", "remasteredName", "purchaseLink"].some((key) =>
        changed(key, data)
      ) &&
      (data.remasteredName || data.purchaseLink)
    ) {
      setError(
        data.remasteredName
          ? "Download links cannot be added for games with available remasters. This helps protect against DMCA issues. Please remove the remastered name or the download link."
          : "Download links cannot be added when a purchase link exists. This helps protect against DMCA issues. Please remove the purchase link or the download link."
      );
      revealField("downloadLink");
      return;
    }

    // Validate URLs before submission
    const invalid = validateUrls();
    if (invalid) {
      revealField(invalid);
      return;
    }

    if (mode !== "suggest") {
      await saveDirectly(data);
      return;
    }

    // Staff edits above may add links to text; suggestions may not.
    for (const [key, value] of Object.entries(data)) {
      if (isLinkField(key)) continue;
      const linkError = getLinkError(
        key === "submitterNotes" ? "Your notes" : getFieldDisplayName(key),
        value,
        initialData[key as keyof typeof initialData]
      );
      if (linkError) {
        setError(linkError);
        revealField(key);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // Format release date if date picker was used
      const formattedReleaseDate = datePickerValue
        ? formatReleaseDate(datePickerValue)
        : data.releaseDate || undefined;

      if (!csrfToken) {
        showToast("Security token not ready. Please wait...", 3000, "error");
        setIsSubmitting(false);
        return;
      }

      // Text that isn't in English is translated, and checked by the user first.
      const drafts = await translation.prepare([
        ...[...TRANSLATED_FIELDS].flatMap((key) =>
          newEntries(
            key,
            data[key as keyof typeof data],
            initialData[key as keyof typeof initialData]
          )
        ),
        ...newEntries("submitterNotes", data.submitterNotes),
      ]);
      if (!drafts) return;
      const english = {
        description: toEnglish("description", data.description, drafts),
        instructions: toEnglish("instructions", data.instructions, drafts),
        knownIssues: toEnglish("knownIssues", data.knownIssues, drafts),
        communityTips: toEnglish("communityTips", data.communityTips, drafts),
        activationNotes: toEnglish("activationNotes", data.activationNotes, drafts),
        submitterNotes: toEnglish("submitterNotes", data.submitterNotes, drafts),
      };

      const response = await fetch("/api/game-submissions", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          gameSlug: game.slug,
          gameTitle: game.title,
          submittedBy: userId,
          submittedByName: userName,
          proposedData: {
            title: data.title || undefined,
            description: english.description || undefined,
            releaseDate: formattedReleaseDate,
            developer: data.developer || undefined,
            publisher: data.publisher || undefined,
            genres: data.genres.length > 0 ? data.genres : undefined,
            platforms:
              data.platforms.length > 0 ? data.platforms : undefined,
            activationType: data.activationType || undefined,
            status: data.status || undefined,
            imageUrl: data.imageUrl || undefined,
            discordLink: data.discordLink || undefined,
            redditLink: data.redditLink || undefined,
            wikiLink: data.wikiLink || undefined,
            steamDBLink: data.steamDBLink || undefined,
            purchaseLink: data.purchaseLink || undefined,
            gogDreamlistLink: data.gogDreamlistLink || undefined,
            instructions:
              english.instructions.length > 0
                ? english.instructions
                : undefined,
            knownIssues:
              english.knownIssues.length > 0
                ? english.knownIssues
                : undefined,
            communityTips:
              english.communityTips.length > 0
                ? english.communityTips
                : undefined,
            activationNotes: english.activationNotes || undefined,
            additionalDRM: data.additionalDRM || undefined,
            playabilityStatus: data.playabilityStatus || undefined,
            isUnplayable: data.isUnplayable || undefined,
            communityAlternativeName:
              data.communityAlternativeName || undefined,
            communityAlternativeUrl:
              data.communityAlternativeUrl || undefined,
            remasteredName: data.remasteredName || undefined,
            remasteredPlatform: data.remasteredPlatform || undefined,
          },
          submitterNotes: english.submitterNotes || undefined,
          translations: toNotes(drafts),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Failed to submit game details");
      }

      onSubmit();
      onClose();
      
      router.refresh();
      showToast("Game submission submitted! Check your profile to track the review status.", 5000, "success");
    } catch (error) {
      safeLog.error("Error submitting game details:", error);
      showToast(
        error instanceof Error
          ? error.message
          : "Failed to submit game details. Please try again.",
        5000,
        "error"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 modal-scrim flex items-center justify-center z-50 p-4 overflow-y-auto"
      onClick={requestClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-form-title"
        className="bg-[rgb(var(--bg-card))] rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto scroll-pt-28 scroll-pb-24 border border-[rgb(var(--border-color))] my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-[rgb(var(--bg-card))] border-b border-[rgb(var(--border-color))] p-6 flex items-center justify-between z-10">
          <div>
            <h2
              id="game-form-title"
              className="text-2xl font-bold text-[rgb(var(--text-primary))]"
            >
              {mode === "add"
                ? "Add a game"
                : mode === "edit"
                  ? "Edit game"
                  : "Add Game Details"}
            </h2>
            <p className="text-[rgb(var(--text-secondary))] text-sm mt-1">
              {mode === "add"
                ? "A new catalog entry"
                : mode === "edit"
                  ? game.title
                  : `Help us fill in information for ${game.title}`}
            </p>
          </div>
          <button
            onClick={requestClose}
            className="text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] transition-colors"
            aria-label="Close modal"
          >
            <FaTimes size={24} />
          </button>
        </div>

        {/* Form */}
        {/* Checked in code, which can tell changed fields from old ones */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-6">
          {/* Info Box */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-500/30 rounded-lg p-4">
            <p className="text-blue-800 dark:text-blue-300 text-sm">
              {mode === "add"
                ? "Only the title and page address are needed. The game is added hidden, so you can finish it before enabling it."
                : mode === "edit"
                  ? "Changes are saved right away, without a review, and recorded in the audit log."
                  : "Fill in as much information as you can. All fields are optional. Your submission will be reviewed before being published."}
            </p>
          </div>

          {/* General Error */}
          {error && (
            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4">
              <p className="text-red-300 text-sm font-semibold">{error}</p>
            </div>
          )}

          {/* URL Validation Errors */}
          {Object.keys(urlErrors).length > 0 && (
            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4">
              <p className="text-red-300 text-sm font-semibold mb-2">
                Please fix the following errors:
              </p>
              <ul className="list-disc list-inside space-y-1">
                {Object.values(urlErrors).map((error, index) => (
                  <li key={index} className="text-red-300 text-sm">
                    {error}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-[rgb(var(--text-primary))] border-b border-[rgb(var(--border-color))] pb-2">
              Basic Information
            </h3>

            <div>
              <label htmlFor="game-title" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                Title
              </label>
              <input
                id="game-title"
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                placeholder="Game title"
              />
            </div>

            {mode === "add" && (
              <div>
                <label
                  htmlFor="game-slug"
                  className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2"
                >
                  Page address
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-[rgb(var(--text-muted))]">/games/</span>
                  <input
                    id="game-slug"
                    type="text"
                    value={slug}
                    onChange={(e) =>
                      setSlugInput(
                        e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-")
                      )
                    }
                    className="flex-1 min-w-0 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="game-description" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                Description
              </label>
              <textarea
                id="game-description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={4}
                className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                placeholder="Brief description of the game"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-4">
                <div>
                  <label htmlFor="game-releaseDate" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Release Date
                  </label>
                  <input
                    id="game-releaseDate"
                    type="date"
                    value={datePickerValue}
                    onChange={(e) => {
                      setDatePickerValue(e.target.value);
                      if (e.target.value) {
                        setFormData({
                          ...formData,
                          releaseDate: formatReleaseDate(e.target.value),
                        });
                      } else {
                        setFormData({ ...formData, releaseDate: "" });
                      }
                    }}
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link"
                    min="1900-01-01"
                    max={new Date().toISOString().split("T")[0]}
                  />
                  {formData.releaseDate && (
                    <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">
                      Selected: {formData.releaseDate}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="game-developer" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Developer
                  </label>
                  <input
                    id="game-developer"
                    type="text"
                    value={formData.developer}
                    onChange={(e) =>
                      setFormData({ ...formData, developer: e.target.value })
                    }
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                    placeholder="Developer name"
                  />
                </div>

                <div>
                  <label htmlFor="game-publisher" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Publisher
                  </label>
                  <input
                    id="game-publisher"
                    type="text"
                    value={formData.publisher}
                    onChange={(e) =>
                      setFormData({ ...formData, publisher: e.target.value })
                    }
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                    placeholder="Publisher name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="game-imageUrl" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Image URL
                </label>
                <input
                  id="game-imageUrl"
                  type="text"
                  inputMode="url"
                  value={formData.imageUrl}
                  onChange={(e) => {
                    setFormData({ ...formData, imageUrl: e.target.value });
                    // Clear error when user types
                    if (urlErrors.imageUrl) clearUrlError("imageUrl");
                  }}
                  onBlur={() => {
                    if (
                      formData.imageUrl &&
                      !isSitePath(formData.imageUrl) &&
                      !isValidUrl(formData.imageUrl)
                    ) {
                      setUrlErrors({
                        ...urlErrors,
                        imageUrl: "Image URL must be a valid URL",
                      });
                    }
                  }}
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.imageUrl ? "border border-red-500" : ""
                  }`}
                  placeholder="https://example.com/image.jpg"
                />
                {urlErrors.imageUrl ? (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.imageUrl}
                  </p>
                ) : (
                  <p className="text-xs text-[rgb(var(--text-muted))] mt-1">
                    3:4 portrait cover (e.g. 600×800 or 900×1200)
                  </p>
                )}
                {formData.imageUrl && !isSitePath(formData.imageUrl) && (
                  <UrlSafetyIndicator
                    url={formData.imageUrl}
                    className="mt-1"
                  />
                )}
                <CoverImagePreview url={formData.imageUrl} showEmpty />
              </div>
            </div>

            {/* Genres */}
            <div>
              <label htmlFor="game-genres" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                Genres
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  id="game-genres"
                  value={currentGenre}
                  onChange={(e) => setCurrentGenre(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addGenre();
                    }
                  }}
                  className="flex-1 min-w-0 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link"
                  placeholder="Add a genre"
                />
                <button
                  type="button"
                  aria-label="Add genre"
                  onClick={() =>
                    addGenre()
                  }
                  className="bg-olive hover:bg-olive-hover text-white px-4 py-2 rounded-lg transition-colors"
                >
                  <FaPlus />
                </button>
              </div>
              {formData.genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.genres.map((genre, index) => (
                    <div
                      key={index}
                      className="bg-[rgb(var(--bg-card-alt))] rounded px-2.5 py-1 flex items-center gap-1.5"
                    >
                      <span className="text-[rgb(var(--text-primary))] text-xs">
                        {genre}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            genres: formData.genres.filter((_, i) => i !== index),
                          })
                        }
                        className="text-red-400 hover:text-red-300 transition-colors flex-shrink-0"
                        aria-label={`Remove ${genre}`}
                      >
                        <FaTrash size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Platforms */}
            <div>
              <label htmlFor="game-platforms" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                Platforms
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  id="game-platforms"
                  value={currentPlatform}
                  onChange={(e) => setCurrentPlatform(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addPlatform();
                    }
                  }}
                  className="flex-1 min-w-0 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link"
                  placeholder="Add a platform"
                />
                <button
                  type="button"
                  aria-label="Add platform"
                  onClick={() =>
                    addPlatform()
                  }
                  className="bg-olive hover:bg-olive-hover text-white px-4 py-2 rounded-lg transition-colors"
                >
                  <FaPlus />
                </button>
              </div>
              {formData.platforms.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.platforms.map((platform, index) => (
                    <div
                      key={index}
                      className="bg-[rgb(var(--bg-card-alt))] rounded px-2.5 py-1 flex items-center gap-1.5"
                    >
                      <span className="text-[rgb(var(--text-primary))] text-xs">
                        {platform}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            platforms: formData.platforms.filter((_, i) => i !== index),
                          })
                        }
                        className="text-red-400 hover:text-red-300 transition-colors flex-shrink-0"
                        aria-label={`Remove ${platform}`}
                      >
                        <FaTrash size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Additional DRM */}
            <div>
              <label htmlFor="game-additionalDRM" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                Additional DRM
              </label>
              <select
                id="game-additionalDRM"
                value={
                  formData.additionalDRM &&
                  ![
                    "Disc (SafeDisc/SecuROM/etc)",
                    "Date check (SecuROM/ZDPP)",
                    "Activation (SecuROM/custom)",
                  ].includes(formData.additionalDRM)
                    ? "Other"
                    : formData.additionalDRM
                }
                onChange={(e) => {
                  if (e.target.value === "Other") {
                    // Keep the current value if it's already a custom value
                    setFormData({
                      ...formData,
                      additionalDRM:
                        formData.additionalDRM &&
                        ![
                          "Disc (SafeDisc/SecuROM/etc)",
                          "Date check (SecuROM/ZDPP)",
                          "Activation (SecuROM/custom)",
                        ].includes(formData.additionalDRM)
                          ? formData.additionalDRM
                          : "",
                    });
                  } else {
                    setFormData({
                      ...formData,
                      additionalDRM: e.target.value,
                    });
                  }
                }}
                className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
              >
                <option value="">None</option>
                <option value="Disc (SafeDisc/SecuROM/etc)">
                  Disc (SafeDisc/SecuROM/etc)
                </option>
                <option value="Date check (SecuROM/ZDPP)">
                  Date check (SecuROM/ZDPP)
                </option>
                <option value="Activation (SecuROM/custom)">
                  Activation (SecuROM/custom)
                </option>
                <option value="Other">Other</option>
              </select>
              {formData.additionalDRM &&
                ![
                  "Disc (SafeDisc/SecuROM/etc)",
                  "Date check (SecuROM/ZDPP)",
                  "Activation (SecuROM/custom)",
                ].includes(formData.additionalDRM) && (
                  <input
                    type="text"
                    value={formData.additionalDRM}
                    onChange={(e) => {
                      setFormData({
                        ...formData,
                        additionalDRM: e.target.value,
                      });
                    }}
                    placeholder="Enter custom DRM..."
                    aria-label="Custom DRM"
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 mt-2 focus:outline-none focus:ring-2 focus:ring-link"
                  />
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="game-activationType" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Activation Type
                </label>
                <select
                  id="game-activationType"
                  value={formData.activationType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      activationType: e.target.value as
                        | "Legacy (5x5)"
                        | "Legacy (Per-Title)"
                        | "SSA",
                    })
                  }
                  className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                >
                  <option value="Legacy (5x5)">Legacy (5x5)</option>
                  <option value="Legacy (Per-Title)">Legacy (Per-Title)</option>
                  <option value="SSA">SSA</option>
                </select>
              </div>

              <div>
                <label htmlFor="game-status" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Support Status
                </label>
                <select
                  id="game-status"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as
                        | "supported"
                        | "testing"
                        | "unsupported",
                    })
                  }
                  className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                >
                  <option value="supported">Supported</option>
                  <option value="testing">Testing</option>
                  <option value="unsupported">Unsupported</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="game-activationNotes" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                Activation Notes
              </label>
              <textarea
                id="game-activationNotes"
                value={formData.activationNotes}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    activationNotes: e.target.value,
                  })
                }
                rows={2}
                placeholder="Optional. Shown under the badges when this title needs extra activation guidance."
                className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link"
              />
            </div>
          </div>

          {/* Links */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-[rgb(var(--text-primary))] border-b border-[rgb(var(--border-color))] pb-2">
              Links & Resources
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="game-discordLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Discord Link
                </label>
                <input
                  id="game-discordLink"
                  type="url"
                  value={formData.discordLink}
                  onChange={(e) =>
                    handleUrlChange("discordLink", e.target.value)
                  }
                  onBlur={(e) =>
                    handleUrlBlur("discordLink", e.target.value, "Discord Link")
                  }
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.discordLink ? "border border-red-500" : ""
                  }`}
                  placeholder="https://discord.gg/..."
                />
                {urlErrors.discordLink && (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.discordLink}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="game-redditLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Reddit Link
                </label>
                <input
                  id="game-redditLink"
                  type="url"
                  value={formData.redditLink}
                  onChange={(e) =>
                    handleUrlChange("redditLink", e.target.value)
                  }
                  onBlur={(e) =>
                    handleUrlBlur("redditLink", e.target.value, "Reddit Link")
                  }
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.redditLink ? "border border-red-500" : ""
                  }`}
                  placeholder="https://reddit.com/r/..."
                />
                {urlErrors.redditLink && (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.redditLink}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="game-wikiLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Wiki Link
                </label>
                <input
                  id="game-wikiLink"
                  type="url"
                  value={formData.wikiLink}
                  onChange={(e) => handleUrlChange("wikiLink", e.target.value)}
                  onBlur={(e) =>
                    handleUrlBlur("wikiLink", e.target.value, "Wiki Link")
                  }
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.wikiLink ? "border border-red-500" : ""
                  }`}
                  placeholder="https://..."
                />
                {urlErrors.wikiLink && (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.wikiLink}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="game-steamDBLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  SteamDB Link
                </label>
                <input
                  id="game-steamDBLink"
                  type="url"
                  value={formData.steamDBLink}
                  onChange={(e) =>
                    handleUrlChange("steamDBLink", e.target.value)
                  }
                  onBlur={(e) =>
                    handleUrlBlur("steamDBLink", e.target.value, "SteamDB Link")
                  }
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.steamDBLink ? "border border-red-500" : ""
                  }`}
                  placeholder="https://steamdb.info/app/..."
                />
                {urlErrors.steamDBLink && (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.steamDBLink}
                  </p>
                )}
              </div>

              {mode !== "suggest" && (
                <div>
                  <label htmlFor="game-downloadLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Download Link
                  </label>
                  <input
                    id="game-downloadLink"
                    type="url"
                    value={formData.downloadLink}
                    onChange={(e) =>
                      handleUrlChange("downloadLink", e.target.value)
                    }
                    onBlur={(e) =>
                      handleUrlBlur(
                        "downloadLink",
                        e.target.value,
                        "Download Link"
                      )
                    }
                    className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                      urlErrors.downloadLink ? "border border-red-500" : ""
                    }`}
                    placeholder="https://..."
                    disabled={
                      !formData.downloadLink &&
                      !!(formData.remasteredName || formData.purchaseLink)
                    }
                  />
                  {(formData.remasteredName || formData.purchaseLink) && (
                    <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                      ⚠️ Download links are disabled when remasters or purchase
                      links exist to protect against DMCA issues.
                    </p>
                  )}
                  {formData.downloadLink && !formData.virusTotalUrl && (
                    <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                      ⚠️ Security: Consider adding a VirusTotal scan URL for this
                      download link.
                    </p>
                  )}
                  {urlErrors.downloadLink && (
                    <p className="text-xs text-red-400 mt-1">
                      {urlErrors.downloadLink}
                    </p>
                  )}
                  {error.startsWith("Download links") && (
                    <p className="text-xs text-red-400 mt-1">{error}</p>
                  )}
                  {formData.downloadLink && (
                    <UrlSafetyIndicator
                      url={formData.downloadLink}
                      className="mt-1"
                    />
                  )}
                </div>
              )}

              <div>
                <label htmlFor="game-purchaseLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  Purchase Link
                </label>
                <input
                  id="game-purchaseLink"
                  type="url"
                  value={formData.purchaseLink}
                  onChange={(e) =>
                    handleUrlChange("purchaseLink", e.target.value)
                  }
                  onBlur={(e) =>
                    handleUrlBlur(
                      "purchaseLink",
                      e.target.value,
                      "Purchase Link"
                    )
                  }
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.purchaseLink ? "border border-red-500" : ""
                  }`}
                  placeholder="https://..."
                />
                {urlErrors.purchaseLink && (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.purchaseLink}
                  </p>
                )}
                {formData.purchaseLink && (
                  <UrlSafetyIndicator
                    url={formData.purchaseLink}
                    className="mt-1"
                  />
                )}
              </div>

              <div>
                <label htmlFor="game-gogDreamlistLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                  GOG Dreamlist Link
                </label>
                <input
                  id="game-gogDreamlistLink"
                  type="url"
                  value={formData.gogDreamlistLink}
                  onChange={(e) =>
                    handleUrlChange("gogDreamlistLink", e.target.value)
                  }
                  onBlur={(e) =>
                    handleUrlBlur(
                      "gogDreamlistLink",
                      e.target.value,
                      "GOG Dreamlist Link"
                    )
                  }
                  className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                    urlErrors.gogDreamlistLink ? "border border-red-500" : ""
                  }`}
                  placeholder="https://..."
                />
                {urlErrors.gogDreamlistLink && (
                  <p className="text-xs text-red-400 mt-1">
                    {urlErrors.gogDreamlistLink}
                  </p>
                )}
              </div>

              {mode !== "suggest" && (
                <div>
                  <label htmlFor="game-virusTotalUrl" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    VirusTotal URL
                  </label>
                  <input
                    id="game-virusTotalUrl"
                    type="url"
                    value={formData.virusTotalUrl}
                    onChange={(e) =>
                      handleUrlChange("virusTotalUrl", e.target.value)
                    }
                    onBlur={(e) =>
                      handleUrlBlur(
                        "virusTotalUrl",
                        e.target.value,
                        "VirusTotal URL"
                      )
                    }
                    className={`w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link ${
                      urlErrors.virusTotalUrl ? "border border-red-500" : ""
                    }`}
                    placeholder="https://virustotal.com/..."
                  />
                  {urlErrors.virusTotalUrl && (
                    <p className="text-xs text-red-400 mt-1">
                      {urlErrors.virusTotalUrl}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Array Fields */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-[rgb(var(--text-primary))] border-b border-[rgb(var(--border-color))] pb-2">
              Additional Details
            </h3>

            <ListField
              id="game-instructions"
              label="Installation Instructions"
              itemName="step"
              placeholder="Add an instruction step"
              items={formData.instructions}
              onChange={(instructions) => setFormData({ ...formData, instructions })}
              pending={currentInstruction}
              onPendingChange={setCurrentInstruction}
              numbered
            />

            <ListField
              id="game-knownIssues"
              label="Known Issues"
              itemName="issue"
              placeholder="Add a known issue"
              items={formData.knownIssues}
              onChange={(knownIssues) => setFormData({ ...formData, knownIssues })}
              pending={currentIssue}
              onPendingChange={setCurrentIssue}
            />

            <ListField
              id="game-communityTips"
              label="Community Tips"
              itemName="tip"
              placeholder="Add a community tip"
              items={formData.communityTips}
              onChange={(communityTips) => setFormData({ ...formData, communityTips })}
              pending={currentTip}
              onPendingChange={setCurrentTip}
            />
          </div>

          {/* Playability Status */}
          <div className="space-y-4">
            <h3
              id="game-playability-title"
              className="text-lg font-semibold text-[rgb(var(--text-primary))] border-b border-[rgb(var(--border-color))] pb-2"
            >
              Playability Status
            </h3>

            <div>
              <select
                id="game-playabilityStatus"
                aria-labelledby="game-playability-title"
                value={formData.playabilityStatus}
                onChange={(e) => {
                  const newStatus = e.target.value;
                  setFormData({
                    ...formData,
                    playabilityStatus: newStatus,
                    // Auto-check isUnplayable if status is "unplayable"
                    // Auto-uncheck if status is "playable"
                    isUnplayable:
                      newStatus === "unplayable"
                        ? true
                        : newStatus === "playable"
                        ? false
                        : formData.isUnplayable,
                  });
                }}
                className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
              >
                <option value="">Select status...</option>
                <option value="playable">Playable</option>
                <option value="unplayable">Unplayable</option>
                <option value="community_alternative">
                  Community Alternative
                </option>
                <option value="remastered_available">
                  Remastered Available
                </option>
              </select>
            </div>

            {/* "Playable" and "Unplayable" already answer this */}
            {(formData.playabilityStatus === "community_alternative" ||
              formData.playabilityStatus === "remastered_available" ||
              (!formData.playabilityStatus && formData.isUnplayable)) && (
            <div className="flex items-center">
              <input
                type="checkbox"
                id="isUnplayable"
                checked={formData.isUnplayable}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    isUnplayable: e.target.checked,
                  })
                }
                className="w-4 h-4 text-link bg-[rgb(var(--bg-card-alt))] border-[rgb(var(--border-color))] rounded focus:ring-link focus:ring-2"
              />
              <label
                htmlFor="isUnplayable"
                className="ml-2 text-sm font-medium text-[rgb(var(--text-primary))]"
              >
                Original game is unplayable
              </label>
            </div>
            )}

            {formData.playabilityStatus === "community_alternative" && (
              <div className="space-y-4">
                <div>
                  <label htmlFor="game-communityAlternativeName" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Community Alternative Name
                  </label>
                  <input
                    id="game-communityAlternativeName"
                    type="text"
                    value={formData.communityAlternativeName}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        communityAlternativeName: e.target.value,
                      })
                    }
                    placeholder="e.g., Project Name"
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                  />
                </div>
                <div>
                  <label htmlFor="game-communityAlternativeUrl" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Website URL (Optional)
                  </label>
                  <input
                    id="game-communityAlternativeUrl"
                    type="url"
                    value={formData.communityAlternativeUrl}
                    onChange={(e) =>
                      handleUrlChange("communityAlternativeUrl", e.target.value)
                    }
                    onBlur={(e) =>
                      handleUrlBlur(
                        "communityAlternativeUrl",
                        e.target.value,
                        "Community Alternative Website URL"
                      )
                    }
                    placeholder="https://example.com"
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                  />
                  <p className="text-gray-600 dark:text-[rgb(var(--text-secondary))] text-xs mt-1">
                    Link to the community alternative&apos;s website or store
                    page
                  </p>
                  {urlErrors.communityAlternativeUrl && (
                    <p className="text-xs text-red-400 mt-1">
                      {urlErrors.communityAlternativeUrl}
                    </p>
                  )}
                  {formData.communityAlternativeUrl && (
                    <UrlSafetyIndicator
                      url={formData.communityAlternativeUrl}
                      className="mt-1"
                    />
                  )}
                </div>
                {mode !== "suggest" && (
                  <div>
                    <label htmlFor="game-communityAlternativeDownloadLink" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                      Direct Download Link (Optional)
                    </label>
                    <input
                      id="game-communityAlternativeDownloadLink"
                      type="url"
                      value={formData.communityAlternativeDownloadLink}
                      onChange={(e) =>
                        handleUrlChange("communityAlternativeDownloadLink", e.target.value)
                      }
                      onBlur={(e) =>
                        handleUrlBlur(
                          "communityAlternativeDownloadLink",
                          e.target.value,
                          "Community Alternative Download Link"
                        )
                      }
                      placeholder="https://example.com/download"
                      className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                    />
                    <p className="text-gray-600 dark:text-[rgb(var(--text-secondary))] text-xs mt-1">
                      Direct download link for the community alternative (if
                      available)
                    </p>
                    <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                      ⚠️ Security: All download links are reviewed by admins.
                      Malicious links will result in account bans.
                    </p>
                    {urlErrors.communityAlternativeDownloadLink && (
                      <p className="text-xs text-red-400 mt-1">
                        {urlErrors.communityAlternativeDownloadLink}
                      </p>
                    )}
                    {formData.communityAlternativeDownloadLink && (
                      <UrlSafetyIndicator
                        url={formData.communityAlternativeDownloadLink}
                        className="mt-1"
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {formData.playabilityStatus === "remastered_available" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="game-remasteredName" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Remastered Name
                  </label>
                  <input
                    id="game-remasteredName"
                    type="text"
                    value={formData.remasteredName}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        remasteredName: e.target.value,
                      })
                    }
                    placeholder="e.g., Remastered Name"
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                  />
                </div>

                <div>
                  <label htmlFor="game-remasteredPlatform" className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
                    Remastered Platform
                  </label>
                  <input
                    id="game-remasteredPlatform"
                    type="text"
                    value={formData.remasteredPlatform}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        remasteredPlatform: e.target.value,
                      })
                    }
                    placeholder="e.g., Platform Name"
                    className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Submitter Notes */}
          {mode === "suggest" && (
          <div>
            <label htmlFor="game-submitterNotes" className="block text-sm font-medium text-[rgb(var(--text-primary))] mb-2">
              Additional Notes
            </label>
            <textarea
              id="game-submitterNotes"
              value={formData.submitterNotes}
              onChange={(e) =>
                setFormData({ ...formData, submitterNotes: e.target.value })
              }
              rows={3}
              className="w-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link"
              placeholder="Any additional information or context for reviewers..."
            />
          </div>
          )}

          {translation.drafts && (
            <TranslationReview
              drafts={translation.drafts}
              onLanguage={translation.changeLanguage}
              onEnglish={(index, english) => translation.update(index, { english })}
            />
          )}

          {/* Action Buttons */}
          <div className="sticky bottom-0 z-10 -mx-6 -mb-6 border-t border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] px-6 py-4">
            {confirmDiscard ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <p className="text-sm font-medium text-[rgb(var(--text-primary))]">
                  Discard what you typed?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setConfirmDiscard(false)}
                    className="min-h-[44px] rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] px-4 text-sm font-medium text-[rgb(var(--text-primary))]"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700"
                  >
                    Discard
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={requestClose}
                  className="flex-1 bg-[rgb(var(--bg-card-alt))] hover:bg-[rgb(var(--bg-card))] text-[rgb(var(--text-primary))] font-semibold py-3 px-6 rounded-lg transition-colors border border-[rgb(var(--border-color))]"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-olive hover:bg-olive-hover text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={isSubmitting}
                >
                  {mode === "suggest"
                    ? isSubmitting
                      ? "Submitting..."
                      : translation.drafts
                        ? "Confirm and submit"
                        : "Submit for Review"
                    : isSubmitting
                      ? "Saving..."
                      : mode === "add"
                        ? "Add game"
                        : "Save changes"}
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
