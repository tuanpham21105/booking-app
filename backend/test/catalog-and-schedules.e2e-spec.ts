import request from 'supertest';
import { createE2eTestContext, E2eTestContext } from './e2e-helper';

describe('Catalog & Schedules Lifecycle (e2e)', () => {
  let context: E2eTestContext;
  let adminAccessToken: string;
  let staffAccessToken: string;
  let providerId: number;
  let serviceId: number;
  let scheduleId: number;

  beforeAll(async () => {
    context = await createE2eTestContext();

    // 1. Login Admin
    const adminRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@bookingapp.com',
        password: 'AdminPassword123@',
      });
    adminAccessToken = adminRes.body.accessToken;

    // 2. Admin creates Staff
    await request(context.app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        fullName: 'Staff Operator',
        email: 'staff.operator@bookingapp.com',
        password: 'Password123@',
        role: 'STAFF',
      });

    // 3. Login Staff
    const staffRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'staff.operator@bookingapp.com',
        password: 'Password123@',
      });
    staffAccessToken = staffRes.body.accessToken;
  });

  afterAll(async () => {
    await context.cleanup();
  });

  describe('Providers Management (UC-05)', () => {
    it('POST /api/v1/providers should allow Staff to create a Provider', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/providers')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          name: 'Green Spa International',
          description: 'Trung tâm phục hồi sức khỏe cao cấp',
        })
        .expect(201);

      expect(res.body).toMatchObject({
        name: 'Green Spa International',
      });
      expect(typeof res.body.id).toBe('number');
      providerId = res.body.id;
    });

    it('GET /api/v1/providers should list providers for Staff', async () => {
      const res = await request(context.app.getHttpServer())
        .get('/api/v1/providers')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.some((p: { id: number }) => p.id === providerId)).toBe(true);
    });

    it('PATCH /api/v1/providers/:id should update provider description', async () => {
      const res = await request(context.app.getHttpServer())
        .patch(`/api/v1/providers/${providerId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          description: 'Mô tả cập nhật mới',
        })
        .expect(200);

      expect(res.body.description).toBe('Mô tả cập nhật mới');
    });
  });

  describe('Services Catalog (UC-04, UC-06)', () => {
    it('POST /api/v1/services should allow Staff to create a service', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          providerId,
          name: 'Liệu trình bấm huyệt thảo dược',
          description: '60 phút thư giãn toàn thân',
          price: 300000,
        })
        .expect(201);

      expect(res.body).toMatchObject({
        name: 'Liệu trình bấm huyệt thảo dược',
        price: 300000,
        providerId,
      });
      serviceId = res.body.id;
    });

    it('GET /api/v1/services should allow public access to service catalog', async () => {
      const res = await request(context.app.getHttpServer())
        .get('/api/v1/services')
        .expect(200);

      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.some((s: { id: number }) => s.id === serviceId)).toBe(true);
    });

    it('GET /api/v1/services/:id should return single service details', async () => {
      const res = await request(context.app.getHttpServer())
        .get(`/api/v1/services/${serviceId}`)
        .expect(200);

      expect(res.body.id).toBe(serviceId);
      expect(res.body.price).toBe(300000);
    });
  });

  describe('Schedules Management & Anti-Overlap Validation (BR-02, BR-05, UC-07)', () => {
    it('POST /api/v1/schedules should allow Staff to create a schedule slot', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId,
          date: '2026-12-15',
          startTime: '09:00:00',
          duration: 2,
          totalSlots: 8,
        })
        .expect(201);

      expect(res.body).toMatchObject({
        serviceId,
        date: '2026-12-15',
        startTime: '09:00:00',
        duration: 2,
        totalSlots: 8,
      });
      scheduleId = res.body.id;
    });

    it('POST /api/v1/schedules should reject overlapping schedule with 409 Conflict (BR-05)', async () => {
      // Overlaps with 09:00 - 11:00 on 2026-12-15
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId,
          date: '2026-12-15',
          startTime: '10:00:00',
          duration: 2,
          totalSlots: 5,
        })
        .expect(409);

      expect(res.body.message).toContain('chồng lấn');
    });

    it('POST /api/v1/schedules should allow non-overlapping schedule on same date', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId,
          date: '2026-12-15',
          startTime: '14:00:00',
          duration: 2,
          totalSlots: 10,
        })
        .expect(201);

      expect(res.body.startTime).toBe('14:00:00');
    });

    it('GET /api/v1/schedules should return schedules with available slots', async () => {
      const res = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules?serviceId=${serviceId}&date=2026-12-15`)
        .expect(200);

      expect(Array.isArray(res.body.data)).toBe(true);
      const schedule = res.body.data.find((s: { id: number }) => s.id === scheduleId);
      expect(schedule).toBeDefined();
      expect(schedule.totalSlots).toBe(8);
      expect(schedule.availableSlots).toBe(8);
    });
  });
});
