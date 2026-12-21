/**
 * Acting on an approved change that pointed to pirated content: undo it, keep
 * the values from public view and, unless told otherwise, remove the approver's
 * review access for good.
 */

import type { Db } from "mongodb";
import { removeApprovedFaq } from "@/lib/flag-faq";
import { canFlag } from "@/lib/audit-flag";
import { isFileHostUrl } from "@/lib/content-policy";
import { isDeveloperEmail } from "@/lib/developers";
import { isLinkField } from "@/lib/link-detection";
import { toObjectId } from "@/lib/mongo-sanitize";
import type { AuditChange, AuditLog } from "@/types/crowdsource";

export type ReviewerOutcome =
  | "removed" // Was a reviewer, now a regular user
  | "blocked" // Already not a reviewer; now can't apply again
  | "staff" // Admins and developers are left for a person to decide
  | "kept" // The admin chose not to
  | "unknown"; // No account to act on

export type FlagResult =
  | { ok: false; status: number; error: string }
  | {
      ok: true;
      gameSlug: string;
      restored: string[];
      /** Changed again since the approval, so left as they are */
      skipped: string[];
      reviewer: ReviewerOutcome;
      reviewerId: string;
    };

interface Admin {
  id: string;
  name: string;
}

/** A game can't be left without these */
const REQUIRED = new Set(["title", "status", "activationType"]);

const SCAN_FIELD: Record<string, string> = {
  downloadLink: "virusTotalUrl",
  communityAlternativeDownloadLink: "communityAlternativeVirusTotalUrl",
};

const isEmpty = (v: unknown) =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

const isSame = (a: unknown, b: unknown) =>
  isEmpty(a) ? isEmpty(b) : JSON.stringify(a) === JSON.stringify(b);

async function changesFor(db: Db, log: AuditLog): Promise<AuditChange[]> {
  if (log.field !== "gameSubmission") {
    return [{ field: log.field, oldValue: log.oldValue, newValue: log.newValue }];
  }
  if (log.changes?.length) return log.changes;

  // Approvals logged before values were recorded: use the submission itself
  const id = toObjectId(log.correctionId ?? "");
  const submission = id
    ? await db.collection("gameSubmissions").findOne({ _id: id })
    : null;
  return Object.entries(submission?.proposedData ?? {})
    .map(([field, newValue]) => ({
      field,
      oldValue: submission?.originalGameData?.[field] ?? null,
      newValue: newValue as AuditChange["newValue"],
    }))
    .filter((c) => !isSame(c.oldValue, c.newValue));
}

