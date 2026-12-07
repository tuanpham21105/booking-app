# [Refactor / Fix] Tổng hợp lỗi cần khắc phục, các quyết định giữ nguyên và tối ưu Gantt Schedules

> **Lưu ý quy ước**: File này ghi nhận toàn bộ kết quả rà soát hệ thống và quyết định triển khai cho dự án quy mô nhỏ để thực hiện dần theo từng task/PR. Khi đưa vào GitHub/GitLab Issue, hãy tách hoặc gán mã task `<Loại>-<STT>` (ví dụ `BE-*`, `FE-*`) theo quy ước tại [docs/task_conventions.md](docs/task_conventions.md).

---

## Mô tả

Tổng hợp các lỗi còn tồn tại trong hệ thống **Booking App** (Backend NestJS + PostgreSQL và Frontend React), phân chia rõ:
1. Các lỗi **sẽ sửa** theo mức độ ưu tiên (Logic/Validation -> Race Condition -> Auth/Schema -> Tối ưu `useSchedulesGantt` -> Lỗi nhỏ ưu tiên thấp).
2. Các mục **không sửa** kèm lý do nghiệp vụ/phạm vi đã chốt.

---

## Danh sách công việc cần thực hiện (Sẽ sửa)

### Nhóm 1 — Bug logic, Validation & Chặn thời gian (Ưu tiên cao)

- [x] **1.1 (Mục 1.2) Chặn thao tác booking và lịch theo thời gian thực tế**
  - **Vị trí**:
    - `backend/src/modules/bookings/application/services/bookings.service.ts` (`create`, `confirm`, `reject`, `cancel`)
    - `backend/src/modules/schedules/application/services/schedules.service.ts` (`create`)
  - **Yêu cầu**:
    - Viết helper chuẩn hóa tính thời điểm bắt đầu lịch từ `date` + `startTime` (thống nhất múi giờ nghiệp vụ, không trộn lẫn giờ local máy server với UTC).
    - Chặn tạo lịch mới (`SchedulesService.create`) trong quá khứ, bao gồm cả trường hợp `date === today` nhưng `startTime` đã qua.
    - Chặn đặt booking (`BookingsService.create`) đối với lịch đã bắt đầu hoặc đã kết thúc.
    - Chặn xử lý `confirm`, `reject`, `cancel` đối với các booking thuộc lịch **đã hoặc đang diễn ra** (`now >= scheduleStart`).

- [x] **1.2 (Mục 1.3) Sửa lọc `bookings` trong SQL cho `GET /schedules/:id` (giữ đúng ý định Customer chỉ nhận booking mới nhất)**
  - **Vị trí**:
    - `backend/src/modules/schedules/infrastructure/persistence/repositories/typeorm-schedule.repository.ts` (`findById`, `findTimeline`)
    - `backend/src/modules/schedules/presentation/controllers/schedules.controller.ts` (`findById`)
  - **Vấn đề hiện tại**: `findById` chạy `LIMIT 5` trên toàn bộ bookings của lịch trước rồi mới lọc `customerId` ở tầng DTO; nếu lịch có hơn 5 người khác đặt sau, Customer sẽ bị mất booking của chính mình.
  - **Yêu cầu**:
    - Truyền thông tin `user` (`role`, `id`) xuống `findById`:
      - Nếu là `CUSTOMER`: lọc `WHERE b.schedule_id = s.id AND b.customer_id = $userId` ngay trong SQL và `LIMIT 1` (trả về đúng 1 booking mới nhất của chính khách hàng đó).
      - Nếu là `STAFF`/`ADMIN`: trả danh sách booking theo phân quyền.
      - Nếu là `Guest`: không query `bookings` (trả `[]`).
    - Giữ nguyên hành vi `findTimeline` cho `CUSTOMER` (chỉ lấy 1 booking mới nhất của khách hàng đó để tô màu Gantt).

- [ ] **1.3 (Mục 1.6) Bật `transform: true` và `whitelist: true` cho `ValidationPipe`**
  - **Vị trí**: `backend/src/main.ts`
  - **Vấn đề hiện tại**: `new ValidationPipe()` không transform query DTO nên các tham số như `year` ở `GET /api/v1/reports/monthly-revenue?year=2026` hay `page` ở các API phân trang bị truyền và serialize thành `string` thay vì `number`, đồng thời không tự động loại bỏ field dư thừa.
  - **Yêu cầu**: Cập nhật thành `app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }))` và kiểm tra lại các query/body DTO bị ảnh hưởng.

