/** Authoritative online/offline account reward; practice is not settled here. */
export const matchCredits = (won: boolean, forfeited = false) =>
  forfeited ? 0 : 60 + (won ? 30 : 0);
