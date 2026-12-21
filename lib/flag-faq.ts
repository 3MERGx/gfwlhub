import type { Db } from "mongodb";
import { moveFaqToDeleted } from "@/lib/faq-trash";
import { toObjectId } from "@/lib/mongo-sanitize";
import { sanitizeHtml } from "@/lib/sanitize-html";
import type { AuditLog } from "@/types/crowdsource";

/**
 * Takes the FAQ an approval created off the site, keeping it in "recently
 * deleted". One that has been edited since is left for a person to check.
 */
export async function removeApprovedFaq(
  db: Db,
  log: AuditLog,
  admin: { id: string; name: string },
  reason: string
): Promise<{ restored: string[]; skipped: string[] }> {
  const id = toObjectId(log.correctionId ?? "");
  const submission = id
    ? await db.collection("faqSubmissions").findOne({ _id: id })
    : null;
  if (!submission) return { restored: [], skipped: ["faq"] };

  const faqs = db.collection("faqs");
  const faq =
    (await faqs.findOne({ submissionId: log.correctionId })) ??
    // Approvals from before the FAQ recorded which submission it came from
    (await faqs.findOne({
      question: submission.question,
      createdBy: submission.submittedBy,
    }));
  if (
    !faq ||
    faq.question !== submission.question ||
    faq.answer !== sanitizeHtml(String(submission.answer || ""))
  ) {
    return { restored: [], skipped: ["faq"] };
  }

  await moveFaqToDeleted(db, faq._id, admin.name);
  await db.collection("auditLogs").insertOne({
    gameId: "faq",
    gameSlug: "faq",
    gameTitle: log.gameTitle,
    field: "faq",
    oldValue: [faq.question, faq.answer],
    newValue: "Deleted",
    changedBy: admin.id,
    changedByName: admin.name,
    changedByRole: "admin",
    changedAt: new Date(),
    notes: `Removed, flagged as pirated: ${reason}`,
  });
  return { restored: ["faq"], skipped: [] };
}