- [ ] **1.4 (Mục 4.2) Loại bỏ API `GET /api/v1/schedules`**
  - **Vị trí**:
    - `backend/src/modules/schedules/presentation/controllers/schedules.controller.ts` (`findAll`)
    - `backend/src/modules/schedules/application/services/schedules.service.ts` (`findAll`)
    - `backend/src/modules/schedules/infrastructure/persistence/repositories/typeorm-schedule.repository.ts` (`findAll`)
    - `frontend/src/features/schedules/api/schedules.api.ts` (`getSchedules`)
    - Tài liệu liên quan: `docs/api/api_contract.md`, `docs/requiments_specification/Requirements_Specification.md`
  - **Lý do**: Giao diện chỉ dùng `GET /api/v1/schedules/timeline` và `GET /api/v1/schedules/:id`. API `GET /api/v1/schedules` không được sử dụng trên Frontend và đang load toàn bộ `bookings` + `users` vào RAM gây dư thừa.
  - **Yêu cầu**: Xóa endpoint `GET /schedules` cùng service/repository/DTO/unit test chỉ phục vụ endpoint này (nếu không còn nơi nào khác gọi) và dọn method `getSchedules` ở Frontend.

---

### Nhóm 2 — Race Conditions (Cả 3 trường hợp)

- [ ] **2.1 (Mục 2.1) Chống Overbooking ở `BookingsService.create`**
  - **Vị trí**:
    - `backend/src/modules/bookings/application/services/bookings.service.ts`
    - `backend/src/modules/bookings/infrastructure/persistence/repositories/typeorm-booking.repository.ts`
  - **Yêu cầu**:
    - Bọc luồng đặt chỗ trong PostgreSQL transaction (`DataSource.transaction`).
    - Thực hiện `SELECT id, service_id, date, start_time, duration, total_slots FROM schedules WHERE id = $1 FOR UPDATE` để khóa dòng lịch hẹn trước khi đếm `SUM(quantity)` (`PENDING`, `CONFIRMED`) và insert booking.

- [ ] **2.2 (Mục 2.2) Chống xung đột trạng thái ở `confirm` / `reject` / `cancel`**
  - **Vị trí**:
    - `backend/src/modules/bookings/application/services/bookings.service.ts`
    - `backend/src/modules/bookings/infrastructure/persistence/repositories/typeorm-booking.repository.ts`
  - **Yêu cầu**:
    - Bọc trong transaction kèm `SELECT ... FROM bookings WHERE id = $1 FOR UPDATE` (hoặc atomic `UPDATE bookings SET ... WHERE id = :id AND status = :expectedStatus` / `IN (:...expectedStatuses)`).
    - Nếu không thỏa trạng thái hợp lệ (bị request khác chuyển trạng thái trước), trả về `409 Conflict`, tránh ghi đè lẫn `confirmedAt` / `cancelledAt` / `rejectedAt`.

- [ ] **2.3 (Mục 2.3) Chống trùng lịch (BR-05) & sửa `totalSlots` song song ở `SchedulesService`**
  - **Vị trí**:
    - `backend/src/modules/schedules/application/services/schedules.service.ts` (`create`, `update`)
    - `backend/src/modules/schedules/infrastructure/persistence/repositories/typeorm-schedule.repository.ts`
  - **Yêu cầu**:
    - Khi `create` hoặc `update` (`startTime` / `duration`): bọc trong transaction và khóa dòng dịch vụ cha (`SELECT id FROM services WHERE id = $1 FOR UPDATE`) trước khi chạy `isScheduleOverlap` và lưu lịch.
    - Khi `update` (`totalSlots`): khóa dòng `schedule` (`FOR UPDATE`) trước khi đếm `bookedSlots` và kiểm tra `totalSlots >= bookedSlots`.

---

### Nhóm 3 — Validation chặt chẽ, Xử lý lỗi DB & Bảo mật Auth (Xử lý tất cả mục 3)

