import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { updateUserById } from './fixtures';
import {
  cookieHeader,
  createAppForTest,
  createTestUser,
  login,
  refreshCookieHeader,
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

describe('authentication', () => {
  it('signs in with valid credentials and sets httpOnly cookies', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'admin@test.local',
      name: 'Branch Admin',
    });

    const res = await login(app, 'admin@test.local');

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('admin@test.local');
    expect(res.body.user.role.key).toBe('branch_admin');

    const cookies = res.headers['set-cookie'] as unknown as string[];
    const joined = cookies.join(';');
    expect(joined).toContain('anlm_at=');
    expect(joined).toContain('anlm_rt=');
    expect(joined).toContain('HttpOnly');
  });

  it('rejects a wrong password with a generic message', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      branchIds: [core.branchA],
      email: 'admin@test.local',
    });

    const res = await login(app, 'admin@test.local', 'WrongPassword#1');

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('rejects unknown accounts with the same generic message', async () => {
    const res = await login(app, 'nobody@test.local');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('rejects sign-in for deactivated accounts', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      email: 'inactive@test.local',
      isActive: false,
    });

    const res = await login(app, 'inactive@test.local');
    expect(res.status).toBe(401);
  });

  it('requires authentication for the current-user endpoint', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns the authenticated user and organization', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'auditor',
      email: 'auditor@test.local',
    });

    const loggedIn = await login(app, 'auditor@test.local');
    const me = await request(app).get('/api/auth/me').set('Cookie', cookieHeader(loggedIn));

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('auditor@test.local');
    expect(me.body.user.organization.shortName).toBe('TST');
    expect(me.body.user.role.scope).toBe('organization');
  });

  it('rotates refresh tokens and rejects reuse of a revoked token', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      email: 'rotate@test.local',
    });

    const loggedIn = await login(app, 'rotate@test.local');
    const refreshCookie = refreshCookieHeader(loggedIn);
    expect(refreshCookie).not.toBe('');

    const refreshed = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshed.status).toBe(200);

    const reused = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(reused.status).toBe(401);
  });

  it('revokes the session on logout', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      email: 'logout@test.local',
    });

    const loggedIn = await login(app, 'logout@test.local');
    const cookies = cookieHeader(loggedIn);

    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookies);
    expect(logout.status).toBe(200);

    const refresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', refreshCookieHeader(loggedIn));
    expect(refresh.status).toBe(401);
  });

  it('changes the password and invalidates old credentials', async () => {
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      email: 'change@test.local',
    });

    const loggedIn = await login(app, 'change@test.local');
    const cookies = cookieHeader(loggedIn);

    const wrongCurrent = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookies)
      .send({ currentPassword: 'Nope#123456', newPassword: 'BrandNewPass#2026' });
    expect(wrongCurrent.status).toBe(400);

    const changed = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookies)
      .send({ currentPassword: 'TestPassword#2026', newPassword: 'BrandNewPass#2026' });
    expect(changed.status).toBe(200);

    const oldLogin = await login(app, 'change@test.local', 'TestPassword#2026');
    expect(oldLogin.status).toBe(401);

    const newLogin = await login(app, 'change@test.local', 'BrandNewPass#2026');
    expect(newLogin.status).toBe(200);
  });

  it('rejects mutations from a disallowed origin', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'admin@test.local', password: 'TestPassword#2026' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('INVALID_ORIGIN');
  });

  it('rejects tokens for users deactivated after sign-in', async () => {
    const user = await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      email: 'revoked@test.local',
    });

    const loggedIn = await login(app, 'revoked@test.local');
    const cookies = cookieHeader(loggedIn);

    await updateUserById(user._id, { isActive: false });

    const me = await request(app).get('/api/auth/me').set('Cookie', cookies);
    expect(me.status).toBe(401);
  });
});
