import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createChildRow,
  findChildByOfficialId,
  linkWorkerUser,
  setChildSchool,
} from './fixtures';
import {
  cookieHeader,
  createAppForTest,
  createTestUser,
  login,
  resetDatabase,
  seedCore,
  type SeededCore,
} from './helpers';

let app: Express;
let core: SeededCore;

beforeAll(async () => {
  app = await createAppForTest();
});

beforeEach(async () => {
  await resetDatabase();
  core = await seedCore();
});

async function signIn(email: string): Promise<string> {
  const res = await login(app, email);
  expect(res.status).toBe(200);
  return cookieHeader(res);
}

async function createUserAndSignIn(
  roleKey: string,
  email: string,
  branchIds: string[] = [],
): Promise<{ cookie: string; userId: string }> {
  const user = await createTestUser({ orgId: core.orgId, roleKey, email, branchIds });
  return { cookie: await signIn(email), userId: String(user._id) };
}

async function makeChild(
  branchId: string,
  officialId: string,
  _overrides: Record<string, unknown> = {},
) {
  return createChildRow({
    organizationId: core.orgId,
    branchId,
    officialId,
    firstName: 'Test',
    lastName: officialId.slice(-4),
    sex: 'female',
    dateOfBirth: new Date('2014-04-04T00:00:00.000Z'),
    status: 'active',
    registrationDate: new Date('2026-01-05T00:00:00.000Z'),
  });
}

function workerPayload(branchId: string, overrides: Record<string, unknown> = {}) {
  return {
    employeeCode: 'TST-W-001',
    firstName: 'Emmanuel',
    lastName: 'Testmentor',
    branchId,
    phone: '+250788333444',
    email: 'emmanuel.test@example.org',
    jobTitle: 'Mentor',
    employmentType: 'full_time',
    startDate: '2025-02-03',
    ...overrides,
  };
}

async function createWorker(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/workers')
    .set('Cookie', cookie)
    .send(workerPayload(core.branchA, overrides));
  expect(res.status).toBe(201);
  return res.body.worker as { id: string; employeeCode: string };
}

