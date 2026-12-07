import request from 'supertest';
import { createE2eTestContext, E2eTestContext } from './e2e-helper';

describe('Catalog & Schedules Lifecycle (e2e)', () => {
  let context: E2eTestContext;
  let adminAccessToken: string;
  let staffAccessToken: string;
  let customerAccessToken: string;
  let customerUserId: number;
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

    // 4. Register & Login Customer
    const custRegisterRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Customer Test',
        email: 'customer.test@bookingapp.com',
        password: 'Password123@',
      });
    customerAccessToken = custRegisterRes.body.accessToken;
    customerUserId = custRegisterRes.body.user.id;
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

    it('GET /api/v1/schedules should return schedules with available slots and empty bookings for Guest', async () => {
      const res = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules?serviceId=${serviceId}&date=2026-12-15`)
        .expect(200);

      expect(Array.isArray(res.body.data)).toBe(true);
      const schedule = res.body.data.find((s: { id: number }) => s.id === scheduleId);
      expect(schedule).toBeDefined();
      expect(schedule.totalSlots).toBe(8);
      expect(schedule.availableSlots).toBe(8);
      expect(schedule.bookings).toEqual([]);
    });

    it('POST /api/v1/schedules should allow creating multi-day schedule (duration > 24h) and enforce cross-day anti-overlap (BR-05)', async () => {
      // 1. Create a 48-hour schedule from 2026-12-20 08:00:00 to 2026-12-22 08:00:00
      const multiDayRes = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId,
          date: '2026-12-20',
          startTime: '08:00:00',
          duration: 48,
          totalSlots: 10,
        })
        .expect(201);

      expect(multiDayRes.body.duration).toBe(48);
      const multiDayId = multiDayRes.body.id;

      // 2. Reject schedule that falls in the middle of this multi-day schedule (2026-12-21 10:00)
      const overlapRes = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId,
          date: '2026-12-21',
          startTime: '10:00:00',
          duration: 2,
          totalSlots: 5,
        })
        .expect(409);

      expect(overlapRes.body.message).toContain('chồng lấn');

      // 3. Allow schedule starting right after the multi-day schedule ends (2026-12-22 08:00:00)
      const afterRes = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId,
          date: '2026-12-22',
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 5,
        })
        .expect(201);

      expect(afterRes.body.startTime).toBe('08:00:00');

      // 4. Test 2D Gantt query (fromDate - toDate): querying date 2026-12-21 should return the multi-day schedule
      const ganttRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules?serviceId=${serviceId}&fromDate=2026-12-21&toDate=2026-12-21`)
        .expect(200);

      expect(ganttRes.body.data.some((s: { id: number }) => s.id === multiDayId)).toBe(true);
    });

    it('GET /api/v1/schedules and GET /api/v1/schedules/:id should return bookings filtered by RBAC (BR-06)', async () => {
      // 1. Customer creates a booking on scheduleId
      const bookingRes = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId,
          quantity: 2,
          sideNote: 'Ghi chú đặt lịch',
        })
        .expect(201);

      const bookingId = bookingRes.body.id;

      // 2. Query as Guest (no token) -> bookings is empty array []
      const guestRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .expect(200);

      expect(guestRes.body.bookedSlots).toBe(2);
      expect(guestRes.body.availableSlots).toBe(6);
      expect(guestRes.body.bookings).toEqual([]);

      // 3. Query as Staff -> bookings contains all bookings
      const staffRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      expect(staffRes.body.bookings).toHaveLength(1);
      expect(staffRes.body.bookings[0].id).toBe(bookingId);
      expect(staffRes.body.bookings[0].customerId).toBe(customerUserId);
      expect(staffRes.body.bookings[0].quantity).toBe(2);

      // 4. Query as Customer who made the booking -> sees own booking
      const custRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200);

      expect(custRes.body.bookings).toHaveLength(1);
      expect(custRes.body.bookings[0].id).toBe(bookingId);
    });

    it('GET /api/v1/schedules/timeline should return non-paginated Gantt schedules and enforce validation + BR-06', async () => {
      // 1. Query with comma-separated serviceIds & 10-day inclusive window as Guest
      const guestTimeline = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/timeline?serviceIds=${serviceId},999&fromDate=2026-12-15&toDate=2026-12-24`)
        .expect(200);

      expect(Array.isArray(guestTimeline.body.data)).toBe(true);
      expect(guestTimeline.body.meta).toBeUndefined();
      const target = guestTimeline.body.data.find((s: { id: number }) => s.id === scheduleId);
      expect(target).toBeDefined();
      expect(target.bookings).toEqual([]);

      // 2. Query with repeated serviceIds & Staff token -> empty bookings (only bookedSlots), Customer -> 1 own booking
      const staffTimeline = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/timeline?serviceIds=${serviceId}&serviceIds=999&fromDate=2026-12-15&toDate=2026-12-24`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      const staffTarget = staffTimeline.body.data.find((s: { id: number }) => s.id === scheduleId);
      expect(staffTarget.bookedSlots).toBe(2);
      expect(staffTarget.bookings).toEqual([]);

      const customerTimeline = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/timeline?serviceIds=${serviceId}&fromDate=2026-12-15&toDate=2026-12-24`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200);

      const customerTarget = customerTimeline.body.data.find((s: { id: number }) => s.id === scheduleId);
      expect(customerTarget.bookings).toHaveLength(1);
      expect(customerTarget.bookings[0].customerId).toBe(customerUserId);

      // 3. Reject when missing required params
      await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/timeline?fromDate=2026-12-15&toDate=2026-12-24`)
        .expect(400);

      // 4. Reject when date range exceeds 10 inclusive days (15 -> 25 = 11 days)
      await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/timeline?serviceIds=${serviceId}&fromDate=2026-12-15&toDate=2026-12-25`)
        .expect(400);

      // 5. Reject when serviceIds has > 10 items
      await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/timeline?serviceIds=1,2,3,4,5,6,7,8,9,10,11&fromDate=2026-12-15&toDate=2026-12-20`)
        .expect(400);
    });

    it('GET /api/v1/schedules/:id should still return Customer own latest booking when >5 other bookings exist after it', async () => {
      const otherReg = await request(context.app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Other Customer',
          email: 'other.customer.br06@bookingapp.com',
          password: 'Password123@',
        })
        .expect(201);

      for (let i = 0; i < 6; i += 1) {
        await request(context.app.getHttpServer())
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${otherReg.body.accessToken}`)
          .send({ scheduleId, quantity: 1 })
          .expect(201);
      }

      const custAfterManyRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200);

      expect(custAfterManyRes.body.bookings).toHaveLength(1);
      expect(custAfterManyRes.body.bookings[0].customerId).toBe(customerUserId);
    });
  });
});