- [ ] **3.1 (Mục 3.1) Chặn lỗi HTTP 500 từ dữ liệu ngày sai & lỗi DB constraint**
  - **Vị trí**:
    - `backend/src/modules/schedules/presentation/dto/create-schedule.dto.ts`, `schedule-query.dto.ts`, `bookings/presentation/dto/booking-query.dto.ts`, `reports/presentation/dto/report-status-query.dto.ts`
    - `backend/src/modules/users/presentation/dto/create-user.dto.ts`, `update-user.dto.ts`, `providers/presentation/dto/update-provider.dto.ts`, `services/presentation/dto/update-service.dto.ts`
    - `backend/src/modules/users/application/services/users.service.ts`, `backend/src/modules/auth/application/services/auth.service.ts`
    - `backend/src/common/presentation/filters/http-exception.filter.ts`
  - **Yêu cầu**:
    - Validate ngày bằng `@Matches(/^\d{4}-\d{2}-\d{2}$/)` kết hợp kiểm tra ngày hợp lệ trên lịch (tránh lọt chuỗi ISO `"2026-12-10T10:00:00Z"` hoặc `"2026-02-30"` gây `RangeError` / lỗi Postgres `22008`).
    - Bổ sung `@MaxLength(255)` cho DTO `email`; bổ sung `@IsNotEmpty()` cho `fullName`/`name` ở các `Update*Dto` khi field được truyền; chuẩn hóa email (`trim().toLowerCase()`) ở đăng ký, đăng nhập và tạo/cập nhật user.
    - Trong `HttpExceptionFilter`: bắt `QueryFailedError` của PostgreSQL cho mã `23505` (unique violation -> trả `409 Conflict`) và `22008` / `22P02` (invalid date/syntax -> trả `400 Bad Request`).
    - Cân nhắc thêm partial unique index cho 1 Admin duy nhất (`WHERE role = 'ADMIN'`) để đảm bảo BR-01 khi khởi tạo đồng thời.

- [ ] **3.2 (Mục 3.2) Sửa `JwtService.validate` tránh ném 404/500 trên route Public**
  - **Vị trí**: `backend/src/modules/auth/application/services/jwt.service.ts`
  - **Yêu cầu**: Kiểm tra `Number.isInteger(Number(payloads.sub))` và bọc `try/catch` quanh `usersService.findById(...)`, trả về `null` nếu không tìm thấy user hoặc `sub` không hợp lệ thay vì văng `NotFoundException` (404).

- [ ] **3.3 (Mục 3.3) Logout, thu hồi Refresh Token & bảo vệ `JWT_SECRET`**
  - **Vị trí**:
    - `backend/src/modules/auth/presentation/controllers/auth.controller.ts`, `auth.service.ts`
    - `backend/src/modules/users/application/services/users.service.ts` (`update`, `resetPassword`)
    - `backend/src/common/infrastructure/config/jwt.config.ts`
    - `frontend/src/features/auth/api/auth.api.ts`, `frontend/src/features/auth/context/AuthContext.tsx`
  - **Yêu cầu**:
    - Thêm endpoint `POST /api/v1/auth/logout` gọi thu hồi refresh token của phiên/người dùng hiện tại, và gọi API này khi người dùng bấm đăng xuất ở Frontend.
    - Gọi `revokeUserRefreshTokens` khi Admin `resetPassword` hoặc thay đổi `role` của tài khoản trong `UsersService.update`.
    - Trong `jwt.config.ts`: fail-fast (throw Error khi khởi động) nếu `NODE_ENV === 'production'` mà thiếu biến môi trường `JWT_SECRET`.

- [ ] **3.4 (Mục 3.4) Đồng bộ trạng thái Auth Frontend & giảm lỗi Multi-tab Refresh Token**
  - **Vị trí**:
    - `frontend/src/lib/axios.ts`
    - `frontend/src/features/auth/context/AuthContext.tsx`
  - **Yêu cầu**:
    - Khi refresh token thất bại (hoặc gặp 401 không khôi phục được), `axios.ts` phát sự kiện/callback để `AuthContext` lập tức `setUser(null)` và xóa cookie, không để giao diện vẫn hiển thị đang đăng nhập cho tới khi reload.
    - Xử lý chống gọi trùng `/auth/refresh` giữa nhiều tab (ví dụ đồng bộ qua `localStorage` lock / `BroadcastChannel` hoặc fallback kiểm tra token mới đã được tab khác cập nhật trong cookie trước khi gọi `/auth/refresh`).

---

### Nhóm 4 — Bảo toàn dữ liệu Booking & Lưu tỷ lệ phí hủy (Mục 4.1)

