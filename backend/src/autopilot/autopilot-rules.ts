export interface AutopilotRules {
  minScore: number;
  maxPerDay: number;
  neverCompanies: string[];
}

export interface Candidate {
  matchId: string;
  score: number;
  company: string | null;
  deadline: Date | null;
  closed: boolean;
  missingDocuments: string[];
}

export interface Selection {
  matchId: string;
  status: 'WAITING' | 'STOPPED';
  reason: string | null;
}

/**
 * Picks which matches Autopilot prepares today, best score first, within the user's rules.
 * A match with missing papers is queued as STOPPED: it needs the user before anything else happens.
 */
export function selectForAutopilot(cands: Candidate[], rules: AutopilotRules, preparedToday: number, now = new Date()): Selection[] {
  const never = rules.neverCompanies.map((c) => c.trim().toLowerCase()).filter(Boolean);
  const room = Math.max(0, rules.maxPerDay - preparedToday);
  return cands
    .filter((c) => c.score >= rules.minScore && !c.closed && (!c.deadline || c.deadline > now))
    .filter((c) => !never.some((n) => (c.company ?? '').toLowerCase().includes(n)))
    .sort((a, b) => b.score - a.score)
    .slice(0, room)
    .map((c) => (c.missingDocuments.length
      ? { matchId: c.matchId, status: 'STOPPED' as const, reason: `missing-papers:${c.missingDocuments.join('|')}` }
      : { matchId: c.matchId, status: 'WAITING' as const, reason: null }));
}
