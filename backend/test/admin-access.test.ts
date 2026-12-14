import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ROLE_DEFINITIONS } from '@anlm/shared';
import { updateUserById } from './fixtures';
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

async function signIn(email: string, password: string = TEST_PASSWORD): Promise<string> {
  const res = await login(app, email, password);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return cookieHeader(res);
}

async function makeBranchAdmin(email = 'branchadmin@test.local') {
  const user = await createTestUser({
    orgId: core.orgId,
    roleKey: 'branch_admin',
    branchIds: [core.branchA],
    email,
  });
  return { user, cookie: await signIn(email) };
}

function userPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Mentor Test',
    email: 'mentor.access@test.local',
    password: TEST_PASSWORD,
    roleKey: 'mentor',
    branchIds: [core.branchA],
    ...overrides,
  };
}

function workerPayload(overrides: Record<string, unknown> = {}) {
  return {
    employeeCode: 'TST-W-900',
    firstName: 'Emmanuel',
    lastName: 'Accessmentor',
    branchId: core.branchA,
    phone: '+250788999000',
    email: 'worker.access@test.local',
    jobTitle: 'Mentor',
    employmentType: 'full_time',
    startDate: '2025-02-03',
    ...overrides,
  };
}

describe('super administrator and branch administrator access', () => {
  it('lets a branch administrator add a mentor with custom access in their branch', async () => {
    const { cookie } = await makeBranchAdmin();
    const permissions = [
      'dashboard:read',
      'children:read',
      'academics:read',
      'attendance:record',
    ];

    const created = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(userPayload({ permissions }));

    expect(created.status).toBe(201);
    expect(created.body.user.role.key).toBe('mentor');
    expect(created.body.user.permissionOverrides).toEqual(permissions);
    expect(created.body.user.mustChangePassword).toBe(true);

    const mentorCookie = await signIn('mentor.access@test.local');
    const me = await request(app).get('/api/auth/me').set('Cookie', mentorCookie);
    expect(me.status).toBe(200);
    expect(me.body.user.role.scope).toBe('assigned');
    expect(me.body.user.role.permissions).toEqual(permissions);
    expect(me.body.user.customAccess).toBe(true);

    const children = await request(app).get('/api/children').set('Cookie', mentorCookie);
    expect(children.status).toBe(200);

    const events = await request(app).get('/api/events').set('Cookie', mentorCookie);
    expect(events.status).toBe(403);
  });

  it('lets a branch administrator create another branch administrator in their branch', async () => {
    const { cookie } = await makeBranchAdmin();

    const created = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(
        userPayload({
          roleKey: 'branch_admin',
          email: 'second.branchadmin@test.local',
        }),
      );

    expect(created.status).toBe(201);
    expect(created.body.user.role.key).toBe('branch_admin');
    expect(created.body.user.permissionOverrides).toBeNull();

    const secondCookie = await signIn('second.branchadmin@test.local');
    const users = await request(app).get('/api/users').set('Cookie', secondCookie);
    expect(users.status).toBe(200);
    expect(users.body.items.some((row: { email: string }) => row.email === 'second.branchadmin@test.local')).toBe(true);
  });

  it('blocks a branch administrator from assigning organization roles, other branches, or extra permissions', async () => {
    const { cookie } = await makeBranchAdmin();

    const superAdmin = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(userPayload({ roleKey: 'super_admin', email: 'escalate.super@test.local' }));
    expect(superAdmin.status).toBe(403);

    const director = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(userPayload({ roleKey: 'director', email: 'escalate.director@test.local' }));
    expect(director.status).toBe(403);

    const crossBranch = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(
        userPayload({
          email: 'cross.branch@test.local',
          branchIds: [core.branchB],
        }),
      );
    expect(crossBranch.status).toBe(403);

    const adminPermissionForMentor = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(
        userPayload({
          email: 'mentor.adminperm@test.local',
          permissions: ['dashboard:read', 'users:manage'],
        }),
      );
    expect(adminPermissionForMentor.status).toBe(400);

    const permissionTheyDoNotHold = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(
        userPayload({
          email: 'branchadmin.extra@test.local',
          roleKey: 'branch_admin',
          permissions: ['dashboard:read', 'settings:manage'],
        }),
      );
    expect(permissionTheyDoNotHold.status).toBe(403);
  });

  it('hides and protects the super administrator from branch administrators', async () => {
    const superUser = await createTestUser({
      orgId: core.orgId,
      roleKey: 'super_admin',
      branchIds: [core.branchA],
      email: 'super.branch@test.local',
    });
    const { cookie } = await makeBranchAdmin();
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'data_entry_officer',
      branchIds: [core.branchB],
      email: 'other.branch@test.local',
    });

    const list = await request(app).get('/api/users?page=1&pageSize=50').set('Cookie', cookie);
    expect(list.status).toBe(200);
    const emails = list.body.items.map((row: { email: string }) => row.email);
    expect(emails).not.toContain('super.branch@test.local');
    expect(emails).not.toContain('other.branch@test.local');

    const filtered = await request(app)
      .get('/api/users?roleKey=super_admin')
      .set('Cookie', cookie);
    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(0);

    const deactivate = await request(app)
      .patch(`/api/users/${String(superUser._id)}`)
      .set('Cookie', cookie)
      .send({ isActive: false });
    expect(deactivate.status).toBe(404);

    const reset = await request(app)
      .post(`/api/users/${String(superUser._id)}/reset-password`)
      .set('Cookie', cookie)
      .send({ newPassword: 'NewPassword#2026', mustChangePassword: true });
    expect(reset.status).toBe(404);
  });

  it('lets a super administrator assign organization roles and reset custom access', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'super_admin',
      email: 'super@test.local',
    });
    const superCookie = await signIn('super@test.local');

    const branchAdmin = await request(app)
      .post('/api/users')
      .set('Cookie', superCookie)
      .send(
        userPayload({
          roleKey: 'branch_admin',
          email: 'created.branchadmin@test.local',
          branchIds: [core.branchB],
        }),
      );
    expect(branchAdmin.status).toBe(201);

    const auditor = await request(app)
      .post('/api/users')
      .set('Cookie', superCookie)
      .send(
        userPayload({
          roleKey: 'auditor',
          email: 'created.auditor@test.local',
          branchIds: [],
        }),
      );
    expect(auditor.status).toBe(201);
    expect(auditor.body.user.role.scope).toBe('organization');

    const customPermissions = ['dashboard:read', 'children:read', 'academics:read'];
    const mentor = await request(app)
      .post('/api/users')
      .set('Cookie', superCookie)
      .send(userPayload({ permissions: customPermissions }));
    expect(mentor.status).toBe(201);
    expect(mentor.body.user.permissionOverrides).toEqual(customPermissions);

    const resetAccess = await request(app)
      .patch(`/api/users/${mentor.body.user.id}`)
      .set('Cookie', superCookie)
      .send({ permissions: null });
    expect(resetAccess.status).toBe(200);
    expect(resetAccess.body.user.permissionOverrides).toBeNull();

    const mentorCookie = await signIn('mentor.access@test.local');
    const me = await request(app).get('/api/auth/me').set('Cookie', mentorCookie);
    expect(me.status).toBe(200);
    expect(me.body.user.customAccess).toBe(false);
    expect(me.body.user.role.permissions).toContain('events:read');
    expect(me.body.user.role.permissions).toContain('development:write');
  });

  it('applies access changes to the next API request without a new sign-in', async () => {
    const { cookie } = await makeBranchAdmin();
    const created = await request(app)
      .post('/api/users')
      .set('Cookie', cookie)
      .send(
        userPayload({
          permissions: ['dashboard:read', 'children:read'],
        }),
      );
    expect(created.status).toBe(201);

    const mentorCookie = await signIn('mentor.access@test.local');
    const childrenBefore = await request(app)
      .get('/api/children')
      .set('Cookie', mentorCookie);
    expect(childrenBefore.status).toBe(200);
    const academicsBefore = await request(app)
      .get('/api/academics')
      .set('Cookie', mentorCookie);
    expect(academicsBefore.status).toBe(403);

    const update = await request(app)
      .patch(`/api/users/${created.body.user.id}`)
      .set('Cookie', cookie)
      .send({ permissions: ['dashboard:read', 'academics:read'] });
    expect(update.status).toBe(200);

    const childrenAfter = await request(app)
      .get('/api/children')
      .set('Cookie', mentorCookie);
    expect(childrenAfter.status).toBe(403);
    const academicsAfter = await request(app)
      .get('/api/academics')
      .set('Cookie', mentorCookie);
    expect(academicsAfter.status).toBe(200);
  });

  it('accepts custom access when creating a worker login account', async () => {
    const { cookie } = await makeBranchAdmin();

    const worker = await request(app)
      .post('/api/workers')
      .set('Cookie', cookie)
      .send(workerPayload());
    expect(worker.status).toBe(201);

    const permissions = ['dashboard:read', 'academics:read'];
    const account = await request(app)
      .post(`/api/workers/${worker.body.worker.id}/account`)
      .set('Cookie', cookie)
      .send({
        email: 'worker.access@test.local',
        password: TEST_PASSWORD,
        roleKey: 'mentor',
        permissions,
      });
    expect(account.status).toBe(201);
    expect(account.body.worker.account.customAccess).toBe(true);

    const workerCookie = await signIn('worker.access@test.local');
    const me = await request(app).get('/api/auth/me').set('Cookie', workerCookie);
    expect(me.status).toBe(200);
    expect(me.body.user.role.permissions).toEqual(permissions);
    expect(me.body.user.customAccess).toBe(true);

    const academics = await request(app).get('/api/academics').set('Cookie', workerCookie);
    expect(academics.status).toBe(200);
    const children = await request(app).get('/api/children').set('Cookie', workerCookie);
    expect(children.status).toBe(403);
  });

  it('keeps mentor-scoped users out of user administration even if permissions are tampered', async () => {
    const mentor = await createTestUser({
      orgId: core.orgId,
      roleKey: 'mentor',
      branchIds: [core.branchA],
      email: 'mentor.tampered@test.local',
    });
    const mentorRole = ROLE_DEFINITIONS.find((role) => role.key === 'mentor');
    expect(mentorRole).toBeTruthy();

    await updateUserById(mentor._id, {
      permissionOverrides: [
        'dashboard:read',
        'children:read',
        'users:read',
        'users:manage',
      ],
    });

    const mentorCookie = await signIn('mentor.tampered@test.local');
    const read = await request(app).get('/api/users').set('Cookie', mentorCookie);
    expect(read.status).toBe(403);

    const create = await request(app)
      .post('/api/users')
      .set('Cookie', mentorCookie)
      .send(userPayload({ email: 'sneaky.mentor@test.local' }));
    expect(create.status).toBe(403);
  });
});
