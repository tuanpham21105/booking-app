# AGENTS.md - Backend Guidelines (NestJS 12 + Clean Architecture)

Tài liệu hướng dẫn cụ thể cho AI Agent khi làm việc trong thư mục `backend/`.

---

## 1. Công nghệ & Thư viện quy chuẩn

- **Framework**: NestJS v12 + TypeScript
- **Package Manager**: `pnpm` (bắt buộc)
- **Database**: **PostgreSQL 16-alpine**
- **ORM / Data Access**: **TypeORM** (`@nestjs/typeorm`, `typeorm`, `pg`)
- **Authentication**: **`@nestjs/authentication`** (NestJS official authentication package)
- **Validation**: `class-validator` + `class-transformer`
- **Documentation**: `@nestjs/swagger` (OpenAPI tại `/api/docs`)
- **Linter**: `oxlint` (`pnpm lint`)
- **Kiểm thử (Testing)**: Jest (`pnpm test`, `pnpm test:cov`, `pnpm test:e2e`), độ phủ Service / Use Case **$\ge 60\%$**

---

## 2. Kiến trúc Clean Architecture bổ dọc (Vertical Slice Clean Architecture)

Hệ thống được tổ chức theo module chức năng (Vertical Slices). Mỗi module tự đóng gói trọn vẹn các lớp của Clean Architecture:

