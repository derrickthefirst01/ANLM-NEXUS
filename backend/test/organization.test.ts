import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createChildRow, findBranchById, findOrganizationById } from './fixtures';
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

describe('organization and branch administration', () => {
  it('allows organization settings updates only with org:manage', async () => {
    const branchAdmin = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);
    const director = await createUserAndSignIn('director', 'director@test.local');

    const denied = await request(app)
      .patch('/api/organization')
      .set('Cookie', branchAdmin)
      .send({ name: 'Blocked', shortName: 'BLK', country: 'Rwanda', timezone: 'Africa/Kigali' });
    expect(denied.status).toBe(403);

    const invalidZone = await request(app)
      .patch('/api/organization')
      .set('Cookie', director)
      .send({
        name: 'ANLM Test Organization',
        shortName: 'TST',
        country: 'Rwanda',
        timezone: 'Not/AZone',
      });
    expect(invalidZone.status).toBe(422);

    const updated = await request(app)
      .patch('/api/organization')
      .set('Cookie', director)
      .send({
        name: 'ANLM Updated Organization',
        shortName: 'TST',
        email: 'office@example.org',
        phone: '+250 788 000 000',
        website: 'https://example.org',
        address: 'Kigali, Rwanda',
        country: 'Rwanda',
        timezone: 'Africa/Kigali',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.organization.name).toBe('ANLM Updated Organization');
    expect(updated.body.organization.email).toBe('office@example.org');

    const org = await findOrganizationById(core.orgId);
    expect(org?.name).toBe('ANLM Updated Organization');
  });

  it('creates and updates branches with unique codes', async () => {
    const branchAdmin = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);
    const director = await createUserAndSignIn('director', 'director@test.local');

    const denied = await request(app)
      .post('/api/branches')
      .set('Cookie', branchAdmin)
      .send({ name: 'Blocked Branch', code: 'BLK' });
    expect(denied.status).toBe(403);

    const duplicate = await request(app)
      .post('/api/branches')
      .set('Cookie', director)
      .send({ name: 'Duplicate', code: 'bra' });
    expect(duplicate.status).toBe(409);

    const created = await request(app)
      .post('/api/branches')
      .set('Cookie', director)
      .send({
        name: 'Branch Gamma',
        code: 'brg',
        address: 'Sector Road',
        phone: '+250 788 111 222',
        email: 'gamma@example.org',
      });
    expect(created.status).toBe(201);
    expect(created.body.branch.code).toBe('BRG');
    expect(created.body.branch.isActive).toBe(true);

    const updated = await request(app)
      .patch(`/api/branches/${created.body.branch.id}`)
      .set('Cookie', director)
      .send({ name: 'Branch Gamma Renamed', isActive: false });
    expect(updated.status).toBe(200);
    expect(updated.body.branch.name).toBe('Branch Gamma Renamed');
    expect(updated.body.branch.isActive).toBe(false);
  });

  it('blocks deactivating a branch that still holds child records', async () => {
    const director = await createUserAndSignIn('director', 'director@test.local');
    await createChildRow({
      organizationId: core.orgId,
      branchId: core.branchA,
      officialId: 'BUG-T-9000',
      firstName: 'Branch',
      lastName: 'Scope',
      sex: 'male',
      dateOfBirth: new Date('2014-01-01T00:00:00.000Z'),
      status: 'active',
      registrationDate: new Date(),
    });

    const blocked = await request(app)
      .patch(`/api/branches/${core.branchA}`)
      .set('Cookie', director)
      .send({ isActive: false });
    expect(blocked.status).toBe(409);

    const branch = await findBranchById(core.branchA);
    expect(branch?.isActive).toBe(true);
  });

  it('limits branch lists and branch edits for branch-scoped users', async () => {
    const branchAdmin = await createUserAndSignIn('branch_admin', 'branchadmin@test.local', [
      core.branchA,
    ]);

    const list = await request(app).get('/api/branches').set('Cookie', branchAdmin);
    expect(list.status).toBe(200);
    expect(list.body.branches).toHaveLength(1);

    const crossBranch = await request(app)
      .patch(`/api/branches/${core.branchB}`)
      .set('Cookie', branchAdmin)
      .send({ name: 'Not allowed' });
    expect(crossBranch.status).toBe(403);
  });
});
