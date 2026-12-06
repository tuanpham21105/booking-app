import request from 'supertest';
import { createE2eTestContext, E2eTestContext } from './e2e-helper';

describe('Auth & Users Lifecycle (e2e)', () => {
  let context: E2eTestContext;
  let customerAccessToken: string;
  let adminAccessToken: string;

  beforeAll(async () => {
    context = await createE2eTestContext();
  });

  afterAll(async () => {
    await context.cleanup();
  });

  describe('Customer Registration & Authentication (UC-01, UC-02)', () => {
    it('POST /api/v1/auth/register should register a new customer', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Customer John',
          email: 'customer.john@example.com',
          password: 'Password123@',
        })
        .expect(201);

      expect(res.body).toMatchObject({
        user: {
          fullName: 'Customer John',
          email: 'customer.john@example.com',
          role: 'CUSTOMER',
        },
      });
      expect(typeof res.body.accessToken).toBe('string');
      expect(typeof res.body.refreshToken).toBe('string');

      customerAccessToken = res.body.accessToken;
    });

    it('POST /api/v1/auth/login should authenticate registered customer', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: 'customer.john@example.com',
          password: 'Password123@',
        })
        .expect(200);

      expect(res.body).toMatchObject({
        user: {
          email: 'customer.john@example.com',
          role: 'CUSTOMER',
        },
      });
      expect(typeof res.body.accessToken).toBe('string');
      expect(typeof res.body.refreshToken).toBe('string');
    });

    it('GET /api/v1/auth/me should return current user profile with valid JWT', async () => {
      const res = await request(context.app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200);

      expect(res.body).toMatchObject({
        email: 'customer.john@example.com',
        role: 'CUSTOMER',
      });
    });

    it('GET /api/v1/auth/me should return 401 when token is missing', async () => {
      await request(context.app.getHttpServer())
        .get('/api/v1/auth/me')
        .expect(401);
    });
  });

  describe('RBAC Authorization Guards', () => {
    it('GET /api/v1/users should return 403 Forbidden for CUSTOMER role', async () => {
      await request(context.app.getHttpServer())
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(403);
    });
  });

  describe('Admin Operations & Invariants (BR-01, UC-03)', () => {
    it('POST /api/v1/auth/login should authenticate seeded Admin', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: 'admin@bookingapp.com',
          password: 'AdminPassword123@',
        })
        .expect(200);

      expect(res.body.user.role).toBe('ADMIN');
      adminAccessToken = res.body.accessToken;
    });

    it('POST /api/v1/users should allow Admin to create a STAFF user', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'Staff Alice',
          email: 'staff.alice@bookingapp.com',
          password: 'Password123@',
          role: 'STAFF',
        })
        .expect(201);

      expect(res.body).toMatchObject({
        email: 'staff.alice@bookingapp.com',
        role: 'STAFF',
      });
    });

    it('POST /api/v1/users should block Admin from creating another ADMIN (BR-01)', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'Second Admin',
          email: 'second.admin@bookingapp.com',
          password: 'Password123@',
          role: 'ADMIN',
        })
        .expect(400);

      expect(res.body.message).toContain('Admin');
    });

    it('GET /api/v1/users should return paginated users for Admin', async () => {
      const res = await request(context.app.getHttpServer())
        .get('/api/v1/users?page=1&limit=10')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.meta.total).toBeGreaterThanOrEqual(2);
    });
  });
});