```
backend/src/
├── main.ts                              # Bootstrap, Global Prefix (/api/v1), Swagger (/api/docs), ValidationPipe, HttpExceptionFilter
├── app.module.ts                        # Root module điều phối
│
├── common/                              # Tài nguyên dùng chung (Shared Kernel)
│   ├── infrastructure/                  # Cấu hình đa môi trường (app, database, admin) & TypeORM DatabaseModule, DataSource
│   │   ├── config/                      # app.config.ts, database.config.ts, admin.config.ts
│   │   └── database/                    # database.module.ts, data-source.ts, migrations/
│   ├── presentation/                    # Global Exception Filters, DTOs chuẩn hóa phản hồi lỗi
│   │   ├── filters/                     # http-exception.filter.ts
│   │   └── dto/                         # error-message.dto.ts, validation-error-response.dto.ts
│   ├── utils/                           # entity-converter.util.ts, pagination.util.ts
│   └── common.module.ts                 # Export ConfigModule và DatabaseModule
│
└── modules/
    ├── health/                          # Phân hệ Health Check (Phase 0: GET /api/v1/health)
    │   ├── application/services/        # health.service.ts
    │   ├── presentation/controllers/    # health.controller.ts
    │   ├── presentation/dto/            # health-check-response.dto.ts
    │   └── health.module.ts
    ├── users/                           # Phân hệ Quản lý Người dùng (Phase 1: hoàn thiện CRUD & Seed Admin duy nhất)
    │   ├── domain/                      # Pure User Entity, UserRole Enum, UserRepository Port
    │   ├── application/                 # UsersService (CRUD, BR-01), AdminSeederService, DTOs
    │   ├── infrastructure/              # UserOrmEntity, TypeOrmUserRepository Adapter
    │   ├── presentation/                # UsersController (/api/v1/users), Swagger DTOs
    │   └── users.module.ts
    ├── auth/                            # Phân hệ Xác thực & Cấp quyền (Phase 2: JWT Access/Refresh, @nestjs/authentication & authorization)
    │   ├── application/services/        # auth.service.ts, jwt.service.ts (JwtBearerProvider)
    │   ├── application/dto/             # authentication-user-payload.dto.ts
    │   ├── presentation/controllers/    # auth.controller.ts (register, login, me, refresh)
    │   ├── presentation/dto/            # request/response DTOs kèm validation
    │   └── auth.module.ts
    ├── providers/                       # Phân hệ Quản lý Nhà cung cấp (Phase 3: CRUD & cascade quan hệ với services)
    │   ├── domain/                      # Provider Entity, ProviderRepository Port
    │   ├── application/                 # ProvidersService (CRUD, kiểm tra trùng tên), DTOs
    │   ├── infrastructure/              # ProviderOrmEntity, TypeOrmProviderRepository Adapter
    │   ├── presentation/                # ProvidersController (/api/v1/providers), Swagger DTOs
    │   └── providers.module.ts
    ├── services/                        # Phân hệ Danh mục Dịch vụ (Phase 4: CRUD, liên kết Provider & Cascade delete)
    │   ├── domain/                      # Service Entity, ServiceRepository Port
    │   ├── application/                 # ServicesService (CRUD, kiểm tra tồn tại Provider), DTOs
    │   ├── infrastructure/              # ServiceOrmEntity, TypeOrmServiceRepository Adapter
    │   ├── presentation/                # ServicesController (/api/v1/services), Swagger DTOs
    │   └── services.module.ts
    ├── schedules/                       # Phân hệ Quản lý Lịch hẹn & Chỗ trống (Phase 5: CRUD, chống trùng lịch BR-05, liên kết Services & Cascade delete)
    │   ├── domain/                      # Schedule Entity, ScheduleRepository Port
    │   ├── application/                 # SchedulesService (CRUD, BR-05, chặn quá khứ), DTOs
    │   ├── infrastructure/              # ScheduleOrmEntity, TypeOrmScheduleRepository Adapter
    │   ├── presentation/                # SchedulesController (/api/v1/schedules), Swagger DTOs
    │   └── schedules.module.ts
    ├── bookings/                        # Phân hệ Quản lý Đặt lịch & Đặt chỗ (Phase 6: Giữ chỗ BR-02, tính phí hủy BR-03, cascade Users/Schedules)
    │   ├── domain/                      # Booking Entity, BookingStatus & CancelledByRole Enums, BookingRepository Port
    │   ├── application/                 # BookingsService (tạo booking, duyệt, từ chối, hủy & tính phí), DTOs
    │   ├── infrastructure/              # BookingOrmEntity, TypeOrmBookingRepository Adapter
    │   ├── presentation/                # BookingsController (/api/v1/bookings), Swagger DTOs
    │   └── bookings.module.ts
    ├── reports/                         # Phân hệ Báo cáo & Thống kê Doanh thu (Phase 7: Báo cáo trạng thái booking & doanh thu 12 tháng)
    │   ├── domain/                      # Domain Types (BookingStatusFilter, MonthlyRevenueRawItem), ReportRepository Port
    │   ├── application/                 # ReportsService (chuẩn hóa tỷ lệ %, lấp đầy 12 tháng), DTOs
    │   ├── infrastructure/              # TypeOrmReportRepository Adapter (QueryBuilder tối ưu COUNT, SUM)
    │   ├── presentation/                # ReportsController (/api/v1/reports), Swagger DTOs
    │   └── reports.module.ts
    └── <feature_name>/                  # Các phân hệ tính năng tiếp theo
        ├── domain/                      # 1. Lõi nghiệp vụ (Domain Layer)
        │   ├── entities/                # Pure Domain Entities (không phụ thuộc TypeORM/NestJS)
        │   ├── value-objects/           # Giá trị bất biến (Money, Email, TimeRange)
        │   ├── repositories/            # Repository Interfaces (Ports)
        │   └── exceptions/              # Lỗi nghiệp vụ chuyên biệt
        │
        ├── application/                 # 2. Logic ứng dụng (Application Layer)
        │   ├── use-cases/               # Use cases / Commands / Queries cụ thể
        │   ├── dto/                     # Application DTOs (Request / Response DTOs)
        │   └── ports/                   # External service interfaces (Email, Payment)
        │
        ├── infrastructure/              # 3. Hạ tầng & Cơ sở dữ liệu (Infrastructure Layer)
        │   ├── persistence/
        │   │   ├── entities/            # TypeORM Entity Schemas (ORM Entities)
        │   │   ├── mappers/             # Mapper chuyển đổi ORM Entity <-> Domain Entity
        │   │   └── repositories/        # TypeORM Repository Implementations (Adapters)
        │   └── adapters/                # External service implementations
        │
        ├── presentation/                # 4. Giao tiếp bên ngoài (Presentation Layer)
        │   ├── controllers/             # NestJS Controllers
        │   ├── dto/                     # Request validation DTOs (class-validator)
        │   └── presenters/              # Response view-models / Swagger schemas
        │
        └── <feature_name>.module.ts     # NestJS Module wiring dependencies
```

### Nguyên tắc phụ thuộc (Dependency Rule) & Liên kết thực thể tinh gọn
- `Domain` không phụ thuộc bất kỳ layer nào khác, không chứa decorator của TypeORM hay NestJS.
- `Application` chỉ phụ thuộc `Domain`.
- `Infrastructure` và `Presentation` phụ thuộc `Application` và `Domain`.
- Giao tiếp giữa `Application` và `Infrastructure` thông qua Repository Interfaces (Dependency Inversion).
- **Tái sử dụng Domain Entity giữa các Module (Tránh Over-engineering)**:
  - Cho phép sử dụng xen lẫn (reuse) các Pure Domain Entity giữa các module chức năng (ví dụ: `Provider` chứa `services?: Service[]`, `Service` chứa `provider?: Provider`).
  - Tuyệt đối tránh việc nhân bản (duplicate) hoặc tạo lại entity/interface phụ ở mỗi module làm tăng độ phức tạp không cần thiết.
  - Khi cần ánh xạ quan hệ lồng nhau từ TypeORM Entity sang Domain Entity, xử lý trực tiếp tại Repository Adapter bằng `convertToDomainList` hoặc `convertToDomain` (thay vì viết mapper cồng kềnh).

