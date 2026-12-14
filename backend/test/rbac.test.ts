import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  cookieHeader,
  createAppForTest,
  createTestUser,
  login,
  resetDatabase,
  seedCore,
  TEST_PASSWORD,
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

describe('role-based access control', () => {
  it('denies user administration to attendance officers', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'attendance_officer',
      branchIds: [core.branchA],
      email: 'attendance@test.local',
    });

    const cookies = await signIn('attendance@test.local');
    const res = await request(app).get('/api/users').set('Cookie', cookies);
    expect(res.status).toBe(403);
  });

  it('allows auditors to read but not write', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'auditor',
      email: 'auditor@test.local',
    });

    const cookies = await signIn('auditor@test.local');

    const read = await request(app).get('/api/users').set('Cookie', cookies);
    expect(read.status).toBe(200);
    expect(read.body.items.length).toBeGreaterThanOrEqual(1);

    const write = await request(app)
      .post('/api/users')
      .set('Cookie', cookies)
      .send({
        name: 'New Person',
        email: 'new@test.local',
        password: TEST_PASSWORD,
        roleKey: 'data_entry_officer',
        branchIds: [core.branchA],
      });
    expect(write.status).toBe(403);
  });

  it('limits branch admins to their assigned branches', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'branchadmin@test.local',
    });

    const cookies = await signIn('branchadmin@test.local');

    const branches = await request(app).get('/api/branches').set('Cookie', cookies);
    expect(branches.status).toBe(200);
    expect(branches.body.branches).toHaveLength(1);
    expect(branches.body.branches[0].id).toBe(core.branchA);
  });

  it('prevents privilege escalation when creating users', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'branchadmin@test.local',
    });

    const cookies = await signIn('branchadmin@test.local');

    const escalate = await request(app)
      .post('/api/users')
      .set('Cookie', cookies)
      .send({
        name: 'Escalated User',
        email: 'escalated@test.local',
        password: TEST_PASSWORD,
        roleKey: 'super_admin',
        branchIds: [core.branchA],
      });
    expect(escalate.status).toBe(403);

    const crossBranch = await request(app)
      .post('/api/users')
      .set('Cookie', cookies)
      .send({
        name: 'Cross Branch',
        email: 'cross@test.local',
        password: TEST_PASSWORD,
        roleKey: 'data_entry_officer',
        branchIds: [core.branchB],
      });
    expect(crossBranch.status).toBe(403);

    const allowed = await request(app)
      .post('/api/users')
      .set('Cookie', cookies)
      .send({
        name: 'Data Entry',
        email: 'entry@test.local',
        password: TEST_PASSWORD,
        roleKey: 'data_entry_officer',
        branchIds: [core.branchA],
      });
    expect(allowed.status).toBe(201);
    expect(allowed.body.user.role.key).toBe('data_entry_officer');
    expect(allowed.body.user.mustChangePassword).toBe(true);
  });

  it('blocks mentors from organization-level user data', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'mentor',
      email: 'mentor@test.local',
    });

    const cookies = await signIn('mentor@test.local');
    const res = await request(app).get('/api/users').set('Cookie', cookies);
    expect(res.status).toBe(403);
  });

  it('prevents branch admins from managing users outside their branches', async () => {
    const outOfScope = await createTestUser({
      orgId: core.orgId,
      roleKey: 'data_entry_officer',
      branchIds: [core.branchB],
      email: 'otherbranch@test.local',
    });

    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'branchadmin@test.local',
    });

    const cookies = await signIn('branchadmin@test.local');
    const res = await request(app)
      .patch(`/api/users/${String(outOfScope._id)}`)
      .set('Cookie', cookies)
      .send({ isActive: false });

    expect(res.status).toBe(404);
  });

  it('prevents users from deactivating their own account', async () => {
    const self = await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'self@test.local',
    });

    const cookies = await signIn('self@test.local');
    const res = await request(app)
      .patch(`/api/users/${String(self._id)}`)
      .set('Cookie', cookies)
      .send({ isActive: false });

    expect(res.status).toBe(400);
  });

  it('revokes sessions when an administrator deactivates a user', async () => {
    const target = await createTestUser({
      orgId: core.orgId,
      roleKey: 'data_entry_officer',
      branchIds: [core.branchA],
      email: 'target@test.local',
    });
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'branchadmin@test.local',
    });

    const targetCookies = await signIn('target@test.local');
    const adminCookies = await signIn('branchadmin@test.local');

    const deactivate = await request(app)
      .patch(`/api/users/${String(target._id)}`)
      .set('Cookie', adminCookies)
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);

    const me = await request(app).get('/api/auth/me').set('Cookie', targetCookies);
    expect(me.status).toBe(401);
  });
});
