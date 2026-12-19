/**
 * Configuration for reviewer application eligibility requirements
 * These can be overridden via environment variables
 *
 * Server-side only: the browser can't see the environment variables, so pages
 * get these values from /api/reviewer-application/eligibility.
 */

export const REVIEWER_APPLICATION_CONFIG = {
  // Accepted work only: a minimum number submitted rewarded volume, since
  // pending and replaced corrections counted towards it
  MIN_CORRECTIONS_ACCEPTED: parseInt(
    process.env.MIN_CORRECTIONS_ACCEPTED || "15",
    10
  ),
  MIN_ACCOUNT_AGE_DAYS: parseInt(process.env.MIN_ACCOUNT_AGE_DAYS || "30", 10),
  // Cooldown period after rejection before user can re-apply (in days)
  REAPPLICATION_COOLDOWN_DAYS: parseInt(
    process.env.REAPPLICATION_COOLDOWN_DAYS || "7",
    10
  ),
  // Minimum approval rate (0–1) among reviewed corrections to be eligible
  MIN_APPROVAL_RATE: parseFloat(
    process.env.MIN_APPROVAL_RATE || "0.8"
  ),
} as const;
