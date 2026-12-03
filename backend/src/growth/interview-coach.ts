export type InterviewType = 'technical' | 'behavioural' | 'hr' | 'language';

export interface OfferContext {
  title: string;
  company: string | null;
  countryCode: string;
  missingSkills: string[];
  matchedSkills: string[];
}

/** Questions built from the real offer and the candidate's gaps. Deterministic, so free and instant. */
export function interviewQuestions(type: InterviewType, o: OfferContext): Array<{ q: string; why: string }> {
  const company = o.company ?? 'this company';
  const has = o.matchedSkills[0];
  const gap = o.missingSkills[0];
  switch (type) {
    case 'technical':
      return [
        { q: has ? `Tell us about a project where you used ${has}. What was hard, and how did you solve it?` : `Walk us through the most technical project on your CV.`, why: `The offer for ${o.title} relies on it.` },
        { q: gap ? `The role uses ${gap}, which is not on your CV. How would you get up to speed in your first month?` : `What would you learn first in this role, and how?`, why: 'They test how you handle gaps honestly.' },
        { q: 'Describe a bug or problem you found yourself. How did you find the cause?', why: 'Shows method and ownership.' },
      ];
    case 'behavioural':
      return [
        { q: 'Describe a disagreement in a team project. What did you do?', why: 'Teamwork is part of every role.' },
        { q: 'Tell us about a deadline you nearly missed. What changed afterwards?', why: 'They look for learning, not perfection.' },
        { q: 'When did you ask for help, and how?', why: 'Common for first jobs and internships.' },
      ];
    case 'hr':
      return [
        { q: `Why ${company}, and why this role?`, why: 'Motivation: show you read the offer.' },
        { q: 'Where do you see yourself in two years?', why: 'They check you will stay and grow.' },
        { q: 'When can you start, and what are your salary expectations?', why: 'Answer with a range you have checked.' },
      ];
    default: {
      const fr = ['TN', 'MA', 'DZ', 'FR', 'BE'].includes(o.countryCode.toUpperCase());
      const de = ['DE', 'AT', 'CH'].includes(o.countryCode.toUpperCase());
      return de
        ? [{ q: 'Stellen Sie sich bitte in zwei Minuten vor.', why: 'The interview may be in German.' }, { q: 'Warum möchten Sie bei uns arbeiten?', why: 'Motivation in German.' }, { q: 'Haben Sie Fragen an uns?', why: 'Always asked.' }]
        : fr
          ? [{ q: 'Présentez votre parcours en deux minutes.', why: 'The interview may be in French.' }, { q: 'Pourquoi ce poste ?', why: 'Motivation in French.' }, { q: 'Avez-vous des questions pour nous ?', why: 'Always asked.' }]
          : [{ q: 'Introduce yourself in two minutes.', why: 'The interview may be in English.' }, { q: 'Why this role?', why: 'Motivation in English.' }, { q: 'Do you have questions for us?', why: 'Always asked.' }];
    }
  }
}

export interface FeedbackCheck {
  ok: boolean;
  key: 'situation' | 'action' | 'result' | 'numbers' | 'length' | 'ownership';
}

/**
 * Structure feedback on a written answer (STAR: situation, action, result), numbers, length and ownership.
 * Rules, not AI: the same answer always gets the same feedback.
 */
export function answerFeedback(answer: string): { words: number; seconds: number; checks: FeedbackCheck[] } {
  const a = answer.trim();
  const words = a ? a.split(/\s+/).length : 0;
  const seconds = Math.round((words / 140) * 60); // ~140 spoken words a minute
  const has = (re: RegExp) => re.test(a);
  return {
    words,
    seconds,
    checks: [
      { key: 'situation', ok: has(/\b(when|during|at|in my|lors|pendant|dans le cadre|als|während|عندما|خلال)\b/i) },
      { key: 'action', ok: has(/\b(i (built|wrote|added|fixed|led|made|set up|decided|used)|j'ai|ich habe|قمت)\b/i) },
      { key: 'result', ok: has(/\b(result|so that|which|reduced|increased|improved|saved|résultat|ce qui|permis|réduit|amélioré|ergebnis|dadurch|النتيجة)\b/i) },
      { key: 'numbers', ok: has(/\d/) },
      { key: 'length', ok: seconds >= 30 && seconds <= 120 }, // 30 s to 2 min spoken
      { key: 'ownership', ok: !has(/\bwe\b|\bnous\b|\bwir\b/i) || has(/\b(i|je|j'|ich)\b/i) },
    ],
  };
}
