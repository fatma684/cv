import { detectCountry, detectType, htmlToText, parseAshby, parseGreenhouse, parseLever } from './ats-sources';

// Fixtures trimmed from real responses fetched on 2026-12-02.
const greenhouse = {
  jobs: [
    {
      id: 8771512002,
      title: 'Backend Engineer, GitLab Orbit',
      company_name: 'GitLab',
      absolute_url: 'https://job-boards.greenhouse.io/gitlab/jobs/8771512002',
      location: { name: 'Remote, Canada; Remote, United States' },
      offices: [{ name: 'United States of America' }],
      first_published: '2026-10-23T18:47:07-04:00',
      application_deadline: null,
      content: '&lt;div&gt;&lt;p&gt;GitLab is the &amp;quot;intelligent&amp;quot; platform.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Go&lt;/li&gt;&lt;li&gt;PostgreSQL&lt;/li&gt;&lt;/ul&gt;&lt;/div&gt;',
    },
    { id: 2, title: 'Stagiaire PFE Data – Tunis', absolute_url: 'https://x/2', location: { name: 'Tunis, Tunisia' } },
    { id: 3, title: 'Broken entry without url' },
  ],
};

const lever = [
  {
    id: 'ad208490',
    text: 'Customer Success Manager',
    country: 'US',
    workplaceType: 'hybrid',
    categories: { commitment: 'Regular Full Time (Salary)', location: 'Atlanta, Georgia' },
    hostedUrl: 'https://jobs.lever.co/leverdemo/ad208490',
    descriptionPlain: 'Manage accounts.\n',
    createdAt: 1788199939703,
  },
];

const ashby = {
  jobs: [
    {
      id: 'c1f9fb78',
      title: 'Account Executive - Köln (x/f/m)',
      employmentType: 'FullTime',
      location: 'Köln',
      isListed: true,
      isRemote: true,
      workplaceType: 'Hybrid',
      address: { postalAddress: { addressCountry: 'Germany', addressLocality: 'Köln' } },
      jobUrl: 'https://jobs.ashbyhq.com/doctolib/c1f9fb78',
      descriptionPlain: 'Großer Markt, perfektes Timing.',
      publishedAt: '2026-11-06T08:46:36.390+00:00',
    },
    { id: 'hidden', title: 'Unlisted', jobUrl: 'https://x', isListed: false },
  ],
};

describe('ATS job-board normalizers', () => {
  it('parses Greenhouse: decodes escaped HTML, detects remote, country and internships, drops broken rows', () => {
    const offers = parseGreenhouse(greenhouse, 'gitlab', 'GitLab');
    expect(offers).toHaveLength(2);
    const [eng, pfe] = offers;
    expect(eng.externalId).toBe('gitlab:8771512002');
    expect(eng.remote).toBe(true);
    expect(eng.countryCode).toBe('CA');
    expect(eng.type).toBe('JOB');
    expect(eng.description).toContain('GitLab is the "intelligent" platform.');
    expect(eng.description).toContain('PostgreSQL');
    expect(eng.description).not.toMatch(/<|&lt;/);
    expect(pfe).toMatchObject({ countryCode: 'TN', city: 'Tunis', type: 'INTERNSHIP', remote: false });
  });

  it('parses Lever with its ISO country and plain description', () => {
    const [o] = parseLever(lever, 'leverdemo', 'Lever Demo');
    expect(o).toMatchObject({ externalId: 'leverdemo:ad208490', company: 'Lever Demo', countryCode: 'US', city: 'Atlanta', remote: false });
    expect(o.description).toBe('Manage accounts.');
    expect(o.postedAt?.getUTCFullYear()).toBe(2026);
  });

  it('parses Ashby, skipping unlisted postings', () => {
    const offers = parseAshby(ashby, 'doctolib', 'Doctolib');
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ countryCode: 'DE', city: 'Köln', type: 'JOB', remote: false });
  });

  it('tolerates garbage input', () => {
    expect(parseGreenhouse(null, 's', 'c')).toEqual([]);
    expect(parseLever({ ok: false }, 's', 'c')).toEqual([]);
    expect(parseAshby('oops', 's', 'c')).toEqual([]);
  });

  it('classifies opportunity types and countries', () => {
    expect(detectType('Werkstudent Marketing')).toBe('INTERNSHIP');
    expect(detectType('Ausbildung Fachinformatiker')).toBe('AUSBILDUNG');
    expect(detectType('Alternance développeur')).toBe('AUSBILDUNG');
    expect(detectType('Senior Developer')).toBe('JOB');
    expect(detectCountry('Casablanca')).toBe('MA');
    expect(detectCountry('Alger, Algérie')).toBe('DZ');
    expect(detectCountry('Mars')).toBe('ZZ');
    expect(detectCountry('Candidate Experience (AUS)')).toBe('AU');
    expect(htmlToText(null)).toBeNull();
  });
});
