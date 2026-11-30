/**
 * Deterministic scoring weights for ScamLens rule and AI checks.
 * Capped at 100 total in scoreAnalysis().
 */
export const SCORING_WEIGHTS = {
  money_request: 30,
  authority_impersonation: 30,
  new_payment_details: 25,
  suspicious_link: 25,
  isolation_coercion: 20,
  avoids_calling: 15,
  urgency: 10,
  other_tactic: 15,
} as const;
