import { CORRECTION_FIELDS, type AuditLog } from "@/types/crowdsource";

/** Whether an audit entry is an applied review that can be flagged as pirated. */
export function canFlag(log: AuditLog): boolean {
  if (log.flagged || log.outcome === "rejected" || !log.correctionId) return false;
  if (log.field === "gameSubmission" || log.field === "faqSubmission") {
    return log.newValue === "approved";
  }
  return (CORRECTION_FIELDS as readonly string[]).includes(log.field);
}
