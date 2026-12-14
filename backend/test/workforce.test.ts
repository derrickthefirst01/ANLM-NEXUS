import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createChildRow } from './fixtures';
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

async function signIn(email: string, password = 'TestPassword#2026'): Promise<string> {
  const res = await login(app, email, password);
  expect(res.status).toBe(200);
  return cookieHeader(res);
}

async function createUserAndSignIn(
  roleKey: string,
  email: string,
  branchIds: string[] = [],
): Promise<string> {
  await createTestUser({ orgId: core.orgId, roleKey, email, branchIds });
  return signIn(email);
}

async function makeChild(branchId: string, officialId: string) {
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

function sponsorPayload(branchId: string, overrides: Record<string, unknown> = {}) {
  return {
    name: 'Grace Test Partner',
    type: 'church',
    branchId,
    contactPerson: 'Daniel Test',
    email: 'partner@example.org',
    phone: '+250788111222',
    country: 'Rwanda',
    city: 'Kigali',
    ...overrides,
  };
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

async function createSponsor(cookies: string, branchId = core.branchA) {
  const res = await request(app)
    .post('/api/sponsors')
    .set('Cookie', cookies)
    .send(sponsorPayload(branchId));
  expect(res.status).toBe(201);
  return res.body.sponsor as { id: string; name: string };
}

async function createWorker(cookies: string, branchId = core.branchA) {
  const res = await request(app)
    .post('/api/workers')
    .set('Cookie', cookies)
    .send(workerPayload(branchId));
  expect(res.status).toBe(201);
  return res.body.worker as { id: string; employeeCode: string };
}

describe('sponsors and sponsorships', () => {
  it('creates sponsors and enforces branch scope', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const adminB = await createUserAndSignIn('branch_admin', 'admin.b@example.org', [core.branchB]);
    const dataEntry = await createUserAndSignIn('data_entry_officer', 'entry@example.org', [
      core.branchA,
    ]);

    const sponsor = await createSponsor(adminA);

    const listA = await request(app).get('/api/sponsors').set('Cookie', adminA);
    expect(listA.status).toBe(200);
    expect(listA.body.total).toBe(1);

    const listB = await request(app).get('/api/sponsors').set('Cookie', adminB);
    expect(listB.status).toBe(200);
    expect(listB.body.total).toBe(0);

    const crossBranch = await request(app)
      .get(`/api/sponsors/${sponsor.id}`)
      .set('Cookie', adminB);
    expect(crossBranch.status).toBe(404);

    const forbidden = await request(app).get('/api/sponsors').set('Cookie', dataEntry);
    expect(forbidden.status).toBe(403);
  });

  it('prevents duplicate active sponsorships and supports ending then re-sponsoring', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const sponsor = await createSponsor(adminA);
    const childA = await makeChild(core.branchA, 'BUG-T-1001');
    const childB = await makeChild(core.branchB, 'BUG-T-1002');

    const created = await request(app)
      .post('/api/sponsorships')
      .set('Cookie', adminA)
      .send({ sponsorId: sponsor.id, childId: String(childA._id), startDate: '2026-01-10' });
    expect(created.status).toBe(201);
    expect(created.body.sponsorship.status).toBe('active');

    const duplicate = await request(app)
      .post('/api/sponsorships')
      .set('Cookie', adminA)
      .send({ sponsorId: sponsor.id, childId: String(childA._id) });
    expect(duplicate.status).toBe(409);

    const wrongBranch = await request(app)
      .post('/api/sponsorships')
      .set('Cookie', adminA)
      .send({ sponsorId: sponsor.id, childId: String(childB._id) });
    expect(wrongBranch.status).toBe(404);

    const badEnd = await request(app)
      .post(`/api/sponsorships/${created.body.sponsorship.id}/end`)
      .set('Cookie', adminA)
      .send({ endDate: '2025-12-01' });
    expect(badEnd.status).toBe(400);

    const ended = await request(app)
      .post(`/api/sponsorships/${created.body.sponsorship.id}/end`)
      .set('Cookie', adminA)
      .send({ endDate: '2026-03-01', reason: 'Pilot relationship completed' });
    expect(ended.status).toBe(200);
    expect(ended.body.sponsorship.status).toBe('ended');

    const again = await request(app)
      .post('/api/sponsorships')
      .set('Cookie', adminA)
      .send({ sponsorId: sponsor.id, childId: String(childA._id), startDate: '2026-03-02' });
    expect(again.status).toBe(201);
    expect(again.body.sponsorship.status).toBe('active');

    const childC = await makeChild(core.branchA, 'BUG-T-1003');
    const defaultStart = await request(app)
      .post('/api/sponsorships')
      .set('Cookie', adminA)
      .send({ sponsorId: sponsor.id, childId: String(childC._id) });
    expect(defaultStart.status).toBe(201);

    const sameDayEnd = await request(app)
      .post(`/api/sponsorships/${defaultStart.body.sponsorship.id}/end`)
      .set('Cookie', adminA)
      .send({ endDate: new Date().toISOString().slice(0, 10) });
    expect(sameDayEnd.status).toBe(200);

    const deactivate = await request(app)
      .patch(`/api/sponsors/${sponsor.id}`)
      .set('Cookie', adminA)
      .send({ status: 'inactive' });
    expect(deactivate.status).toBe(409);

    const history = await request(app)
      .get(`/api/sponsorships?childId=${String(childA._id)}`)
      .set('Cookie', adminA);
    expect(history.status).toBe(200);
    expect(history.body.total).toBe(2);
  });
});

