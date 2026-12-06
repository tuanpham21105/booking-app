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

Cấu trúc chuẩn mỗi module:
```
<module>/
├── domain/                  # Pure Entities, Enums, Repository Ports
├── application/             # Services / Use Cases, Application DTOs
├── infrastructure/          # TypeORM Entities & Repository Adapters
├── presentation/            # Controllers, Request/Response DTOs (Swagger + class-validator)
└── <module>.module.ts
```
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

- Sử dụng package official `@nestjs/authentication` và `@nestjs/authorization`.
- Tách biệt logic xác thực tại `modules/auth/application/services/` (`auth.service.ts`, `jwt.service.ts`).
- Bảo vệ các endpoint bằng `@Can(...)` từ `@nestjs/authorization` và `RolePolicy` tại `common/`.
- **Cơ chế chặn mặc định & Decorator `@Public()` / `@Authenticate({ optional: true })`**:
  - Mặc định `@nestjs/authentication` sẽ chặn mọi request không kèm Bearer token (trả về `401 Unauthorized`).
  - Các endpoint công khai không cần nhận diện user (ví dụ: `GET /api/v1/health`, `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET /api/v1/providers`, `GET /api/v1/services`) gắn `@Public()` từ `@nestjs/authentication`.
  - Các endpoint công khai cần lọc dữ liệu theo user nếu có token (ví dụ: `GET /api/v1/schedules`, `GET /api/v1/schedules/timeline`, `GET /api/v1/schedules/:id` theo BR-06) dùng `@Authenticate({ optional: true })` kết hợp `@Can.Anyone()`.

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