- [ ] **4.1 (Mục 4.1) Giữ lại `bookings` khi xóa Provider / Service / Schedule / User & thêm `cancellation_fee_ratio`**
  - **Vị trí**:
    - `backend/src/common/infrastructure/database/migrations/` (tạo migration mới)
    - `backend/src/modules/bookings/infrastructure/persistence/entities/booking.orm-entity.ts`
    - `backend/src/modules/bookings/domain/entities/booking.entity.ts`
    - `backend/src/modules/bookings/application/services/bookings.service.ts`
    - `backend/src/modules/bookings/infrastructure/persistence/repositories/typeorm-booking.repository.ts`
    - `backend/src/modules/bookings/presentation/dto/booking-detail-response.dto.ts`
    - `backend/src/modules/providers/application/services/providers.service.ts`, `services/application/services/services.service.ts`, `schedules/application/services/schedules.service.ts`, `users/application/services/users.service.ts`
    - `backend/src/modules/reports/infrastructure/persistence/repositories/typeorm-report.repository.ts`
    - `frontend/src/features/bookings/` (xử lý hiển thị khi `customerId` hoặc `scheduleId` là `null`)
  - **Yêu cầu**:
    - **Database & FK**:
      - Chuyển `bookings.customer_id` và `bookings.schedule_id` thành `nullable` với `ON DELETE SET NULL` (vì xóa `Provider` hoặc `Service` sẽ cascade xóa `Schedule`, nên `schedule_id` cũng cần `SET NULL` để không mất bản ghi `bookings`).
      - Bổ sung các cột snapshot tối thiểu trên `bookings`: `customer_email_snapshot`, `service_name_snapshot`, `provider_name_snapshot`, `schedule_date_snapshot` (và cân nhắc `schedule_start_time_snapshot`, `schedule_duration_snapshot` để màn chi tiết booking vẫn hiển thị đủ thông tin khi lịch/dịch vụ/khách hàng đã bị xóa).
      - Bổ sung cột `cancellation_fee_ratio` (ví dụ `numeric(5, 4)`, default `0`): gán `0.1` khi Customer tự hủy booking `CONFIRMED`, `0` cho các trường hợp khác.
    - **Nghiệp vụ xóa & hiển thị**:
      - **Vẫn cho phép xóa** `Provider` / `Service` / `Schedule` / `User` ngay cả khi còn booking đang ở trạng thái `PENDING` hoặc `CONFIRMED`, nhưng trước khi xóa (trong cùng transaction) phải cập nhật trạng thái các booking liên quan theo quy tắc:
        - Nếu booking đang `PENDING`: tự động chuyển sang **`REJECTED`** (ghi `rejected_at`, `processed_by_id`, `cancellation_fee_ratio = 0`).
        - Nếu booking đang `CONFIRMED`: đối chiếu thời điểm xóa với thời điểm bắt đầu của `schedule`:
          - Nếu lịch **đã hoặc đang diễn ra** (`now >= scheduleStart`): **giữ nguyên trạng thái `CONFIRMED`**.
          - Nếu lịch **chưa diễn ra** (`now < scheduleStart`): tự động chuyển sang **`CANCELLED`** (ghi `cancelled_at`, `processed_by_id`, `cancellation_fee_ratio = 0`, không tính phí hủy cho khách).
        - Sau khi cập nhật trạng thái booking xong mới xóa bản ghi cha; quan hệ `customer_id` / `schedule_id` trên `bookings` tự động reset về `NULL`.
      - Cập nhật `Booking.cancellationFee` và `TypeOrmReportRepository.getMonthlyRevenue` tính phí hủy dựa trên `cancellation_fee_ratio` (`unit_price_snapshot * quantity * cancellation_fee_ratio`) thay vì hardcode `0.1` và suy luận qua `processedById = customerId`.
      - Cập nhật `BookingDetailResponseDto` và Frontend xử lý an toàn trường hợp `customerId === null` / `scheduleId === null` (hiển thị email khách hàng từ `customer_email_snapshot`, thông tin dịch vụ/lịch từ snapshot hoặc nhãn đã xóa).

---

### Nhóm 5 — Bổ sung tối ưu giao diện & hook Biểu đồ Gantt (`useSchedulesGantt`)