describe('workers, accounts and assignments', () => {
  it('creates worker accounts, bulk assigns children and scopes mentor access', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const adminB = await createUserAndSignIn('branch_admin', 'admin.b@example.org', [core.branchB]);
    const worker = await createWorker(adminA);

    const hidden = await request(app)
      .get(`/api/workers/${worker.id}`)
      .set('Cookie', adminB);
    expect(hidden.status).toBe(404);

    const childA1 = await makeChild(core.branchA, 'BUG-T-2001');
    const childA2 = await makeChild(core.branchA, 'BUG-T-2002');
    const childA3 = await makeChild(core.branchA, 'BUG-T-2003');

    const account = await request(app)
      .post(`/api/workers/${worker.id}/account`)
      .set('Cookie', adminA)
      .send({
        email: 'mentor.a@example.org',
        password: 'MentorPass#2026',
        roleKey: 'mentor',
      });
    expect(account.status).toBe(201);
    expect(account.body.worker.account.email).toBe('mentor.a@example.org');

    const duplicateAccount = await request(app)
      .post(`/api/workers/${worker.id}/account`)
      .set('Cookie', adminA)
      .send({
        email: 'mentor.b@example.org',
        password: 'MentorPass#2026',
        roleKey: 'mentor',
      });
    expect(duplicateAccount.status).toBe(409);

    const bulk = await request(app)
      .post('/api/assignments/bulk')
      .set('Cookie', adminA)
      .send({
        workerId: worker.id,
        childIds: [String(childA1._id), String(childA2._id), String(childA1._id)],
      });
    expect(bulk.status).toBe(201);
    expect(bulk.body.assigned).toBe(2);
    expect(bulk.body.skipped).toBe(0);

    const reBulk = await request(app)
      .post('/api/assignments/bulk')
      .set('Cookie', adminA)
      .send({ workerId: worker.id, childIds: [String(childA1._id), String(childA2._id)] });
    expect(reBulk.status).toBe(201);
    expect(reBulk.body.assigned).toBe(0);
    expect(reBulk.body.skipped).toBe(2);

    const mentor = await signIn('mentor.a@example.org', 'MentorPass#2026');

    const children = await request(app).get('/api/children').set('Cookie', mentor);
    expect(children.status).toBe(200);
    expect(children.body.total).toBe(2);
    const ids = (children.body.items as Array<{ id: string }>).map((row) => row.id);
    expect(ids).toEqual(expect.arrayContaining([String(childA1._id), String(childA2._id)]));

    const allowed = await request(app)
      .get(`/api/children/${String(childA1._id)}`)
      .set('Cookie', mentor);
    expect(allowed.status).toBe(200);

    const denied = await request(app)
      .get(`/api/children/${String(childA3._id)}`)
      .set('Cookie', mentor);
    expect(denied.status).toBe(404);

    expect((await request(app).get('/api/workers').set('Cookie', mentor)).status).toBe(403);
    expect((await request(app).get('/api/sponsors').set('Cookie', mentor)).status).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/assignments')
          .set('Cookie', mentor)
          .send({ workerId: worker.id, childId: String(childA3._id) })
      ).status,
    ).toBe(403);

    const active = await request(app)
      .get(`/api/assignments?workerId=${worker.id}&status=active`)
      .set('Cookie', adminA);
    expect(active.status).toBe(200);
    expect(active.body.total).toBe(2);

    const firstAssignment = active.body.items[0] as { id: string; child: { id: string } };
    const todayIso = new Date().toISOString().slice(0, 10);
    const ended = await request(app)
      .post(`/api/assignments/${firstAssignment.id}/end`)
      .set('Cookie', adminA)
      .send({ endDate: todayIso, reason: 'Mentoring cycle completed' });
    expect(ended.status).toBe(200);
    expect(ended.body.assignment.status).toBe('ended');

    const remaining = await request(app).get('/api/children').set('Cookie', mentor);
    expect(remaining.body.total).toBe(1);

    const removedChild = await request(app)
      .get(`/api/children/${firstAssignment.child.id}`)
      .set('Cookie', mentor);
    expect(removedChild.status).toBe(404);

    const blockedDeactivate = await request(app)
      .patch(`/api/workers/${worker.id}`)
      .set('Cookie', adminA)
      .send({ status: 'inactive' });
    expect(blockedDeactivate.status).toBe(409);

    const secondAssignment = active.body.items[1] as { id: string };
    await request(app)
      .post(`/api/assignments/${secondAssignment.id}/end`)
      .set('Cookie', adminA)
      .send({});

    const deactivated = await request(app)
      .patch(`/api/workers/${worker.id}`)
      .set('Cookie', adminA)
      .send({ status: 'inactive' });
    expect(deactivated.status).toBe(200);

    const sessionRevoked = await request(app).get('/api/children').set('Cookie', mentor);
    expect(sessionRevoked.status).toBe(401);
  });

  it('enforces worker management permissions', async () => {
    const entry = await createUserAndSignIn('data_entry_officer', 'entry@example.org', [
      core.branchA,
    ]);
    const sponsorshipOfficer = await createUserAndSignIn(
      'sponsorship_officer',
      'sponsor.officer@example.org',
      [core.branchA],
    );
    const mentorUser = await createTestUser({
      orgId: core.orgId,
      roleKey: 'mentor',
      email: 'unassigned.mentor@example.org',
      branchIds: [core.branchA],
    });
    expect(mentorUser).toBeTruthy();
    const mentor = await signIn('unassigned.mentor@example.org');

    expect((await request(app).get('/api/workers').set('Cookie', entry)).status).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/workers')
          .set('Cookie', sponsorshipOfficer)
          .send(workerPayload(core.branchA))
      ).status,
    ).toBe(403);
    expect((await request(app).get('/api/assignments').set('Cookie', mentor)).status).toBe(403);
    expect((await request(app).get('/api/children').set('Cookie', mentor)).body.total).toBe(0);
  });
});