async function revert(db: Db, log: AuditLog, admin: Admin, reason: string) {
  const games = db.collection("Games");
  const game = await games.findOne({ slug: log.gameSlug });
  const restored: AuditChange[] = [];
  const skipped: string[] = [];
  const set: Record<string, unknown> = {};
  const unset: Record<string, string> = {};

  for (const change of await changesFor(db, log)) {
    const current = game?.[change.field] ?? null;
    // A file host is never put back, even if it was there before
    const blocked = isLinkField(change.field) && isFileHostUrl(change.oldValue);
    const target = blocked || isEmpty(change.oldValue) ? null : change.oldValue;

    if (
      !game ||
      !isSame(current, change.newValue) ||
      (target === null && REQUIRED.has(change.field))
    ) {
      skipped.push(change.field);
      continue;
    }

    // Saved as "" so that a built-in default can't fill the link back in
    if (blocked) set[change.field] = "";
    else if (target === null) unset[change.field] = "";
    else set[change.field] = target;
    if (SCAN_FIELD[change.field]) set[SCAN_FIELD[change.field]] = "";

    restored.push({ field: change.field, oldValue: current, newValue: target });
  }

  if (game && restored.length > 0) {
    await games.updateOne(
      { _id: game._id },
      {
        $set: { ...set, updatedAt: new Date() },
        ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
        $push: {
          updateHistory: {
            updateId: `${Date.now()}-revert`,
            timestamp: new Date(),
            submitter: admin,
            reviewer: admin,
            fields: restored.map((c) => c.field),
            updateType: "adminEdit",
            notes: "Reverted by an admin.",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      }
    );

    await db.collection("auditLogs").insertMany(
      restored.map((c) => ({
        gameId: log.gameId,
        gameSlug: log.gameSlug,
        gameTitle: log.gameTitle,
        field: c.field,
        oldValue: c.oldValue,
        newValue: c.newValue,
        changedBy: admin.id,
        changedByName: admin.name,
        changedByRole: "admin",
        changedAt: new Date(),
        notes: `Reverted, flagged as pirated: ${reason}`,
      }))
    );
  }

  return { restored: restored.map((c) => c.field), skipped };
}

async function removeReviewAccess(
  db: Db,
  reviewerId: string,
  admin: Admin,
  reason: string
): Promise<ReviewerOutcome> {
  const _id = toObjectId(reviewerId);
  const users = db.collection("users");
  const user = _id ? await users.findOne({ _id }) : null;
  if (!_id || !user) return "unknown";
  if (
    user.role === "admin" ||
    isDeveloperEmail(user.email) ||
    reviewerId === admin.id
  ) {
    return "staff";
  }

  const wasReviewer = user.role === "reviewer";
  const now = new Date();
  await users.updateOne(
    { _id },
    {
      $set: {
        updatedAt: now,
        reviewerBanned: { at: now, by: admin.id, reason },
        ...(wasReviewer ? { role: "user" } : {}),
      },
      $push: {
        moderationHistory: {
          $each: [
            {
              moderatedUser: { id: reviewerId, name: user.name || "Unknown User" },
              moderator: admin,
              timestamp: now,
              action: wasReviewer
                ? "Role changed to user"
                : "Reviewer applications blocked",
              reason: `Approved pirated content: ${reason}`,
              ...(wasReviewer ? { previousRole: "reviewer", newRole: "user" } : {}),
            },
          ],
          $position: 0,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
    }
  );

  await db.collection("reviewerApplications").updateMany(
    { userId: reviewerId, status: "pending" },
    {
      $set: {
        status: "rejected",
        decisionAt: now,
        adminId: admin.id,
        adminName: admin.name,
        adminNotes: "Reviewer access was removed.",
      },
    }
  );

  return wasReviewer ? "removed" : "blocked";
}

export async function flagPiratedChange(
  db: Db,
  input: { auditLogId: string; admin: Admin; reason: string; removeAccess: boolean }
): Promise<FlagResult> {
  const { admin, reason, removeAccess } = input;
  const _id = toObjectId(input.auditLogId);
  const logs = db.collection("auditLogs");
  const doc = _id ? await logs.findOne({ _id }) : null;
  if (!_id || !doc) return { ok: false, status: 404, error: "Audit entry not found" };

  const log = { ...doc, id: input.auditLogId } as unknown as AuditLog;
  if (!canFlag(log)) {
    return {
      ok: false,
      status: log.flagged ? 409 : 400,
      error: log.flagged
        ? "This change has already been flagged."
        : "Only approved corrections and submissions can be flagged.",
    };
  }

  // Claim it first, so two admins can't undo the same change twice
  const flagged = { at: new Date(), by: admin.id, byName: admin.name, reason };
  const claim = await logs.updateOne(
    { _id, flagged: { $exists: false } },
    { $set: { flagged } }
  );
  if (claim.matchedCount === 0) {
    return { ok: false, status: 409, error: "This change has already been flagged." };
  }

  try {
    const isFaq = log.field === "faqSubmission";
    const { restored, skipped } = isFaq
      ? await removeApprovedFaq(db, log, admin, reason)
      : await revert(db, log, admin, reason);

    const sourceId = toObjectId(log.correctionId ?? "");
    if (sourceId) {
      const source = isFaq
        ? "faqSubmissions"
        : log.field === "gameSubmission"
          ? "gameSubmissions"
          : "corrections";
      await db.collection(source).updateOne({ _id: sourceId }, { $set: { flagged: true } });
    }

    const reviewer = removeAccess
      ? await removeReviewAccess(db, log.changedBy, admin, reason)
      : "kept";

    return {
      ok: true,
      gameSlug: log.gameSlug,
      restored,
      skipped,
      reviewer,
      reviewerId: log.changedBy,
    };
  } catch (error) {
    // Released so it can be tried again; fields already undone are then skipped
    await logs.updateOne({ _id }, { $unset: { flagged: "" } });
    throw error;
  }
}
