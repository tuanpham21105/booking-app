# Booking App - Backend Service

Phân hệ dịch vụ Backend cho hệ thống **Booking App** (Hệ thống Đặt lịch Dịch vụ), được xây dựng trên nền tảng **NestJS v12** theo kiến trúc **Clean Architecture bổ dọc (Vertical Slice Clean Architecture)**.

---

## 1. Công nghệ sử dụng (Tech Stack)

- **Framework**: [NestJS](https://nestjs.com/) v12 + TypeScript
- **Package Manager**: `pnpm` (bắt buộc)
- **Cơ sở dữ liệu**: **PostgreSQL 16-alpine**
- **ORM / Persistence**: **TypeORM** (`@nestjs/typeorm`, `typeorm`, `pg`)
- **Authentication & Authorization**: **`@nestjs/authentication`** (official package mới của NestJS) kết hợp JWT và RBAC
- **Validation & Transformation**: `class-validator`, `class-transformer`
- **API Documentation**: `@nestjs/swagger` (OpenAPI)
- **Linter & Formatter**: `oxlint`, `prettier`
- **Kiểm thử (Testing)**: Jest (`ts-jest`), độ phủ kiểm thử Service/Use Case $\ge 60\%$

---

## 2. Kiến trúc Clean Architecture bổ dọc (Vertical Slice)

Hệ thống backend được tổ chức theo module chức năng (Vertical Slices). Mỗi module tự đóng gói trọn vẹn 4 tầng của Clean Architecture:

```
backend/src/
├── main.ts                  # Bootstrap, Global Prefix (/api/v1), Swagger (/api/docs), ValidationPipe, HttpExceptionFilter
├── app.module.ts            # Root module điều phối
├── common/                  # Shared Kernel: config/ (app, database, admin, jwt), database/ (migrations, seeds), filters/, dto/, utils/
└── modules/                 # 8 Vertical Slices
    ├── health/              # GET /api/v1/health
    ├── users/               # Quản lý người dùng & Seed Admin duy nhất (BR-01)
    ├── auth/                # Đăng ký, đăng nhập, refresh token rotation & RBAC
    ├── providers/           # Quản lý nhà cung cấp
    ├── services/            # Danh mục dịch vụ
    ├── schedules/           # Lịch hẹn xuyên ngày, chống trùng (BR-05), Gantt timeline & BR-06
    ├── bookings/            # Đặt chỗ, giữ chỗ (BR-02), hủy & tính phí 10% (BR-03, processedById)
    └── reports/             # Thống kê trạng thái & doanh thu 12 tháng
```

Cấu trúc chuẩn bên trong một module nghiệp vụ:
```
<module>/
├── domain/                  # Pure Entities, Enums, Repository Ports
├── application/             # Services / Use Cases, Application DTOs
├── infrastructure/          # TypeORM Entities & Repository Adapters
├── presentation/            # Controllers, Request/Response DTOs (Swagger + class-validator)
└── <module>.module.ts
```

### Nguyên tắc phụ thuộc (Dependency Rule)
- **Domain**: Độc lập hoàn toàn, không phụ thuộc NestJS, TypeORM hay bất kỳ thư viện bên ngoài nào.
- **Application**: Chỉ phụ thuộc Domain; điều phối use-case thông qua các Port/Interface.
- **Infrastructure & Presentation**: Đóng vai trò Adapters, phụ thuộc vào Application và Domain.
- Giao tiếp giữa `Application` và `Infrastructure` thông qua Repository Interfaces (Dependency Inversion Principle).

---

## 3. Yêu cầu môi trường & Cài đặt (Prerequisites & Setup)

### Yêu cầu tiên quyết
- **Node.js**: phiên bản `>= 20.x` hoặc `>= 22.x`
- **pnpm**: phiên bản `>= 9.x` (`npm install -g pnpm`)
- **PostgreSQL**: phiên bản 16 (khuyến nghị chạy qua Docker)

### Cài đặt dependencies
Di chuyển vào thư mục `backend/` và chạy lệnh:

```bash
pnpm install
```

### Cấu hình biến môi trường
Tạo file `.env` từ file mẫu `.env.example`:

```bash
cp .env.example .env
```

Các biến môi trường cơ bản cần cấu hình:
- `NODE_ENV`: Môi trường chạy (`development`, `test`, `production`; tự động nạp seed data khi là `development`)
- `PORT`: Cổng chạy HTTP server (mặc định: `3000`, fallback `BACKEND_PORT`)
- `DB_HOST`: Địa chỉ máy chủ PostgreSQL (mặc định: `localhost`, trong Docker là `postgres`)
- `DB_PORT`: Cổng PostgreSQL (mặc định: `5432`)
- `DB_USERNAME`: Tài khoản cơ sở dữ liệu (mặc định: `postgres`)
- `DB_PASSWORD`: Mật khẩu cơ sở dữ liệu (mặc định: `postgres`)
- `DB_DATABASE`: Tên database (mặc định: `booking_db`)
- `INITIAL_ADMIN_NAME`: Họ và tên tài khoản Quản trị viên khởi tạo (mặc định: `System Admin`)
- `INITIAL_ADMIN_EMAIL`: Email của tài khoản Admin duy nhất (mặc định: `admin@bookingapp.com`)
- `INITIAL_ADMIN_PASSWORD`: Mật khẩu tài khoản Admin khởi tạo (mặc định: `AdminPassword123@`)
- `JWT_SECRET`: Khóa bí mật ký JWT Access/Refresh Token
- `JWT_EXPIRES_IN`: Thời gian hết hạn của Access Token (mặc định: `15m`)
- `JWT_REFRESH_EXPIRES_IN`: Thời gian hết hạn của Refresh Token (mặc định: `7d`)
- `CORS_ORIGIN`: Domain frontend được phép truy cập, phân tách bằng dấu phẩy (mặc định: `http://localhost:5173`)

---

## 4. Các lệnh thực thi (Available Scripts)

```bash
# Khởi chạy chế độ phát triển (hot reload)
pnpm run start:dev

# Khởi chạy chế độ debug
pnpm run start:debug

# Biên dịch dự án sang JavaScript (dist/)
pnpm run build

# Khởi chạy môi trường production
pnpm run start:prod

# Kiểm tra linter với Oxlint (type-aware)
pnpm run lint

# Tự động định dạng code với Prettier
pnpm run format

# Quản lý Database Migrations (TypeORM)
pnpm run migration:create <duong_dan_file>         # Tạo file migration rỗng
pnpm run migration:generate <duong_dan_file>       # Tự động sinh migration từ Entity
pnpm run migration:run                             # Thực thi các migration đang chờ
pnpm run migration:revert                          # Hoàn tác migration gần nhất
pnpm run migration:show                            # Xem danh sách và trạng thái migrations

```

---

## 5. Kiểm thử (Testing)

Dự án sử dụng **Jest** cho toàn bộ hệ thống kiểm thử:

```bash
# Chạy unit tests
pnpm run test

# Chạy unit tests theo dõi thay đổi (watch mode)
pnpm run test:watch

# Chạy unit tests và xuất báo cáo độ phủ (Coverage Report)
pnpm run test:cov

# Chạy kiểm thử tích hợp đầu-cuối (End-to-End)
pnpm run test:e2e
```

> **Tiêu chuẩn chất lượng (DoD)**: Mọi Service / Use Case mới phải đạt độ phủ kiểm thử unit test $\ge 60\%$.

---

## 6. Cơ sở dữ liệu & Migrations (PostgreSQL 16)

- Mọi entity database đều ánh xạ chuẩn xác với PostgreSQL 16.
- Sử dụng **TypeORM Migrations** để quản lý thay đổi schema cơ sở dữ liệu.
- **Lưu ý bảo mật & an toàn dữ liệu**: Tuyệt đối không bật `synchronize: true` trong môi trường Production.
- **Thư mục lưu trữ migrations**: `src/common/infrastructure/database/migrations/`
- **File cấu hình DataSource cho CLI**: `src/common/infrastructure/database/data-source.ts`

### 6.1. Hướng dẫn tạo Migration

#### Cách 1: Tự động sinh migration từ Entity (Auto-generate Migration)
Sử dụng khi bạn đã cập nhật hoặc thêm mới các TypeORM Entity và muốn TypeORM tự động đối chiếu schema cơ sở dữ liệu để sinh câu lệnh migration:

```bash
# Cú pháp qua npm script (tự động build code trước khi chạy)
pnpm run migration:generate src/common/infrastructure/database/migrations/<TenMigration>

# Hoặc dùng TypeORM CLI trực tiếp
pnpm build
pnpm typeorm migration:generate src/common/infrastructure/database/migrations/<TenMigration> -d dist/common/infrastructure/database/data-source.js
```

*Ví dụ:*
```bash
pnpm run migration:generate src/common/infrastructure/database/migrations/CreateUsersTable
```

#### Cách 2: Tạo file migration rỗng (Blank Migration)
Sử dụng khi muốn tự viết thủ công các câu lệnh SQL DDL/DML tùy chỉnh trong phương thức `up()` và `down()`:

```bash
# Cú pháp qua npm script
pnpm run migration:create src/common/infrastructure/database/migrations/<TenMigration>

# Hoặc dùng TypeORM CLI trực tiếp
pnpm typeorm migration:create src/common/infrastructure/database/migrations/<TenMigration>
```

*Ví dụ:*
```bash
pnpm run migration:create src/common/infrastructure/database/migrations/SeedInitialRoles
```

### 6.2. Các lệnh quản lý Migration khác

```bash
# Thực thi tất cả migrations đang chờ (pending)
pnpm run migration:run
# hoặc: pnpm typeorm migration:run -d dist/common/infrastructure/database/data-source.js

# Hoàn tác migration gần nhất (revert)
pnpm run migration:revert
# hoặc: pnpm typeorm migration:revert -d dist/common/infrastructure/database/data-source.js

# Xem danh sách các migration đã chạy và chưa chạy
pnpm run migration:show
# hoặc: pnpm typeorm migration:show -d dist/common/infrastructure/database/data-source.js
```

---

## 7. Bộ dữ liệu mẫu (Seed Data via JSON)

Backend tích hợp sẵn module `SeedsModule` (`DataSeederService`) tự động nạp dữ liệu mẫu khi khởi động trong môi trường phát triển (`NODE_ENV=development`).

### 7.1. Cấu trúc thư mục dữ liệu mẫu
Toàn bộ dữ liệu mẫu được lưu trữ trực tiếp dưới dạng JSON tại thư mục gốc backend [backend/seeds/](seeds/):
- **[seeds/users.json](seeds/users.json)**: Danh sách tài khoản mẫu Nhân viên (`STAFF`) và Khách hàng (`CUSTOMER`). Mật khẩu mặc định: `Password123@` (tự động băm an toàn qua `PasswordHasher` khi nạp).
- **[seeds/providers.json](seeds/providers.json)**: Danh sách đối tác nhà cung cấp mẫu.
- **[seeds/services.json](seeds/services.json)**: Danh mục dịch vụ mẫu, liên kết theo trường `providerName`.
- **[seeds/schedules.json](seeds/schedules.json)**: Khung giờ phục vụ và số chỗ mẫu, liên kết theo trường `serviceName`.
- **[seeds/bookings.json](seeds/bookings.json)**: Giao dịch đặt chỗ mẫu với 4 trạng thái (`CONFIRMED`, `PENDING`, `CANCELLED`, `REJECTED`).

### 7.2. Quy tắc nạp dữ liệu
1. **Khởi tạo Admin tối cao trước (BR-01)**: `AdminSeederService` chạy trước để đảm bảo tài khoản Admin duy nhất được tạo từ biến môi trường `INITIAL_ADMIN_*`.
2. **Kiểm tra an toàn tránh ghi đè dữ liệu**:
   - Bảng `users`: Chỉ nạp nếu bảng chỉ chứa duy nhất tài khoản Admin (`count <= 1`).
   - Các bảng `providers`, `services`, `schedules`, `bookings`: Chỉ nạp khi bảng đó đang trống hoàn toàn (`count === 0`).
3. **Chỉ kích hoạt trong môi trường phát triển**:
   - Chỉ chạy khi `NODE_ENV === 'development'`. Tuyệt đối không chạy trên `production` hay `test`.

---

## 8. Tài liệu API (Swagger UI)

- **Tiền tố API toàn cục (Global Prefix)**: Mọi endpoint API đều được định tuyến qua tiền tố `/api/v1` (được cấu hình tại `src/main.ts`).
- **Swagger UI**: Khi ứng dụng backend đang chạy, tài liệu OpenAPI / Swagger UI được tự động phát sinh tại:
  - **URL**: `http://localhost:3000/api/docs`
  - Hỗ trợ nút **Authorize** để gán Access Token (JWT Bearer) trực tiếp trên trình duyệt, tự động lưu token qua các lần tải lại trang (`persistAuthorization: true`) và hỗ trợ tìm kiếm API (`filter: true`).

### Các phân hệ API hiện tại:
- **Health Check (`/api/v1/health`)**:
  - `GET /api/v1/health`: Kiểm tra trạng thái máy chủ và kết nối PostgreSQL.
- **Xác thực & Cấp quyền (`/api/v1/auth`)**:
  - `POST /api/v1/auth/register`: Đăng ký tài khoản Khách hàng mới (Customer), cấp cặp Access & Refresh Token.
  - `POST /api/v1/auth/login`: Đăng nhập bằng Email/Password, cấp cặp Access Token & Refresh Token.
  - `GET /api/v1/auth/me`: Lấy hồ sơ tài khoản hiện tại (yêu cầu Bearer Access Token).
  - `POST /api/v1/auth/refresh`: Làm mới Access Token thông qua Refresh Token (Token Rotation).
- **Quản lý Người dùng (`/api/v1/users`)**:
  - `GET /api/v1/users`: Danh sách tài khoản phân trang, tìm kiếm theo họ tên/email, lọc theo role (`ADMIN`, `STAFF`, `CUSTOMER`).
  - `GET /api/v1/users/:id`: Xem chi tiết thông tin một tài khoản.
  - `POST /api/v1/users`: Tạo tài khoản mới (`STAFF` hoặc `CUSTOMER`, cấm tạo `ADMIN` theo BR-01).
  - `PATCH /api/v1/users/:id`: Cập nhật thông tin tài khoản (cấm nâng quyền lên `ADMIN`, cấm sửa tài khoản `ADMIN` theo BR-01).
  - `PATCH /api/v1/users/:id/reset-password`: Đặt lại mật khẩu tài khoản (cấm sửa mật khẩu `ADMIN` theo BR-01).
  - `DELETE /api/v1/users/:id`: Xóa tài khoản người dùng (cấm xóa tài khoản `ADMIN` theo BR-01).
- **Quản lý Nhà cung cấp (`/api/v1/providers`)**:
  - `GET /api/v1/providers`: Danh sách nhà cung cấp phân trang, tìm kiếm theo tên (`Public`).
  - `GET /api/v1/providers/:id`: Xem chi tiết nhà cung cấp kèm danh sách dịch vụ trực thuộc (`Public`).
  - `POST /api/v1/providers`: Thêm mới nhà cung cấp.
  - `PATCH /api/v1/providers/:id`: Cập nhật tên và mô tả nhà cung cấp.
  - `DELETE /api/v1/providers/:id`: Xóa nhà cung cấp (cascade xóa toàn bộ dịch vụ và lịch liên quan).
- **Danh mục Dịch vụ (`/api/v1/services`)**:
  - `GET /api/v1/services`: Xem & tìm kiếm danh sách dịch vụ phân trang, hỗ trợ lọc theo nhà cung cấp (`Public`).
  - `GET /api/v1/services/:id`: Xem chi tiết dịch vụ kèm nhà cung cấp và lịch hẹn (`Public`).
  - `POST /api/v1/services`: Tạo mới dịch vụ cho nhà cung cấp (quyền `STAFF`, `ADMIN`).
  - `PATCH /api/v1/services/:id`: Cập nhật tên, mô tả, giá niêm yết hoặc nhà cung cấp.
  - `DELETE /api/v1/services/:id`: Xóa dịch vụ (cascade xóa lịch hẹn và booking liên quan).
- **Quản lý Lịch hẹn & Chỗ trống (`/api/v1/schedules`)**:
  - `GET /api/v1/schedules`: Xem danh sách lịch hẹn phân trang, lọc theo dịch vụ, ngày cụ thể hoặc khoảng ngày, trả kèm `bookings` theo quyền hạn BR-06 (`Public`).
  - `GET /api/v1/schedules/timeline`: Lấy toàn bộ lịch hẹn không phân trang giao thoa trong khoảng `[fromDate, toDate]` (tối đa 10 ngày) theo `serviceIds` (`1–10` dịch vụ) phục vụ biểu đồ Gantt, kèm `bookings` theo quyền hạn BR-06 (`Public`).
  - `GET /api/v1/schedules/:id`: Xem chi tiết lịch hẹn kèm số chỗ trống và `bookings` theo quyền hạn BR-06 (`Public`).
  - `POST /api/v1/schedules`: Tạo mới lịch hẹn, tự động kiểm tra chống trùng/chồng lấn giờ theo BR-05 (quyền `STAFF`, `ADMIN`).
  - `PATCH /api/v1/schedules/:id`: Cập nhật khung giờ hoặc số chỗ, tự động kiểm tra chống chồng lấn (quyền `STAFF`, `ADMIN`).
  - `DELETE /api/v1/schedules/:id`: Xóa lịch hẹn và tự động dọn dẹp các booking liên kết (quyền `STAFF`, `ADMIN`).
- **Quản lý Đặt lịch & Đặt chỗ (`/api/v1/bookings`)**:
  - `POST /api/v1/bookings`: Khách hàng chọn lịch và số lượng chỗ cần đặt; hệ thống kiểm tra chỗ trống, tạm giữ chỗ, snapshot đơn giá và tạo booking `PENDING` (quyền `CUSTOMER`).
  - `GET /api/v1/bookings/my-bookings`: Khách hàng xem lịch sử booking cá nhân (quyền `CUSTOMER`).
  - `GET /api/v1/bookings`: Quản trị viên/Nhân viên xem toàn bộ booking hệ thống kèm bộ lọc (quyền `STAFF`, `ADMIN`).
  - `GET /api/v1/bookings/:id`: Xem chi tiết một booking, kiểm tra quyền sở hữu tránh IDOR (quyền `CUSTOMER` chính chủ, `STAFF`, `ADMIN`).
  - `PATCH /api/v1/bookings/:id/confirm`: Nhân viên duyệt booking `PENDING` sang `CONFIRMED` (quyền `STAFF`, `ADMIN`).
  - `PATCH /api/v1/bookings/:id/reject`: Nhân viên từ chối booking `PENDING` sang `REJECTED`, tự động hoàn trả chỗ trống (quyền `STAFF`, `ADMIN`).
  - `PATCH /api/v1/bookings/:id/cancel`: Hủy booking đang `PENDING` hoặc `CONFIRMED`, áp dụng chính sách phí hủy BR-03 (10% nếu Khách hủy khi đã duyệt; miễn phí nếu Khách hủy khi PENDING hoặc Staff hủy) và tự động hoàn trả chỗ trống (quyền `CUSTOMER` chính chủ, `STAFF`, `ADMIN`).
- **Báo cáo & Thống kê (`/api/v1/reports`)**:
  - `GET /api/v1/reports/bookings-by-status`: Báo cáo thống kê số lượng và tỷ lệ % phân bổ booking theo từng trạng thái (PENDING, CONFIRMED, CANCELLED, REJECTED), hỗ trợ lọc theo khoảng ngày tạo và dịch vụ (quyền `STAFF`, `ADMIN`).
  - `GET /api/v1/reports/monthly-revenue`: Báo cáo số lượng booking và tổng doanh thu thực tế theo 12 tháng của năm đã chọn, tính doanh thu từ booking CONFIRMED và phí phạt hủy 10% theo BR-03 (quyền `STAFF`, `ADMIN`).

---

## 9. Hướng dẫn dành cho AI Agent & Developer

- Trước khi thực hiện thay đổi, vui lòng đọc kỹ:
  - [Root AGENTS.md](../AGENTS.md) - Ranh giới an toàn và quy tắc phát triển tổng thể.
  - [Backend AGENTS.md](./AGENTS.md) - Quy chuẩn chi tiết cho Backend.
  - [.agents/context/01-workflow-and-ai-rules.md](../.agents/context/01-workflow-and-ai-rules.md) - Quy trình Git và mẫu khai báo AI Attribution.
  - [.agents/context/02-backend-architecture-and-standards.md](../.agents/context/02-backend-architecture-and-standards.md) - Tiêu chuẩn kiến trúc Clean Architecture, quy chuẩn API, Database và Testing cho Backend.
