import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createAppForTest } from './helpers';

let app: Express;

beforeAll(async () => {
  app = await createAppForTest();
});

describe('public Android downloads', () => {
  it('reports the installer status without authentication', async () => {
    const res = await request(app).get('/api/public/downloads/android/info');

    expect(res.status).toBe(200);
    expect(res.body.download).toMatchObject({
      fileName: 'anlm-nexus.apk',
      version: '1.0',
    });
    expect(typeof res.body.download.available).toBe('boolean');
    expect(typeof res.body.download.sizeBytes).toBe('number');
    expect(res.body.download.serverUrl).toMatch(/^http:\/\/127\.0\.0\.1/);
  });
});
