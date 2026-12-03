import { Candidate, selectForAutopilot } from './autopilot-rules';

const c = (matchId: string, score: number, extra: Partial<Candidate> = {}): Candidate => ({ matchId, score, company: 'Acme', deadline: null, closed: false, missingDocuments: [], ...extra });
const rules = { minScore: 80, maxPerDay: 2, neverCompanies: ['Tabarka'] };
const now = new Date('2026-12-03T10:00:00Z');

describe('selectForAutopilot', () => {
  it('keeps the best offers within the daily limit and the minimum score', () => {
    const r = selectForAutopilot([c('a', 82), c('b', 95), c('c', 70), c('d', 88)], rules, 0, now);
    expect(r.map((x) => x.matchId)).toEqual(['b', 'd']);
  });

  it('respects what was already prepared today', () => {
    expect(selectForAutopilot([c('a', 90), c('b', 85)], rules, 1, now)).toHaveLength(1);
    expect(selectForAutopilot([c('a', 90)], rules, 2, now)).toHaveLength(0);
  });

  it('skips the never-list, closed offers and passed deadlines', () => {
    const r = selectForAutopilot([
      c('never', 99, { company: 'Tabarka Apps' }),
      c('closed', 98, { closed: true }),
      c('late', 97, { deadline: new Date('2026-12-01') }),
      c('ok', 90),
    ], { ...rules, maxPerDay: 5 }, 0, now);
    expect(r.map((x) => x.matchId)).toEqual(['ok']);
  });

  it('stops on missing papers instead of preparing blindly', () => {
    expect(selectForAutopilot([c('a', 90, { missingDocuments: ['German B1 certificate'] })], rules, 0, now)[0])
      .toEqual({ matchId: 'a', status: 'STOPPED', reason: 'missing-papers:German B1 certificate' });
  });
});