async function createSchool(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/schools')
    .set('Cookie', cookie)
    .send({
      name: 'Bugesera Model Primary',
      code: 'BGA-PS',
      type: 'public',
      branchId: core.branchA,
      location: 'Nyamata',
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.school as { id: string; name: string; code: string };
}

async function createEvent(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/events')
    .set('Cookie', cookie)
    .send({
      title: 'February Center Day',
      type: 'center_day',
      branchId: core.branchA,
      date: '2026-02-14',
      startTime: '09:00',
      endTime: '13:00',
      location: 'Nyamata Center',
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.event as { id: string; title: string };
}

function academicPayload(childId: string, schoolId: string, overrides: Record<string, unknown> = {}) {
  return {
    childId,
    schoolId,
    academicYear: '2026',
    term: 'term1',
    className: 'P4',
    subjects: [
      { name: 'Mathematics', marks: 80, outOf: 100 },
      { name: 'English', marks: 60, outOf: 100 },
    ],
    teacherComment: 'Improving steadily.',
    ...overrides,
  };
}

function recordPayload(eventId: string, officialId: string, overrides: Record<string, unknown> = {}) {
  return {
    eventId,
    officialId,
    status: 'present',
    checkInAt: '2026-02-14T09:15:00.000Z',
    ...overrides,
  };
}

function binaryParser(res: any, callback: (error: Error | null, body?: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('schools and academic records', () => {
  it('creates schools, computes results from marks and enforces branch scope', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const adminB = await createUserAndSignIn('branch_admin', 'admin.b@example.org', [core.branchB]);
    const child = await makeChild(core.branchA, 'ANLM-2026-0101');

    const school = await createSchool(adminA.cookie);
    expect(school.code).toBe('BGA-PS');

    const duplicate = await request(app)
      .post('/api/schools')
      .set('Cookie', adminA.cookie)
      .send({
        name: 'Duplicate Primary',
        code: 'BGA-PS',
        type: 'private',
        branchId: core.branchA,
      });
    expect(duplicate.status).toBe(409);

    const options = await request(app)
      .get('/api/schools/options')
      .set('Cookie', adminA.cookie);
    expect(options.status).toBe(200);
    expect(options.body.schools).toHaveLength(1);

    const created = await request(app)
      .post('/api/academics')
      .set('Cookie', adminA.cookie)
      .send(academicPayload(String(child._id), school.id));
    expect(created.status).toBe(201);
    expect(created.body.record.average).toBe(70);
    expect(created.body.record.grade).toBe('B');
    expect(created.body.record.subjects).toHaveLength(2);

    const duplicateTerm = await request(app)
      .post('/api/academics')
      .set('Cookie', adminA.cookie)
      .send(academicPayload(String(child._id), school.id));
    expect(duplicateTerm.status).toBe(409);

    const scale = await request(app)
      .get('/api/academics/grading-scale')
      .set('Cookie', adminA.cookie);
    expect(scale.status).toBe(200);
    expect(scale.body.scale.length).toBeGreaterThanOrEqual(5);

    const history = await request(app)
      .get(`/api/academics/child/${child._id}`)
      .set('Cookie', adminA.cookie);
    expect(history.status).toBe(200);
    expect(history.body.records).toHaveLength(1);
    expect(history.body.records[0].school.code).toBe('BGA-PS');

    const updated = await request(app)
      .patch(`/api/academics/${created.body.record.id}`)
      .set('Cookie', adminA.cookie)
      .send({
        subjects: [
          { name: 'Mathematics', marks: 90, outOf: 100 },
          { name: 'English', marks: 70, outOf: 100 },
        ],
      });
    expect(updated.status).toBe(200);
    expect(updated.body.record.average).toBe(80);
    expect(updated.body.record.grade).toBe('A');

    const branchBList = await request(app)
      .get('/api/schools')
      .set('Cookie', adminB.cookie);
    expect(branchBList.status).toBe(200);
    expect(branchBList.body.total).toBe(0);

    const branchBAcademics = await request(app)
      .get('/api/academics')
      .set('Cookie', adminB.cookie);
    expect(branchBAcademics.status).toBe(200);
    expect(branchBAcademics.body.total).toBe(0);
  });

  it('lists children missing academic records for a term', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const child = await makeChild(core.branchA, 'ANLM-2026-0102');
    const school = await createSchool(adminA.cookie);

    const record = await request(app)
      .post('/api/academics')
      .set('Cookie', adminA.cookie)
      .send(academicPayload(String(child._id), school.id));
    expect(record.status).toBe(201);

    const missingTerm2 = await request(app)
      .get('/api/academics/missing?academicYear=2026&term=term2')
      .set('Cookie', adminA.cookie);
    expect(missingTerm2.status).toBe(200);
    expect(
      missingTerm2.body.items.map((item: { child: { officialId: string } }) => item.child.officialId),
    ).toContain('ANLM-2026-0102');

    const missingTerm1 = await request(app)
      .get('/api/academics/missing?academicYear=2026&term=term1')
      .set('Cookie', adminA.cookie);
    expect(missingTerm1.status).toBe(200);
    expect(
      missingTerm1.body.items.map((item: { child: { officialId: string } }) => item.child.officialId),
    ).not.toContain('ANLM-2026-0102');
  });
});

describe('attendance recording', () => {
  it('records by ID lookup, prevents duplicates, syncs offline records idempotently and audits corrections', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const officerA = await createUserAndSignIn('attendance_officer', 'officer.a@example.org', [
      core.branchA,
    ]);
    const childOne = await makeChild(core.branchA, 'ANLM-2026-0110');
    await makeChild(core.branchA, 'ANLM-2026-0111');
    const event = await createEvent(adminA.cookie);

    const lookup = await request(app)
      .get('/api/children/lookup?officialId=ANLM-2026-0110')
      .set('Cookie', officerA.cookie);
    expect(lookup.status).toBe(200);
    expect(lookup.body.child.officialId).toBe('ANLM-2026-0110');

    const clientUuid = '5c1f1e42-1f2a-4f1b-9c1e-7f5d9a2b3c4d';
    const recorded = await request(app)
      .post('/api/attendance')
      .set('Cookie', officerA.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0110', { clientUuid }));
    expect(recorded.status).toBe(201);
    expect(recorded.body.record.status).toBe('present');
    expect(recorded.body.record.method).toBe('id_lookup');

    const duplicate = await request(app)
      .post('/api/attendance')
      .set('Cookie', officerA.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0110'));
    console.log('DUPLICATE_RESPONSE', duplicate.status, JSON.stringify(duplicate.body));
    expect(duplicate.status).toBe(409);

    const resync = await request(app)
      .post('/api/attendance/sync')
      .set('Cookie', officerA.cookie)
      .send({
        records: [recordPayload(event.id, 'ANLM-2026-0110', { clientUuid, status: 'absent' })],
      });
    expect(resync.status).toBe(200);
    expect(resync.body).toMatchObject({ saved: 0, duplicates: 1 });
    expect(resync.body.failed).toHaveLength(0);

    const offlineUuid = '8d2b5f10-6a4c-4d2e-9d4f-1c3b5a7e9f01';
    const sync = await request(app)
      .post('/api/attendance/sync')
      .set('Cookie', officerA.cookie)
      .send({
        records: [
          recordPayload(event.id, 'ANLM-2026-0111', {
            clientUuid: offlineUuid,
            status: 'absent',
            checkInAt: '2026-02-14T09:40:00.000Z',
          }),
          recordPayload(event.id, 'ANLM-2026-9999', {
            clientUuid: '3a4b5c6d-7e8f-4a1b-8c2d-9e0f1a2b3c4d',
          }),
        ],
      });
    expect(sync.status).toBe(200);
    expect(sync.body.saved).toBe(1);
    expect(sync.body.duplicates).toBe(0);
    expect(sync.body.failed).toHaveLength(1);
    expect(sync.body.failed[0].clientUuid).toBe('3a4b5c6d-7e8f-4a1b-8c2d-9e0f1a2b3c4d');

    const summary = await request(app)
      .get(`/api/events/${event.id}/attendance`)
      .set('Cookie', officerA.cookie);
    expect(summary.status).toBe(200);
    expect(summary.body.counts).toEqual({ present: 1, absent: 1, marked: 2 });
    expect(summary.body.records).toHaveLength(2);

    const officerCorrection = await request(app)
      .patch(`/api/attendance/${recorded.body.record.id}`)
      .set('Cookie', officerA.cookie)
      .send({ status: 'absent' });
    expect(officerCorrection.status).toBe(403);

    const correction = await request(app)
      .patch(`/api/attendance/${recorded.body.record.id}`)
      .set('Cookie', adminA.cookie)
      .send({ status: 'absent', notes: 'Left early with guardian' });
    expect(correction.status).toBe(200);
    expect(correction.body.record.status).toBe('absent');

    const childSummary = await request(app)
      .get(`/api/attendance/child/${childOne._id}`)
      .set('Cookie', officerA.cookie);
    expect(childSummary.status).toBe(200);
    expect(childSummary.body.summary).toMatchObject({ present: 0, absent: 1, total: 1, percent: 0 });
    expect(childSummary.body.records[0].event.id).toBe(event.id);
  });

  it('rejects attendance on cancelled events and across branch scope', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const officerB = await createUserAndSignIn('attendance_officer', 'officer.b@example.org', [
      core.branchB,
    ]);
    await makeChild(core.branchA, 'ANLM-2026-0112');
    await makeChild(core.branchA, 'ANLM-2026-0113');
    const event = await createEvent(adminA.cookie);

    const crossBranch = await request(app)
      .get(`/api/events/${event.id}/attendance`)
      .set('Cookie', officerB.cookie);
    expect([403, 404]).toContain(crossBranch.status);

    const crossBranchRecord = await request(app)
      .post('/api/attendance')
      .set('Cookie', officerB.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0112'));
    expect([403, 404]).toContain(crossBranchRecord.status);

    const cancelled = await request(app)
      .patch(`/api/events/${event.id}`)
      .set('Cookie', adminA.cookie)
      .send({ status: 'cancelled' });
    expect(cancelled.status).toBe(200);

    const afterCancel = await request(app)
      .post('/api/attendance')
      .set('Cookie', adminA.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0112'));
    expect(afterCancel.status).toBe(400);
  });
});

describe('worker assignments and worker-scoped access', () => {
  it('bulk assigns an official ID range and transfers with history', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const dataEntry = await createUserAndSignIn('data_entry_officer', 'entry@example.org', [
      core.branchA,
    ]);
    for (const suffix of ['0101', '0102', '0103', '0104']) {
      await makeChild(core.branchA, `ANLM-2026-${suffix}`);
    }
    await makeChild(core.branchA, 'ANLM-2026-0500');
    const workerOne = await createWorker(adminA.cookie, { employeeCode: 'TST-W-001' });
    const workerTwo = await createWorker(adminA.cookie, {
      employeeCode: 'TST-W-002',
      email: 'worker.two@example.org',
      firstName: 'Alice',
    });

    const forbidden = await request(app)
      .post('/api/assignments/bulk-range')
      .set('Cookie', dataEntry.cookie)
      .send({
        workerId: workerOne.id,
        fromOfficialId: 'ANLM-2026-0100',
        toOfficialId: 'ANLM-2026-0199',
      });
    expect(forbidden.status).toBe(403);

    const range = await request(app)
      .post('/api/assignments/bulk-range')
      .set('Cookie', adminA.cookie)
      .send({
        workerId: workerOne.id,
        fromOfficialId: 'ANLM-2026-0100',
        toOfficialId: 'ANLM-2026-0199',
        notes: 'Pilot caseload',
      });
    expect(range.status).toBe(201);
    expect(range.body.assigned).toBe(4);
    expect(range.body.skipped).toBe(0);

    const repeat = await request(app)
      .post('/api/assignments/bulk-range')
      .set('Cookie', adminA.cookie)
      .send({
        workerId: workerOne.id,
        fromOfficialId: 'ANLM-2026-0100',
        toOfficialId: 'ANLM-2026-0199',
      });
    expect(repeat.status).toBe(201);
    expect(repeat.body.assigned).toBe(0);
    expect(repeat.body.skipped).toBe(4);

    const child = await findChildByOfficialId(core.orgId, 'ANLM-2026-0101');
    expect(child).not.toBeNull();

    const transfer = await request(app)
      .post('/api/assignments/transfer')
      .set('Cookie', adminA.cookie)
      .send({
        childId: String(child!._id),
        toWorkerId: workerTwo.id,
        reason: 'Caseload rebalance',
      });
    expect(transfer.status).toBe(201);
    expect(transfer.body.previous.status).toBe('ended');
    expect(transfer.body.previous.worker.id).toBe(workerOne.id);
    expect(transfer.body.assignment.status).toBe('active');
    expect(transfer.body.assignment.worker.id).toBe(workerTwo.id);

    const duplicateTransfer = await request(app)
      .post('/api/assignments/transfer')
      .set('Cookie', adminA.cookie)
      .send({ childId: String(child!._id), toWorkerId: workerTwo.id });
    expect(duplicateTransfer.status).toBe(409);

    const history = await request(app)
      .get('/api/assignments?status=ended&pageSize=10')
      .set('Cookie', adminA.cookie);
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(1);
    expect(history.body.items[0].endedReason).toBe('Caseload rebalance');
  });

  it('limits a mentor to assigned children in dashboard, lookup, attendance, reports and documents', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const mentor = await createUserAndSignIn('mentor', 'mentor.one@example.org', [core.branchA]);
    const childOne = await makeChild(core.branchA, 'ANLM-2026-0120');
    const childTwo = await makeChild(core.branchA, 'ANLM-2026-0121');
    const school = await createSchool(adminA.cookie);
    await setChildSchool(childTwo._id, school.id, 'P4');
    const worker = await createWorker(adminA.cookie, { employeeCode: 'TST-W-010' });
    const linked = await linkWorkerUser(worker.id, mentor.userId);
    expect(linked.modifiedCount).toBe(1);

    const assignment = await request(app)
      .post('/api/assignments')
      .set('Cookie', adminA.cookie)
      .send({ workerId: worker.id, childId: String(childTwo._id) });
    expect(assignment.status).toBe(201);

    const dashboard = await request(app)
      .get('/api/dashboard/worker')
      .set('Cookie', mentor.cookie);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.dashboard.worker.employeeCode).toBe('TST-W-010');
    expect(dashboard.body.dashboard.assignedChildren).toBe(1);
    expect(dashboard.body.dashboard.children).toHaveLength(1);
    expect(dashboard.body.dashboard.children[0].officialId).toBe('ANLM-2026-0121');
    expect(dashboard.body.dashboard.groups.bySchool[0].label).toContain('Bugesera');

    const adminDashboard = await request(app)
      .get('/api/dashboard/worker')
      .set('Cookie', adminA.cookie);
    expect(adminDashboard.status).toBe(403);

    const children = await request(app).get('/api/children').set('Cookie', mentor.cookie);
    expect(children.status).toBe(200);
    expect(children.body.total).toBe(1);
    expect(children.body.items[0].officialId).toBe('ANLM-2026-0121');

    const otherProfile = await request(app)
      .get(`/api/children/${childOne._id}`)
      .set('Cookie', mentor.cookie);
    expect(otherProfile.status).toBe(404);

    const ownLookup = await request(app)
      .get('/api/children/lookup?officialId=ANLM-2026-0121')
      .set('Cookie', mentor.cookie);
    expect(ownLookup.status).toBe(200);

    const otherLookup = await request(app)
      .get('/api/children/lookup?officialId=ANLM-2026-0120')
      .set('Cookie', mentor.cookie);
    expect(otherLookup.status).toBe(404);

    const event = await createEvent(adminA.cookie);
    const ownRecord = await request(app)
      .post('/api/attendance')
      .set('Cookie', mentor.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0121'));
    expect(ownRecord.status).toBe(201);

    const otherRecord = await request(app)
      .post('/api/attendance')
      .set('Cookie', mentor.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0120'));
    expect(otherRecord.status).toBe(404);

    const adminRecord = await request(app)
      .post('/api/academics')
      .set('Cookie', adminA.cookie)
      .send(academicPayload(String(childOne._id), school.id));
    expect(adminRecord.status).toBe(201);
    const ownAcademic = await request(app)
      .post('/api/academics')
      .set('Cookie', mentor.cookie)
      .send(academicPayload(String(childTwo._id), school.id));
    expect(ownAcademic.status).toBe(201);

    const adminTerm = await request(app)
      .post('/api/reports/preview')
      .set('Cookie', adminA.cookie)
      .send({ type: 'academic_term', academicYear: '2026', term: 'term1' });
    expect(adminTerm.status).toBe(200);
    expect(adminTerm.body.report.rows).toHaveLength(2);

    const mentorTerm = await request(app)
      .post('/api/reports/preview')
      .set('Cookie', mentor.cookie)
      .send({ type: 'academic_term', academicYear: '2026', term: 'term1' });
    expect(mentorTerm.status).toBe(200);
    expect(mentorTerm.body.report.rows).toHaveLength(1);
    expect(mentorTerm.body.report.rows[0][0]).toBe('ANLM-2026-0121');

    const png = Buffer.from(PNG_BASE64, 'base64');
    const ownUpload = await request(app)
      .post('/api/documents')
      .set('Cookie', mentor.cookie)
      .field('childId', String(childTwo._id))
      .field('category', 'academic_report')
      .field('title', 'Term 1 report card')
      .field('academicRecordId', ownAcademic.body.record.id)
      .attach('file', png, { filename: 'report-card.png', contentType: 'image/png' });
    expect(ownUpload.status).toBe(201);
    expect(ownUpload.body.document.mimeType).toBe('image/png');

    const otherUpload = await request(app)
      .post('/api/documents')
      .set('Cookie', mentor.cookie)
      .field('childId', String(childOne._id))
      .field('category', 'academic_report')
      .field('title', 'Not allowed')
      .attach('file', png, { filename: 'blocked.png', contentType: 'image/png' });
    expect(otherUpload.status).toBe(404);
  });
});

describe('report previews, exports and approvals', () => {
  it('builds previews and exports real records as PDF, XLSX and CSV', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const auditor = await createUserAndSignIn('auditor', 'auditor@example.org');
    const childOne = await makeChild(core.branchA, 'ANLM-2026-0130');
    const childTwo = await makeChild(core.branchA, 'ANLM-2026-0131');
    const school = await createSchool(adminA.cookie);
    const event = await createEvent(adminA.cookie);

    const academicOne = await request(app)
      .post('/api/academics')
      .set('Cookie', adminA.cookie)
      .send(academicPayload(String(childOne._id), school.id));
    expect(academicOne.status).toBe(201);
    const academicTwo = await request(app)
      .post('/api/academics')
      .set('Cookie', adminA.cookie)
      .send(
        academicPayload(String(childTwo._id), school.id, {
          className: 'P5',
          subjects: [
            { name: 'Mathematics', marks: 90, outOf: 100 },
            { name: 'English', marks: 70, outOf: 100 },
          ],
        }),
      );
    expect(academicTwo.status).toBe(201);

    const first = await request(app)
      .post('/api/attendance')
      .set('Cookie', adminA.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0130'));
    expect(first.status).toBe(201);
    const second = await request(app)
      .post('/api/attendance')
      .set('Cookie', adminA.cookie)
      .send(recordPayload(event.id, 'ANLM-2026-0131', { status: 'absent' }));
    expect(second.status).toBe(201);

    const attendancePreview = await request(app)
      .post('/api/reports/preview')
      .set('Cookie', adminA.cookie)
      .send({ type: 'attendance_event', eventId: event.id });
    expect(attendancePreview.status).toBe(200);
    expect(attendancePreview.body.report.rows).toHaveLength(2);
    expect(attendancePreview.body.report.summary).toEqual(
      expect.arrayContaining([{ label: 'Present', value: '1' }]),
    );
    expect(attendancePreview.body.report.organizationName).toBe('ANLM Test Organization');

    const academicPreview = await request(app)
      .post('/api/reports/preview')
      .set('Cookie', adminA.cookie)
      .send({ type: 'academic_term', academicYear: '2026', term: 'term1' });
    expect(academicPreview.status).toBe(200);
    expect(academicPreview.body.report.rows).toHaveLength(2);
    expect(academicPreview.body.report.summary).toEqual(
      expect.arrayContaining([{ label: 'Overall average', value: '75%' }]),
    );

    const missingPreview = await request(app)
      .post('/api/reports/preview')
      .set('Cookie', adminA.cookie)
      .send({ type: 'missing_academics', academicYear: '2026', term: 'term2' });
    expect(missingPreview.status).toBe(200);
    expect(missingPreview.body.report.rows.map((row: (string | number)[]) => row[0])).toEqual(
      expect.arrayContaining(['ANLM-2026-0130', 'ANLM-2026-0131']),
    );

    const pdf = await request(app)
      .post('/api/reports/export')
      .set('Cookie', adminA.cookie)
      .send({ type: 'attendance_event', eventId: event.id, format: 'pdf' })
      .buffer(true)
      .parse(binaryParser);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toContain('.pdf');
    expect(Buffer.isBuffer(pdf.body)).toBe(true);
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');

    const xlsx = await request(app)
      .post('/api/reports/export')
      .set('Cookie', adminA.cookie)
      .send({ type: 'academic_term', academicYear: '2026', term: 'term1', format: 'xlsx' })
      .buffer(true)
      .parse(binaryParser);
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers['content-type']).toContain('spreadsheetml');
    expect((xlsx.body as Buffer).subarray(0, 2).toString()).toBe('PK');

    const csv = await request(app)
      .post('/api/reports/export')
      .set('Cookie', adminA.cookie)
      .send({ type: 'attendance_event', eventId: event.id, format: 'csv' })
      .buffer(true)
      .parse(binaryParser);
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect((csv.body as Buffer).subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect((csv.body as Buffer).toString('utf8')).toContain('Official ID');

    const denied = await request(app)
      .post('/api/reports/export')
      .set('Cookie', auditor.cookie)
      .send({ type: 'attendance_event', eventId: event.id, format: 'pdf' });
    expect(denied.status).toBe(403);
  });

  it('enforces the submission and approval workflow with permissions', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const adminB = await createUserAndSignIn('branch_admin', 'admin.b@example.org', [core.branchB]);
    const mentor = await createUserAndSignIn('mentor', 'mentor.two@example.org', [core.branchA]);
    const child = await makeChild(core.branchA, 'ANLM-2026-0140');
    const worker = await createWorker(adminA.cookie, { employeeCode: 'TST-W-020' });
    await linkWorkerUser(worker.id, mentor.userId);
    await request(app)
      .post('/api/assignments')
      .set('Cookie', adminA.cookie)
      .send({ workerId: worker.id, childId: String(child._id) })
      .expect(201);

    const created = await request(app)
      .post('/api/reports/submissions')
      .set('Cookie', mentor.cookie)
      .send({
        type: 'children_roster',
        title: 'Caseload roster',
        params: { type: 'children_roster' },
        draft: true,
      });
    expect(created.status).toBe(201);
    expect(created.body.submission.status).toBe('draft');
    const submissionId = created.body.submission.id as string;

    const submitted = await request(app)
      .patch(`/api/reports/submissions/${submissionId}/submit`)
      .set('Cookie', mentor.cookie);
    expect(submitted.status).toBe(200);
    expect(submitted.body.submission.status).toBe('submitted');

    const selfReview = await request(app)
      .post(`/api/reports/submissions/${submissionId}/review`)
      .set('Cookie', mentor.cookie)
      .send({ action: 'start_review' });
    expect(selfReview.status).toBe(403);

    const otherBranch = await request(app)
      .get(`/api/reports/submissions/${submissionId}`)
      .set('Cookie', adminB.cookie);
    expect([403, 404]).toContain(otherBranch.status);

    const startReview = await request(app)
      .post(`/api/reports/submissions/${submissionId}/review`)
      .set('Cookie', adminA.cookie)
      .send({ action: 'start_review' });
    expect(startReview.status).toBe(200);
    expect(startReview.body.submission.status).toBe('under_review');

    const approved = await request(app)
      .post(`/api/reports/submissions/${submissionId}/review`)
      .set('Cookie', adminA.cookie)
      .send({ action: 'approve', note: 'Checked against the roster.' });
    expect(approved.status).toBe(200);
    expect(approved.body.submission.status).toBe('approved');
    expect(approved.body.submission.history.map((entry: { status: string }) => entry.status)).toEqual(
      ['draft', 'submitted', 'under_review', 'approved'],
    );

    const second = await request(app)
      .post('/api/reports/submissions')
      .set('Cookie', mentor.cookie)
      .send({
        type: 'children_roster',
        title: 'Caseload roster correction',
        params: { type: 'children_roster' },
      });
    expect(second.status).toBe(201);
    const secondId = second.body.submission.id as string;

    const missingNote = await request(app)
      .post(`/api/reports/submissions/${secondId}/review`)
      .set('Cookie', adminA.cookie)
      .send({ action: 'request_correction' });
    expect(missingNote.status).toBe(422);

    const correction = await request(app)
      .post(`/api/reports/submissions/${secondId}/review`)
      .set('Cookie', adminA.cookie)
      .send({ action: 'request_correction', note: 'Add the missing class column.' });
    expect(correction.status).toBe(200);
    expect(correction.body.submission.status).toBe('requires_correction');

    const resubmitted = await request(app)
      .patch(`/api/reports/submissions/${secondId}/submit`)
      .set('Cookie', mentor.cookie);
    expect(resubmitted.status).toBe(200);
    expect(resubmitted.body.submission.status).toBe('submitted');

    const list = await request(app)
      .get('/api/reports/submissions?pageSize=10')
      .set('Cookie', adminA.cookie);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(2);
    expect(list.body.items[0].status).toBe('submitted');
  });
});
