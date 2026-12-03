import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { StorageService } from '../src/storage/storage.service';

/** Employer → candidate → university → inbox → autopilot, on a real database. */
describe('Career OS flows (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const run = Date.now().toString(36);
  const KEY = { 'x-automation-key': 'e2e-automation-key-0123456789abcdef' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue({ onModuleInit: async () => undefined, isHealthy: async () => true, deleteUserObjects: async () => 0 })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    http = request(app.getHttpServer());
  });
  afterAll(async () => app?.close());

  const register = async (who: string, extra: Record<string, string> = {}) => {
    const r = await http.post('/api/auth/register').send({ email: `${who}-${run}@example.com`, password: 'E2e-Pass-1234!', firstName: who, lastName: 'Test', ...extra }).expect(201);
    return { auth: { Authorization: `Bearer ${r.body.accessToken}` }, id: r.body.user.id as string };
  };

  it('employer posts, candidate is scored, invited and accepts; university sees the cohort', async () => {
    const employer = await register('emp', { accountType: 'employer', organization: `Atlas ${run}` });
    const uni = await register('uni', { accountType: 'university', organization: `ISET ${run}` });
    await http.post('/api/auth/register').send({ email: `x-${run}@example.com`, password: 'E2e-Pass-1234!', firstName: 'x', lastName: 'y', accountType: 'employer' }).expect(400);

    const cand = await register('cand');
    const cv = await http.post('/api/cvs').set(cand.auth).send({
      title: 'Data CV', languageCode: 'en',
      currentData: { personalInfo: { fullName: 'Cand Test', email: 'c@example.com' }, summary: 'Data analyst with Python and SQL.', experiences: [{ title: 'Data intern', company: 'Shop', startDate: '2025-01', description: 'Python and SQL reports for 3 stores.' }], education: [], skills: ['Python', 'SQL'], languages: [], certifications: [] },
    }).expect(201);
    const uniCode = (await http.get('/api/users/profile').set(uni.auth).expect(200)).body.universityCode as string;
    await http.patch('/api/users/profile').set(cand.auth).send({ universityCode: uniCode, shareWithSchool: true, targetField: 'Data' }).expect(200);
    await http.put('/api/jobs/preferences').set(cand.auth).send({ opportunityTypes: ['INTERNSHIP'], countryCode: 'TN', cities: ['Sfax'], professionalField: 'Data analyst', keywords: ['Data'], remoteOk: true, cvId: cv.body.id, alertChannel: 'NONE', alertFrequency: 'WEEKLY', aiConsent: true, visibleToEmployers: true }).expect(200);

    const posting = await http.post('/api/employer/postings').set(employer.auth).send({ title: 'Data Analyst Intern', type: 'INTERNSHIP', countryCode: 'TN', city: 'Sfax', skills: ['Python', 'SQL'], description: 'Six-month internship analysing delivery data with Python and SQL.' }).expect(201);
    await http.post('/api/jobs/scan').set(cand.auth).expect(201);

    const cands = await http.get(`/api/employer/postings/${posting.body.id}/candidates`).set(employer.auth).expect(200);
    const me = cands.body.find((c: { candidateId: string }) => c.candidateId === cand.id);
    expect(me).toBeDefined();
    expect(me.name).toBeNull();
    await http.get(`/api/employer/postings/${posting.body.id}/candidates`).set(cand.auth).expect(403);

    await http.post(`/api/employer/postings/${posting.body.id}/invite`).set(employer.auth).send({ candidateId: cand.id }).expect(201);
    const inv = await http.get('/api/invitations').set(cand.auth).expect(200);
    await http.post(`/api/invitations/${inv.body[0].id}/accept`).set(cand.auth).expect(201);
    const after = await http.get(`/api/employer/postings/${posting.body.id}/candidates`).set(employer.auth).expect(200);
    expect(after.body.find((c: { candidateId: string }) => c.candidateId === cand.id).name).toBe('cand Test');

    const cohort = await http.get('/api/university/cohort').set(uni.auth).expect(200);
    expect(cohort.body.students).toBe(1);
    await http.post('/api/university/advising').set(uni.auth).send({ studentId: cand.id }).expect(201);
    const notes = await http.get('/api/notifications').set(cand.auth).expect(200);
    expect(notes.body.map((n: { kind: string }) => n.kind)).toEqual(expect.arrayContaining(['advising']));

    // Inbox: forwarded recruiter email is classified and linked
    const match = (await http.get('/api/jobs/matches').set(cand.auth).expect(200)).body.find((m: { jobOffer: { title: string } }) => m.jobOffer.title === 'Data Analyst Intern');
    await http.post(`/api/jobs/matches/${match.id}/apply`).set(cand.auth).expect(201);
    const { address } = (await http.get('/api/inbox/address').set(cand.auth).expect(200)).body;
    await http.post('/api/automation/inbound-email').set(KEY).send({ to: address, from: `hr@atlas${run}.example`, subject: `Atlas ${run} — invitation à un entretien`, text: 'Nous souhaitons vous rencontrer jeudi.' }).expect(201);
    const inbox = await http.get('/api/inbox').set(cand.auth).expect(200);
    expect(inbox.body[0]).toMatchObject({ kind: 'INTERVIEW' });
    expect(inbox.body[0].folderId).toBeTruthy();
    await http.post(`/api/inbox/${inbox.body[0].id}/apply`).set(cand.auth).expect(201);
    const folder = await http.get(`/api/applications/${inbox.body[0].folderId}`).set(cand.auth).expect(200);
    expect(folder.body.status).toBe('INTERVIEW');
    await http.patch(`/api/applications/${folder.body.id}`).set(cand.auth).send({ status: 'SUBMITTED' }).expect(400);

    // Skills & interview
    const growth = await http.get(`/api/interview/${match.id}?type=hr`).set(cand.auth).expect(200);
    expect(growth.body.questions[0].q).toContain(`Atlas ${run}`);
    await http.post('/api/interview/feedback').set(cand.auth).send({ answer: 'We did things.' }).expect(201);
    await http.get('/api/learning/gaps').set(cand.auth).expect(200);

    // Autopilot: rules saved, queue computed
    await http.put('/api/autopilot/settings').set(cand.auth).send({ active: true, mode: 'PREPARE', minScore: 40, maxPerDay: 5 }).expect(200);
    await http.get('/api/autopilot/queue').set(cand.auth).expect(200);
  });
});