- [ ] **5.1 Tối ưu và đơn giản hóa `useSchedulesGantt` & `ScheduleGanttChart`**
  - **Vị trí**:
    - `frontend/src/features/schedules/hooks/useSchedulesGantt.ts` (~600 dòng hiện tại)
    - `frontend/src/features/schedules/components/ScheduleGanttChart.tsx`
    - `frontend/src/features/schedules/pages/SchedulesPage.tsx`
  - **Vấn đề hiện tại**:
    - Hook dài ~600 dòng với cơ chế 2D sliding-window cache phức tạp (`MAX_DATE_WINDOWS = 3`, `MAX_SERVICE_PAGES = 3`, `evictFurthestServicePage`, `pruneTimelineCells`), 3 `inFlight*Ref` set riêng + `epochRef`, logic bù `missingTargets` và tính `evictedLeftDays` để chỉnh lại `scrollLeft` dễ gây giật thanh cuộn hoặc lệch trạng thái khi đổi filter.
    - `SchedulesPage.tsx` tính `Array.from(servicePagesMap.values()).flat()` trên mỗi lần render; `useSchedulesGantt` chưa tự refresh khi `user?.id`/`user?.role` thay đổi.
  - **Hướng tối ưu (giữ nguyên UX cuộn vô hạn)**:
    - **Bỏ cơ chế LRU eviction** (`MAX_DATE_WINDOWS`, `MAX_SERVICE_PAGES`, `evictFurthestServicePage`, `pruneTimelineCells`), chuyển sang cache **append-only** trong phiên làm việc -> loại bỏ hoàn toàn logic `evictedLeftDays` và các lỗi giật cuộn khi cuộn sang phải hoặc đổi dịch vụ.
    - **Tách state & helper**: chuyển state rời rạc sang `useReducer` (hoặc module helper thuần cho range ngày / gom nhóm lịch theo `serviceId`) để hook chính chỉ còn quản lý luồng gọi API và điều phối.
    - **Dùng `AbortController`**: thay thế `epochRef` và 3 `inFlight*Ref` set bằng `AbortController` để hủy sạch các request cũ khi `filterServiceId` hoặc `resetToToday` thay đổi, kèm 1 `Set<string>` duy nhất chống gọi trùng cell/page đang tải.
    - **Bảo vệ cập nhật `scrollLeft`**: khi cuộn trái tải ngày cũ ở `ScheduleGanttChart.tsx`, kiểm tra request chưa bị abort/đổi filter trước khi cộng `prependedDays * DAY_WIDTH`.
    - Memoize `loadedServices` ở `SchedulesPage.tsx` và re-sync khi tài khoản đăng nhập/đăng xuất thay đổi.

---

### Nhóm 6 — Lỗi nhỏ ưu tiên thấp (Làm sau cùng)

- [ ] **6.1 (Mục 1.5) Sửa `servicesCount: 0` ở `GET /providers`**
  - **Vị trí**:
    - `backend/src/modules/providers/presentation/controllers/providers.controller.ts` (`findAll`)
    - `backend/src/modules/providers/infrastructure/persistence/repositories/typeorm-provider.repository.ts` (`findAll`)
  - **Yêu cầu**: Thay giá trị hardcode `servicesCount: 0` bằng số lượng dịch vụ thực tế của từng nhà cung cấp (dùng `COUNT` hoặc `loadRelationCountAndMap`).

---

## Các mục KHÔNG sửa (Kèm lý do)

1. **Mục 1.1 — Điều kiện `s.date > NOW()` ở `GET /services/:id`** (`typeorm-service.repository.ts`)
   - **Lý do**: Lỗi nhỏ, ý định nghiệp vụ chỉ hiển thị các lịch từ ngày hôm sau trở đi vẫn hợp lệ.
2. **Mục 1.4 — Ẩn nút Hủy cho Staff/Admin khi booking đang `PENDING`** (`BookingDetailSidebar.tsx`)
   - **Lý do**: Ở trạng thái `PENDING` đã có thao tác `Reject` (Từ chối), không cần hiển thị thêm nút `Cancel` tránh gây rối mắt trên giao diện.
3. **Mục 4.3 — `EXTRACT(YEAR...)` và timezone DB trong `getMonthlyRevenue`** (`typeorm-report.repository.ts`)
   - **Lý do**: Lỗi nhỏ, chưa ảnh hưởng ở quy mô dữ liệu và phạm vi sử dụng hiện tại.
4. **Mục 4.4 — `BookingDetailSidebar` gọi thêm `getServiceDetail` do thiếu `providerId`** (`BookingDetailSidebar.tsx`)
   - **Lý do**: Lỗi nhỏ về số lượng request, không đáng kể ở quy mô hiện tại.

---

## Kết quả

- Các lỗi logic, race condition, validation/auth và bảo toàn dữ liệu đã liệt kê được xử lý hoàn chỉnh theo đúng phạm vi đã chốt, kèm migration DB sạch sẽ cho bảng `bookings`.
- Hook `useSchedulesGantt` được rút gọn, dễ đọc và ổn định hơn trong khi vẫn giữ nguyên trải nghiệm cuộn vô hạn trên biểu đồ Gantt.
- Backend đạt `pnpm lint`, `pnpm build` và unit test coverage theo chuẩn dự án; Frontend đạt `npm run lint` và `npm run build`.