---

## 3. Quy định về Global API Prefix & Chuẩn hóa lỗi

1. **Global Prefix**:
   - `src/main.ts` đã thiết lập tiền tố toàn cục `app.setGlobalPrefix('api/v1')`.
   - **Ràng buộc**: Khi viết Controller mới, chỉ khai báo `@Controller('users')`, `@Controller('auth')`... **CẤM TUYỆT ĐỐI** thêm tiền tố `api/v1/` vào decorator `@Controller()`.
   - Swagger UI được mount tại `/api/docs`.
2. **Global ValidationPipe**:
   - Mọi DTO tầng Presentation cần được validate đầy đủ bằng `class-validator` decorators (`@IsString()`, `@IsEmail()`, `@IsNotEmpty()`, v.v.) và khai báo Swagger `@ApiProperty()`.
3. **Chuẩn hóa phản hồi lỗi (Global HttpExceptionFilter)**:
   - Toàn bộ ngoại lệ HTTP đều được chuẩn hóa theo format JSON:
     ```json
     {
       "statusCode": 400,
       "message": "Validation failed",
       "error": "Bad Request",
       "timestamp": "2026-11-25T07:00:00.000Z",
       "path": "/api/v1/..."
     }
     ```
   - Agent cần sử dụng các Exception tiêu chuẩn của NestJS (`BadRequestException`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ConflictException`, `InternalServerErrorException`).

---

## 4. Quy định về Authentication (`@nestjs/authentication`)

- Sử dụng package official `@nestjs/authentication`.
- Tách biệt logic xác thực (Auth Use Cases) tại `modules/auth/application/use-cases/`.
- Bảo vệ các endpoint bằng Guards và Decorators tại `common/presentation/` hoặc `@nestjs/authorization` (`@Can`).
- **Cơ chế chặn mặc định & Decorator `@Public()`**:
  - Mặc định `@nestjs/authentication` sẽ chặn mọi request không kèm Bearer token (trả về `401 Unauthorized`).
  - Do đó, bất kỳ endpoint công khai nào (Public Endpoint - ví dụ: `GET /api/v1/health`, `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET /api/v1/services`, `GET /api/v1/services/:id`) **bắt buộc phải gắn decorator `@Public()`** được import từ `@nestjs/authentication`.

---

## 5. Quy định về Database, TypeORM & Migrations

- Mọi entity database đều ánh xạ chuẩn xác với PostgreSQL 16-alpine.
- DataSource cấu hình cho TypeORM CLI: `src/common/infrastructure/database/data-source.ts`.
- Thư mục lưu trữ migrations: `src/common/infrastructure/database/migrations/`.
- **Lệnh quản lý Migration**:
  - `pnpm migration:generate src/common/infrastructure/database/migrations/<TenMigration>`
  - `pnpm migration:create src/common/infrastructure/database/migrations/<TenMigration>`
  - `pnpm migration:run`
  - `pnpm migration:revert`
  - `pnpm migration:show`
- **An toàn dữ liệu**: Tuyệt đối **không** dùng `synchronize: true` trong môi trường production.
- Luôn kiểm tra và xin phép Developer trước khi chạy sinh migration mới.

---

## 6. Lệnh kiểm tra bắt buộc (Verification Commands)

Trước khi bàn giao code, Agent phải chạy và đảm bảo vượt qua toàn bộ các lệnh sau:
```bash
pnpm lint        # Kiểm tra linter oxlint (type-aware)
pnpm build       # Biên dịch TypeScript 100% không lỗi
pnpm test:cov    # Chạy unit tests và kiểm tra coverage >= 60%
pnpm test:e2e    # Chạy kiểm thử End-to-End
```

---

## 7. Tài liệu tham chiếu & Lộ trình phát triển

- **Lộ trình phát triển 8 giai đoạn**: [docs/plans/backend_development_plan.md](../docs/plans/backend_development_plan.md) (Hiện tại đã hoàn thành 100% toàn bộ các giai đoạn từ Phase 0 đến Phase 8: Hạ tầng chung, Users, Auth & RBAC, Providers, Services, Schedules, Bookings, Reports, Cascade Deletion BR-04, DEV Seed Data và E2E Testing).
- **Tiêu chuẩn kiến trúc chi tiết**: [.agents/context/02-backend-architecture-and-standards.md](../.agents/context/02-backend-architecture-and-standards.md).
- **Quy trình Git & AI Guardrails**: [.agents/context/01-workflow-and-ai-rules.md](../.agents/context/01-workflow-and-ai-rules.md).
