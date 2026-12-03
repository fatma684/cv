import { answerFeedback, interviewQuestions } from './interview-coach';

const offer = { title: 'Junior Backend Developer', company: 'Medina Soft', countryCode: 'TN', missingSkills: ['Redis'], matchedSkills: ['Node.js'] };

describe('interview coach', () => {
  it('builds questions from the offer and the gaps', () => {
    const qs = interviewQuestions('technical', offer).map((q) => q.q).join(' ');
    expect(qs).toContain('Node.js');
    expect(qs).toContain('Redis');
    expect(interviewQuestions('hr', offer)[0].q).toContain('Medina Soft');
    expect(interviewQuestions('language', offer)[0].q).toMatch(/Présentez/);
  });

  it('rewards a structured answer with a number and penalises a vague one', () => {
    const good = answerFeedback(
      'During my final-year project the booking API was slow because each request recalculated every booking. ' +
        'I added an index on room and date and I measured the response time before and after, which reduced it from 900 ms to 120 ms. ' +
        'I also wrote a test so that the slow query could not come back, and I explained the change to my supervisor in a short note. ' +
        'The agencies using the API noticed the difference in the first week.',
    );
    expect(good.checks.filter((c) => !c.ok).map((c) => c.key)).toEqual([]);
    const vague = answerFeedback('We worked a lot on it.');
    expect(vague.checks.find((c) => c.key === 'numbers')!.ok).toBe(false);
    expect(vague.checks.find((c) => c.key === 'length')!.ok).toBe(false);
    expect(vague.checks.find((c) => c.key === 'ownership')!.ok).toBe(false);
  });
});
