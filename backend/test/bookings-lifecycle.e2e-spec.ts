import request from 'supertest';
import { createE2eTestContext, E2eTestContext } from './e2e-helper';

describe('Bookings Lifecycle & State Machine (e2e)', () => {
  let context: E2eTestContext;
  let adminAccessToken: string;
  let staffAccessToken: string;
  let customerAccessToken: string;
  let serviceId: number;
  let scheduleId: number;
  let bookingId: number;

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
        fullName: 'Staff Reviewer',
        email: 'staff.reviewer@bookingapp.com',
        password: 'Password123@',
        role: 'STAFF',
      });

    // 3. Login Staff
    const staffRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'staff.reviewer@bookingapp.com',
        password: 'Password123@',
      });
    staffAccessToken = staffRes.body.accessToken;

    // 4. Register & Login Customer
    const customerRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Customer Bob',
        email: 'customer.bob@example.com',
        password: 'Password123@',
      });
    customerAccessToken = customerRes.body.accessToken;

    // 5. Staff creates Provider, Service and Schedule
    const providerRes = await request(context.app.getHttpServer())
      .post('/api/v1/providers')
      .set('Authorization', `Bearer ${staffAccessToken}`)
      .send({ name: 'Dental Care Clinic' });

    const serviceRes = await request(context.app.getHttpServer())
      .post('/api/v1/services')
      .set('Authorization', `Bearer ${staffAccessToken}`)
      .send({
        providerId: providerRes.body.id,
        name: 'Trám răng thẩm mỹ',
        price: 500000,
      });
    serviceId = serviceRes.body.id;

    const scheduleRes = await request(context.app.getHttpServer())
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${staffAccessToken}`)
      .send({
        serviceId,
        date: '2026-12-20',
        startTime: '09:00:00',
        duration: 2,
        totalSlots: 5,
      });
    scheduleId = scheduleRes.body.id;
  });

  afterAll(async () => {
    await context.cleanup();
  });

  describe('Booking Creation & Slot Reservation (BR-02, UC-08)', () => {
    it('POST /api/v1/bookings should create PENDING booking and reserve slots', async () => {
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId,
          quantity: 2,
          sideNote: 'Yêu cầu bác sĩ chuyên khoa',
        })
        .expect(201);

      expect(res.body).toMatchObject({
        scheduleId,
        quantity: 2,
        status: 'PENDING',
        unitPriceSnapshot: 500000,
      });
      bookingId = res.body.id;

      // Verify schedule available slots decreased from 5 to 3
      const scheduleRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .expect(200);

      expect(scheduleRes.body.availableSlots).toBe(3);
    });

    it('POST /api/v1/bookings should reject booking when requested quantity exceeds available slots (BR-02)', async () => {
      // Currently only 3 slots available, requesting 4 should be rejected with 409 Conflict
      const res = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId,
          quantity: 4,
        })
        .expect(409);

      expect(res.body.message).toContain('chỗ');
    });

    it('GET /api/v1/bookings/my-bookings should return list of customer bookings', async () => {
      const res = await request(context.app.getHttpServer())
        .get('/api/v1/bookings/my-bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200);

      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.some((b: { id: number }) => b.id === bookingId)).toBe(true);
    });
  });

  describe('Staff Confirmation (BR-02, UC-09)', () => {
    it('PATCH /api/v1/bookings/:id/confirm should allow Staff to confirm booking', async () => {
      const res = await request(context.app.getHttpServer())
        .patch(`/api/v1/bookings/${bookingId}/confirm`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      expect(res.body.status).toBe('CONFIRMED');
      expect(res.body.confirmedAt).toBeDefined();
      expect(res.body.processedById).toEqual(expect.any(Number));
    });
  });

  describe('Customer Cancellation with 10% Fee (BR-02, BR-03, UC-11)', () => {
    it('PATCH /api/v1/bookings/:id/cancel should cancel CONFIRMED booking and apply 10% fee', async () => {
      const res = await request(context.app.getHttpServer())
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({ reason: 'Khách có việc đột xuất' })
        .expect(200);

      expect(res.body.status).toBe('CANCELLED');
      expect(res.body.processedById).toEqual(expect.any(Number));
      expect(res.body.cancellationFee).toBe(100000); // 10% of (500000 * 2)

      // Verify schedule available slots are released back to 5
      const scheduleRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .expect(200);

      expect(scheduleRes.body.availableSlots).toBe(5);
    });
  });

  describe('Staff Rejection & Slot Release (BR-02, UC-10)', () => {
    it('PATCH /api/v1/bookings/:id/reject should reject booking and release slot', async () => {
      // Create new booking for 1 slot
      const newBookingRes = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId,
          quantity: 1,
        })
        .expect(201);

      const rejectBookingId = newBookingRes.body.id;

      // Staff rejects it
      const res = await request(context.app.getHttpServer())
        .patch(`/api/v1/bookings/${rejectBookingId}/reject`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({ reason: 'Bác sĩ bận việc đột xuất' })
        .expect(200);

      expect(res.body.status).toBe('REJECTED');
      expect(res.body.processedById).toEqual(expect.any(Number));
      expect(res.body.sideNote).toContain('Bác sĩ bận việc đột xuất');

      // Check slot is released back to 5
      const scheduleRes = await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${scheduleId}`)
        .expect(200);

      expect(scheduleRes.body.availableSlots).toBe(5);
    });
  });
});
