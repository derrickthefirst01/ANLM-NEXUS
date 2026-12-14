import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { findAuditLog } from './fixtures';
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
): Promise<string> {
  await createTestUser({ orgId: core.orgId, roleKey, email, branchIds });
  return signIn(email);
}

function childPayload(overrides: Record<string, unknown> = {}) {
  return {
    officialId: 'BUG-T-0001',
    firstName: 'Aline',
    lastName: 'Testchild',
    sex: 'female',
    dateOfBirth: '2015-05-10',
    branchId: core.branchA,
    guardians: [
      {
        name: 'Test Guardian',
        relationship: 'mother',
        phone: '+250788000000',
        isPrimary: true,
      },
    ],
    ...overrides,
  };
}

async function createChild(cookies: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/children')
    .set('Cookie', cookies)
    .send(childPayload(overrides));
  expect(res.status).toBe(201);
  return res.body.child as Record<string, unknown> & { id: string; guardians: unknown[] };
}

describe('child management', () => {
  it('creates a child with guardians, normalizes the official ID and records history', async () => {
    const cookies = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);

    const res = await request(app)
      .post('/api/children')
      .set('Cookie', cookies)
      .send(childPayload({ officialId: 'bug-t-0001' }));

    expect(res.status).toBe(201);
    expect(res.body.child.officialId).toBe('BUG-T-0001');
    expect(res.body.child.branch.id).toBe(core.branchA);
    expect(res.body.child.guardians).toHaveLength(1);
    expect(res.body.child.guardians[0].isPrimary).toBe(true);

    const history = await request(app)
      .get(`/api/children/${res.body.child.id}/history`)
      .set('Cookie', cookies);
    expect(history.status).toBe(200);
    expect(history.body.total).toBe(1);
    expect(history.body.items[0].type).toBe('created');

    const byId = await request(app)
      .get('/api/children?search=bug-t-0001')
      .set('Cookie', cookies);
    expect(byId.status).toBe(200);
    expect(byId.body.items).toHaveLength(1);

    const byGuardian = await request(app)
      .get('/api/children?search=Test%20Guardian')
      .set('Cookie', cookies);
    expect(byGuardian.status).toBe(200);
    expect(byGuardian.body.items).toHaveLength(1);

    const audit = await findAuditLog('child.created', res.body.child.id);
    expect(audit).not.toBeNull();
  });

  it('rejects duplicate official IDs and invalid data', async () => {
    const cookies = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);
    await createChild(cookies);

    const duplicate = await request(app)
      .post('/api/children')
      .set('Cookie', cookies)
      .send(childPayload({ firstName: 'Second' }));
    expect(duplicate.status).toBe(409);

    const future = await request(app)
      .post('/api/children')
      .set('Cookie', cookies)
      .send(childPayload({ officialId: 'BUG-T-0002', dateOfBirth: '2099-01-01' }));
    expect(future.status).toBe(422);

    const noPhone = await request(app)
      .post('/api/children')
      .set('Cookie', cookies)
      .send(
        childPayload({
          officialId: 'BUG-T-0003',
          guardians: [{ name: 'No Phone', relationship: 'father', phone: '' }],
        }),
      );
    expect(noPhone.status).toBe(422);

    const twoPrimary = await request(app)
      .post('/api/children')
      .set('Cookie', cookies)
      .send(
        childPayload({
          officialId: 'BUG-T-0004',
          guardians: [
            { name: 'One', relationship: 'mother', phone: '+250788000001', isPrimary: true },
            { name: 'Two', relationship: 'father', phone: '+250788000002', isPrimary: true },
          ],
        }),
      );
    expect(twoPrimary.status).toBe(422);
  });

  it('enforces branch scope, tenant access and permission boundaries', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin-a@test.local', [core.branchA]);
    const adminB = await createUserAndSignIn('branch_admin', 'admin-b@test.local', [core.branchB]);

    const childA = await createChild(adminA);
    const childB = await createChild(adminB, {
      officialId: 'BUG-T-0100',
      firstName: 'Branch',
      lastName: 'Beta',
      branchId: core.branchB,
    });

    const hidden = await request(app)
      .get(`/api/children/${childB.id}`)
      .set('Cookie', adminA);
    expect(hidden.status).toBe(404);

    const listA = await request(app).get('/api/children').set('Cookie', adminA);
    expect(listA.status).toBe(200);
    expect(listA.body.items.map((item: { id: string }) => item.id)).toEqual([childA.id]);

    const filtered = await request(app)
      .get(`/api/children?branchId=${core.branchB}`)
      .set('Cookie', adminA);
    expect(filtered.status).toBe(403);

    const crossBranchCreate = await request(app)
      .post('/api/children')
      .set('Cookie', adminA)
      .send(childPayload({ officialId: 'BUG-T-0200', branchId: core.branchB }));
    expect(crossBranchCreate.status).toBe(403);

    const mentor = await createUserAndSignIn('mentor', 'mentor@test.local');
    const mentorList = await request(app).get('/api/children').set('Cookie', mentor);
    expect(mentorList.status).toBe(200);
    expect(mentorList.body.items).toHaveLength(0);

    const mentorDetail = await request(app)
      .get(`/api/children/${childA.id}`)
      .set('Cookie', mentor);
    expect(mentorDetail.status).toBe(404);

    const attendance = await createUserAndSignIn('attendance_officer', 'attendance@test.local', [
      core.branchA,
    ]);
    const forbidden = await request(app).get('/api/children').set('Cookie', attendance);
    expect(forbidden.status).toBe(403);
  });

  it('updates a profile and records field changes without exposing note values', async () => {
    const cookies = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);
    const child = await createChild(cookies);

    const res = await request(app)
      .patch(`/api/children/${child.id}`)
      .set('Cookie', cookies)
      .send({ firstName: 'Aline Marie', notes: 'Guardian follow-up requested.' });
    expect(res.status).toBe(200);
    expect(res.body.child.firstName).toBe('Aline Marie');
    expect(res.body.child.notes).toBe('Guardian follow-up requested.');

    const history = await request(app)
      .get(`/api/children/${child.id}/history`)
      .set('Cookie', cookies);
    expect(history.body.items[0].type).toBe('updated');
    const changes = history.body.items[0].changes as Array<Record<string, string | undefined>>;
    const firstNameChange = changes.find((change) => change.field === 'firstName');
    expect(firstNameChange?.from).toBe('Aline');
    expect(firstNameChange?.to).toBe('Aline Marie');
    const noteChange = changes.find((change) => change.field === 'notes');
    expect(noteChange).toBeTruthy();
    expect(noteChange?.from).toBeUndefined();
    expect(noteChange?.to).toBeUndefined();
  });

  it('changes status with a reason and transfers between branches', async () => {
    const adminA = await createUserAndSignIn('branch_admin', 'admin-a@test.local', [core.branchA]);
    const root = await createUserAndSignIn('super_admin', 'root@test.local');
    const child = await createChild(adminA);

    const missingReason = await request(app)
      .patch(`/api/children/${child.id}/status`)
      .set('Cookie', adminA)
      .send({ status: 'inactive' });
    expect(missingReason.status).toBe(422);

    const inactive = await request(app)
      .patch(`/api/children/${child.id}/status`)
      .set('Cookie', adminA)
      .send({ status: 'inactive', reason: 'Family relocated temporarily.' });
    expect(inactive.status).toBe(200);
    expect(inactive.body.child.status).toBe('inactive');

    const repeated = await request(app)
      .patch(`/api/children/${child.id}/status`)
      .set('Cookie', adminA)
      .send({ status: 'inactive', reason: 'No change.' });
    expect(repeated.status).toBe(400);

    const crossBranchTransfer = await request(app)
      .post(`/api/children/${child.id}/transfer`)
      .set('Cookie', adminA)
      .send({ branchId: core.branchB });
    expect(crossBranchTransfer.status).toBe(403);

    const transfer = await request(app)
      .post(`/api/children/${child.id}/transfer`)
      .set('Cookie', root)
      .send({ branchId: core.branchB, reason: 'Pilot reassignment.' });
    expect(transfer.status).toBe(200);
    expect(transfer.body.child.branch.id).toBe(core.branchB);

    const oldScope = await request(app)
      .get(`/api/children/${child.id}`)
      .set('Cookie', adminA);
    expect(oldScope.status).toBe(404);

    const history = await request(app)
      .get(`/api/children/${child.id}/history`)
      .set('Cookie', root);
    expect(history.body.items.some((item: { type: string }) => item.type === 'branch_transferred')).toBe(
      true,
    );
  });

  it('archives and restores records with the archive permission', async () => {
    const admin = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);
    const entry = await createUserAndSignIn('data_entry_officer', 'entry@test.local', [
      core.branchA,
    ]);
    const child = await createChild(admin);

    const denied = await request(app)
      .post(`/api/children/${child.id}/archive`)
      .set('Cookie', entry)
      .send({ reason: 'Attempt without archive permission.' });
    expect(denied.status).toBe(403);

    const missingReason = await request(app)
      .post(`/api/children/${child.id}/archive`)
      .set('Cookie', admin)
      .send({});
    expect(missingReason.status).toBe(422);

    const archived = await request(app)
      .post(`/api/children/${child.id}/archive`)
      .set('Cookie', admin)
      .send({ reason: 'Duplicate pilot record.' });
    expect(archived.status).toBe(200);
    expect(archived.body.child.isArchived).toBe(true);

    const hidden = await request(app).get('/api/children').set('Cookie', admin);
    expect(hidden.body.items).toHaveLength(0);

    const included = await request(app)
      .get('/api/children?includeArchived=true')
      .set('Cookie', admin);
    expect(included.body.items).toHaveLength(1);

    const editArchived = await request(app)
      .patch(`/api/children/${child.id}`)
      .set('Cookie', admin)
      .send({ firstName: 'Blocked' });
    expect(editArchived.status).toBe(409);

    const restored = await request(app)
      .post(`/api/children/${child.id}/restore`)
      .set('Cookie', admin)
      .send({ reason: 'Archived in error.' });
    expect(restored.status).toBe(200);
    expect(restored.body.child.isArchived).toBe(false);

    const history = await request(app)
      .get(`/api/children/${child.id}/history`)
      .set('Cookie', admin);
    const types = history.body.items.map((item: { type: string }) => item.type);
    expect(types).toContain('archived');
    expect(types).toContain('restored');
  });

  it('manages guardians and keeps a single primary guardian', async () => {
    const admin = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);
    const child = await createChild(admin);
    const firstGuardian = (child.guardians[0] as { id: string }).id;

    const added = await request(app)
      .post(`/api/children/${child.id}/guardians`)
      .set('Cookie', admin)
      .send({
        name: 'Second Guardian',
        relationship: 'father',
        phone: '+250788000002',
        isPrimary: true,
      });
    expect(added.status).toBe(201);
    const guardians = added.body.child.guardians as Array<{
      id: string;
      isPrimary: boolean;
      name: string;
    }>;
    expect(guardians).toHaveLength(2);
    const second = guardians.find((guardian) => guardian.name === 'Second Guardian');
    expect(second?.isPrimary).toBe(true);
    expect(guardians.find((guardian) => guardian.id === firstGuardian)?.isPrimary).toBe(false);

    const removed = await request(app)
      .delete(`/api/children/${child.id}/guardians/${second!.id}`)
      .set('Cookie', admin);
    expect(removed.status).toBe(200);
    const remaining = removed.body.child.guardians as Array<{ id: string; isPrimary: boolean }>;
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.id).toBe(firstGuardian);
    expect(remaining[0]?.isPrimary).toBe(true);

    const removeLast = await request(app)
      .delete(`/api/children/${child.id}/guardians/${firstGuardian}`)
      .set('Cookie', admin);
    expect(removeLast.status).toBe(409);
  });
});