describe('child lifecycle integration', () => {
  it('ends sponsorships and assignments when a child is transferred', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin.a@example.org', [core.branchA]);
    const superAdmin = await createTestUser({
      orgId: core.orgId,
      roleKey: 'super_admin',
      email: 'root@example.org',
      branchIds: [core.branchA, core.branchB],
    });
    expect(superAdmin).toBeTruthy();
    const root = await signIn('root@example.org');

    const sponsor = await createSponsor(adminA);
    const worker = await createWorker(adminA);
    const child = await makeChild(core.branchA, 'BUG-T-3001');

    await request(app)
      .post('/api/sponsorships')
      .set('Cookie', adminA)
      .send({ sponsorId: sponsor.id, childId: String(child._id), startDate: '2026-01-10' })
      .expect(201);

    const assignment = await request(app)
      .post('/api/assignments')
      .set('Cookie', adminA)
      .send({ workerId: worker.id, childId: String(child._id) });
    expect(assignment.status).toBe(201);

    await request(app)
      .post(`/api/workers/${worker.id}/account`)
      .set('Cookie', adminA)
      .send({
        email: 'mentor.transfer@example.org',
        password: 'MentorPass#2026',
        roleKey: 'mentor',
      })
      .expect(201);
    const mentor = await signIn('mentor.transfer@example.org', 'MentorPass#2026');
    expect(
      (await request(app).get(`/api/children/${String(child._id)}`).set('Cookie', mentor)).status,
    ).toBe(200);

    const transferred = await request(app)
      .post(`/api/children/${String(child._id)}/transfer`)
      .set('Cookie', root)
      .send({ branchId: core.branchB, reason: 'Family relocated' });
    expect(transferred.status).toBe(200);
    expect(transferred.body.child.branch.id).toBe(core.branchB);

    const sponsorshipList = await request(app)
      .get(`/api/sponsorships?childId=${String(child._id)}`)
      .set('Cookie', adminA);
    expect(sponsorshipList.body.total).toBe(1);
    expect(sponsorshipList.body.items[0].status).toBe('ended');
    expect(sponsorshipList.body.items[0].endedReason).toContain('transferred');

    const assignmentList = await request(app)
      .get(`/api/assignments?childId=${String(child._id)}`)
      .set('Cookie', adminA);
    expect(assignmentList.body.total).toBe(1);
    expect(assignmentList.body.items[0].status).toBe('ended');

    const nowDenied = await request(app)
      .get(`/api/children/${String(child._id)}`)
      .set('Cookie', mentor);
    expect(nowDenied.status).toBe(404);
  });
});
