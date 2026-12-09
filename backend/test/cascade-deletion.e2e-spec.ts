import request from 'supertest';
import { createE2eTestContext, E2eTestContext } from './e2e-helper';

describe('Cascade Deletion & System Hardening (e2e)', () => {
  let context: E2eTestContext;
  let adminAccessToken: string;
  let staffAccessToken: string;
  let customerAccessToken: string;
  let adminId: number;
  let customerId: number;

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
    adminId = adminRes.body.user.id;

    // 2. Admin creates Staff
    await request(context.app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        fullName: 'Staff Cascade Tester',
        email: 'staff.cascade@bookingapp.com',
        password: 'Password123@',
        role: 'STAFF',
      });

    // 3. Login Staff
    const staffLoginRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'staff.cascade@bookingapp.com',
        password: 'Password123@',
      });
    staffAccessToken = staffLoginRes.body.accessToken;

    // 4. Register Customer
    const customerRes = await request(context.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Customer Cascade Tester',
        email: 'customer.cascade@gmail.com',
        password: 'Password123@',
      });
    customerId = customerRes.body.user.id;
    customerAccessToken = customerRes.body.accessToken;
  });

  afterAll(async () => {
    await context.cleanup();
  });

  describe('Admin Immutability (BR-01)', () => {
    it('DELETE /api/v1/users/:id should reject deleting Admin account with 400 Bad Request', async () => {
      const res = await request(context.app.getHttpServer())
        .delete(`/api/v1/users/${adminId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(400);

      expect(res.body.message).toContain('Admin');
    });
  });

  describe('Provider Cascade Deletion & Booking Preservation (BR-04)', () => {
    it('DELETE /api/v1/providers/:id should cascade delete Services/Schedules and preserve Bookings as REJECTED/CANCELLED with snapshots', async () => {
      // 1. Staff creates Provider
      const providerRes = await request(context.app.getHttpServer())
        .post('/api/v1/providers')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({ name: 'Provider to Cascade Delete' })
        .expect(201);
      const provId = providerRes.body.id;

      // 2. Staff creates Service
      const serviceRes = await request(context.app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          providerId: provId,
          name: 'Dịch vụ chuẩn bị xóa',
          price: 200000,
        })
        .expect(201);
      const srvId = serviceRes.body.id;

      // 3. Staff creates Schedule
      const scheduleRes = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId: srvId,
          date: '2026-12-25',
          startTime: '09:00:00',
          duration: 2,
          totalSlots: 5,
        })
        .expect(201);
      const schId = scheduleRes.body.id;

      // 4. Customer creates a PENDING Booking and a CONFIRMED future Booking
      const pendingBookingRes = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId: schId,
          quantity: 1,
        })
        .expect(201);
      const pendingBkId = pendingBookingRes.body.id;

      const confirmedBookingRes = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId: schId,
          quantity: 1,
        })
        .expect(201);
      const confirmedBkId = confirmedBookingRes.body.id;

      await request(context.app.getHttpServer())
        .patch(`/api/v1/bookings/${confirmedBkId}/confirm`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      // 5. Staff deletes Provider
      await request(context.app.getHttpServer())
        .delete(`/api/v1/providers/${provId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      // 6. Verify Services and Schedules are cascaded away
      await request(context.app.getHttpServer())
        .get(`/api/v1/providers/${provId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(404);

      await request(context.app.getHttpServer())
        .get(`/api/v1/services/${srvId}`)
        .expect(404);

      await request(context.app.getHttpServer())
        .get(`/api/v1/schedules/${schId}`)
        .expect(404);

      // 7. Verify Bookings are preserved with updated statuses, null scheduleId, 0 fee, and snapshots
      const pendingAfterRes = await request(context.app.getHttpServer())
        .get(`/api/v1/bookings/${pendingBkId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      expect(pendingAfterRes.body).toMatchObject({
        id: pendingBkId,
        scheduleId: null,
        status: 'REJECTED',
        cancellationFee: 0,
        schedule: {
          serviceId: null,
          serviceName: 'Dịch vụ chuẩn bị xóa',
          providerName: 'Provider to Cascade Delete',
          date: '2026-12-25',
          startTime: null,
          duration: null,
        },
      });
      expect(pendingAfterRes.body.sideNote).toContain('nhà cung cấp');

      const confirmedAfterRes = await request(context.app.getHttpServer())
        .get(`/api/v1/bookings/${confirmedBkId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      expect(confirmedAfterRes.body).toMatchObject({
        id: confirmedBkId,
        scheduleId: null,
        status: 'CANCELLED',
        cancellationFee: 0,
      });
      expect(confirmedAfterRes.body.sideNote).toContain('nhà cung cấp');
    });
  });

  describe('Customer Deletion & Booking Preservation (BR-04)', () => {
    it('DELETE /api/v1/users/:id should preserve customer bookings with null customerId and snapshot email', async () => {
      // 1. Staff creates Provider, Service, Schedule
      const provRes = await request(context.app.getHttpServer())
        .post('/api/v1/providers')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({ name: 'Provider Customer Cascade Test' })
        .expect(201);

      const srvRes = await request(context.app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          providerId: provRes.body.id,
          name: 'Dịch vụ test xóa khách',
          price: 150000,
        })
        .expect(201);

      const schRes = await request(context.app.getHttpServer())
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .send({
          serviceId: srvRes.body.id,
          date: '2026-12-28',
          startTime: '10:00:00',
          duration: 1,
          totalSlots: 10,
        })
        .expect(201);

      // 2. Customer creates Booking
      const bkRes = await request(context.app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({
          scheduleId: schRes.body.id,
          quantity: 2,
        })
        .expect(201);
      const bookingId = bkRes.body.id;

      // 3. Admin deletes Customer
      await request(context.app.getHttpServer())
        .delete(`/api/v1/users/${customerId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      // 4. Verify Customer is gone
      await request(context.app.getHttpServer())
        .get(`/api/v1/users/${customerId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(404);

      // 5. Verify Customer's Booking is preserved as REJECTED with null customerId and email snapshot
      const preservedBkRes = await request(context.app.getHttpServer())
        .get(`/api/v1/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${staffAccessToken}`)
        .expect(200);

      expect(preservedBkRes.body).toMatchObject({
        id: bookingId,
        customerId: null,
        customerName: null,
        customerEmail: 'customer.cascade@gmail.com',
        status: 'REJECTED',
        cancellationFee: 0,
      });
      expect(preservedBkRes.body.sideNote).toContain('tài khoản khách hàng');
    });
  });
});
