import { createAuditLog } from "@/lib/crowdsource-service-mongodb";
import { safeLog } from "@/lib/security";
import type { AuditLogField, User } from "@/types/crowdsource";

/** How a FAQ is named in the audit log */
export const faqTitle = (question: string) =>
  `FAQ: ${question.length > 80 ? `${question.slice(0, 77)}...` : question}`;

/**
 * Records a change an admin made directly, outside the review queues. A failure
 * is reported and not thrown, because the change itself has already been saved.
 */
export async function logAdminChange(
  actor: Pick<User, "id" | "name" | "role">,
  change: {
    field: AuditLogField;
    /** The game or FAQ it happened to */
    title: string;
    slug: string;
    oldValue: string | string[] | null;
    newValue: string | string[] | null;
  }
): Promise<void> {
  try {
    await createAuditLog({
      gameId: change.slug,
      gameSlug: change.slug,
      gameTitle: change.title,
      field: change.field,
      oldValue: change.oldValue,
      newValue: change.newValue,
      changedBy: actor.id,
      changedByName: actor.name || "Unknown",
      changedByRole: actor.role,
    });
  } catch (error) {
    safeLog.error("Failed to create audit log for an admin change:", error);
  }
}
