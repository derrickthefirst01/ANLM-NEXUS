import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEVELOPER_PROFILE_DEFAULTS } from '@anlm/shared';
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

const companyPayload = {
  name: 'Derrick Kwizera',
  role: DEVELOPER_PROFILE_DEFAULTS.role,
  company: 'DERRICK DIGITAL SOLUTIONS',
  tagline: 'Turning ideas into digital reality.',
  bio: 'A technology and creative solutions team.',
  email: 'derrickkwizera771@gmail.com',
  phone: '0723142765',
  whatsapp: '250723142765',
  location: 'Rwanda',
  website: '',
  team: [
    {
      name: 'Derrick',
      role: 'Full-Stack Developer',
      summary: 'Builds complete systems.',
      focus: ['Frontend'],
    },
  ],
  portfolio: [{ title: 'Global Scorex', description: 'Sports platform' }],
  serviceGroups: [{ title: 'Software & Technology', items: ['Web development'] }],
  process: ['Contact our team', 'Deliver the solution'],
  whyUs: ['Modern designs'],
  whatsappNumbers: ['0739121880'],
  additionalPhones: ['+250 787 428 660'],
  additionalEmails: ['dodocendatimana@gmail.com'],
};

describe('company developer profile', () => {
  it('lets the super administrator publish it and keeps it private to them', async () => {
    await createTestUser({ orgId: core.orgId, roleKey: 'super_admin', email: 'owner@test.local' });
    await createTestUser({
      orgId: core.orgId,
      roleKey: 'branch_admin',
      email: 'branch@test.local',
      branchIds: [core.branchA],
    });

    const branchCookie = await signIn('branch@test.local');
    const denied = await request(app)
      .put('/api/developer/profile')
      .set('Cookie', branchCookie)
      .send(companyPayload);
    expect(denied.status).toBe(403);

    const ownerCookie = await signIn('owner@test.local');
    const saved = await request(app)
      .put('/api/developer/profile')
      .set('Cookie', ownerCookie)
      .send(companyPayload);
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.body.profile.team[0]).toMatchObject({ name: 'Derrick', focus: ['Frontend'] });
    expect(saved.body.profile.whatsappNumbers).toEqual(['250739121880']);

    const publicRes = await request(app).get('/api/public/developer');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.profile).toMatchObject({
      company: 'DERRICK DIGITAL SOLUTIONS',
      portfolio: companyPayload.portfolio,
      serviceGroups: companyPayload.serviceGroups,
      additionalEmails: ['dodocendatimana@gmail.com'],
    });
  });
});
