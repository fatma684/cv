import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { StorageService } from '../src/storage/storage.service';

/**
 * Full API journey against a real PostgreSQL database (TEST_DATABASE_URL, reset before the run).
 * Only object storage is faked, since it is an external service; everything else is the real app.
 */
describe('CareerPilot API (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const deletedPrefixes: string[] = [];
  // Unique per run so the suite can run repeatedly on the same database without resetting it.
  const run = Date.now().toString(36);
  const AUTOMATION = { 'x-automation-key': 'e2e-automation-key-0123456789abcdef' };

  const cv = {
    title: 'Backend CV',
    languageCode: 'en',
    currentData: {
      personalInfo: { fullName: 'Test User', email: 'user@example.com' },
      summary: 'Backend engineer working with Go and PostgreSQL.',
      experiences: [{ title: 'Backend Engineer', company: 'Acme', startDate: '2023-01', description: 'Go, PostgreSQL, Docker.' }],
      education: [],
      skills: ['Go', 'PostgreSQL', 'Docker'],
      languages: [{ name: 'English', level: 'C1' }],
      certifications: [],
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue({
        onModuleInit: async () => undefined,
        isHealthy: async () => true,
        deleteUserObjects: async (userId: string) => {
          deletedPrefixes.push(userId);
          return 0;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.close();
  });

  const register = async (email: string) => {
    const res = await http
      .post('/api/auth/register')
      .send({ email, password: 'E2e-Pass-1234!', firstName: 'Test', lastName: 'User', preferredLocale: 'en' })
      .expect(201);
    return { token: res.body.accessToken as string, userId: res.body.user.id as string };
  };

  it('runs the whole journey: plan → CV → matching → exports → privacy rights', async () => {
    const { token, userId } = await register(`journey-${run}@example.com`);
    const auth = { Authorization: `Bearer ${token}` };

    // Starts on the free plan with a fresh monthly window; plans are not purchasable without a provider.
    const usage = await http.get('/api/billing/usage').set(auth).expect(200);
    expect(usage.body).toMatchObject({ plan: 'FREE', monthlyAiUsed: 0, monthlyAiQuota: 30 });
    const plans = await http.get('/api/billing/plans').expect(200);
    expect(plans.body.every((p: { purchasable: boolean }) => !p.purchasable)).toBe(true);
    await http.post('/api/billing/checkout').set(auth).send({ plan: 'PRO', period: 'MONTHLY' }).expect(503);

    const created = await http.post('/api/cvs').set(auth).send(cv).expect(201);
    const cvId = created.body.id as string;

    const fixes = await http.get(`/api/cvs/${cvId}/corrections`).set(auth).expect(200);
    expect(fixes.body.score).toBeGreaterThan(0);
    expect(fixes.body.mistakes.map((m: { id: string }) => m.id)).toEqual(expect.arrayContaining(['no-link', 'no-phone']));

    // n8n-style ingestion: one relevant remote offer, one off-field offer.
    await http
      .post('/api/automation/offers')
      .set(AUTOMATION)
      .send({
        source: `e2e-${run}`,
        offers: [
          { externalId: 'be-1', title: 'Backend Engineer (Go)', company: 'Remote Co', countryCode: 'DE', type: 'JOB', url: 'https://example.com/1', description: 'Remote. Go, PostgreSQL, Kubernetes.' },
          { externalId: 'sales-1', title: 'Account Executive', company: 'Sales Co', countryCode: 'DE', type: 'JOB', url: 'https://example.com/2', description: 'Remote sales role.' },
        ],
      })
      .expect(201);
    await http.post('/api/automation/offers').send({ source: 'e2e', offers: [] }).expect(401);

    await http
      .put('/api/jobs/preferences')
      .set(auth)
      .send({ opportunityTypes: ['JOB'], countryCode: 'DE', cities: [], professionalField: 'Backend Engineer', keywords: ['Backend'], remoteOk: true, cvId, alertChannel: 'NONE', alertFrequency: 'WEEKLY', aiConsent: true })
      .expect(200);
    const matches = await http.get('/api/jobs/matches?status=NEW').set(auth).expect(200);
    const titles = matches.body.map((m: { jobOffer: { title: string } }) => m.jobOffer.title);
    expect(titles).toContain('Backend Engineer (Go)');
    expect(titles).not.toContain('Account Executive');
    expect(matches.body[0].missingSkills).toContain('Kubernetes');

    // Exports
    const pdf = await http.get(`/api/cvs/${cvId}/export-pdf`).set(auth).expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    const docx = await http.get(`/api/cvs/${cvId}/export-docx`).set(auth).buffer(true).expect(200);
    expect(docx.headers['content-type']).toContain('wordprocessingml');

    // Isolation: another user cannot read this CV.
    const other = await register(`intruder-${run}@example.com`);
    await http.get(`/api/cvs/${cvId}`).set({ Authorization: `Bearer ${other.token}` }).expect(404);

    // Right of access, then erasure.
    const exported = await http.get('/api/users/me/export').set(auth).expect(200);
    expect(exported.body.cvs).toHaveLength(1);
    expect(exported.body.jobMatches.length).toBeGreaterThan(0);
    expect(JSON.stringify(exported.body)).not.toContain('passwordHash');

    await http.delete('/api/users/me').set(auth).send({ password: 'wrong-password', confirm: 'DELETE' }).expect(401);
    await http.delete('/api/users/me').set(auth).send({ password: 'E2e-Pass-1234!', confirm: 'DELETE' }).expect(204);
    expect(deletedPrefixes).toContain(userId);
    await http.post('/api/auth/login').send({ email: `journey-${run}@example.com`, password: 'E2e-Pass-1234!' }).expect(401);
  });

  it('rejects unknown Konnect webhooks without granting anything', async () => {
    const res = await http.get('/api/billing/konnect/webhook?payment_ref=does-not-exist').expect(302);
    expect(res.headers.location).toMatch(/\/billing\?payment=error/);
  });
});
