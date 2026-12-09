# Booking App (Hệ thống Đặt lịch Dịch vụ)

> **Lưu ý**: Đây là tài liệu mô tả tổng quan và hướng dẫn triển khai dự án. Xem mục [5. Hướng dẫn khởi chạy hệ thống (Deployment & Local Guide)](#5-hướng-dẫn-khởi-chạy-hệ-thống-deployment--local-guide) để bắt đầu nhanh với `docker compose up -d --build`.

---

## 1. Tổng quan dự án (Project Overview)

**Booking App** là nền tảng quản lý và đặt lịch dịch vụ trực tuyến, phục vụ nhu cầu đặt chỗ của khách hàng và công tác vận hành của đội ngũ nhân viên/quản trị viên:

- **Khách hàng (CUSTOMER)**:
  - Khám phá, tìm kiếm và lọc danh sách dịch vụ theo nhu cầu.
  - Chọn khung giờ (Time Slot) khả dụng và đặt lịch theo thời gian thực (hệ thống kiểm soát sức chứa, ngăn chặn tình trạng đặt vượt quá số chỗ - anti-overbooking).
  - Quản lý lịch sử đặt chỗ cá nhân và thực hiện hủy lịch theo chính sách phí hủy linh hoạt.
- **Nhân viên (STAFF)**:
  - Quản lý thông tin dịch vụ, nhà cung cấp và cấu hình khung giờ / sức chứa phục vụ.
  - Tiếp nhận và xử lý các yêu cầu đặt chỗ (xác nhận, từ chối hoặc hủy).
  - Theo dõi báo cáo thống kê trực quan (số lượng booking theo trạng thái, doanh thu theo tháng).
- **Quản trị viên (ADMIN)**:
  - Quản trị toàn bộ tài khoản người dùng, phân quyền hệ thống (Role-Based Access Control).

---

## 2. Công nghệ sử dụng (Technology Stack)

Dự án được chia tách thành hai phân hệ độc lập (Backend và Frontend) với ngăn xếp công nghệ hiện đại:

### 2.1. Backend
- **Framework**: [NestJS](https://nestjs.com/) v12 (TypeScript)
- **Cơ sở dữ liệu**: **PostgreSQL 16-alpine**
- **ORM / Data Access**: **TypeORM** (`@nestjs/typeorm`)
- **Authentication**: **`@nestjs/authentication`** và **`@nestjs/authorization`** kết hợp JWT (Access/Refresh Token Rotation) và RBAC
- **Data Validation & Docs**: `class-validator`, `class-transformer`, `@nestjs/swagger`
- **Kiểm thử & Linter**: Jest (độ phủ kiểm thử Service $\ge 60\%$), Oxlint
- **Package Manager**: `pnpm`

### 2.2. Frontend
- **Framework**: [React 19](https://react.dev/) + [Vite 8](https://vite.dev/) (TypeScript)
- **Routing**: [React Router v7](https://reactrouter.com/) với Route Guards (`AuthGuard`, `RoleGuard`, `PublicOnlyRoute`)
- **UI Components**: **[shadcn/ui](https://ui.shadcn.com/)** (dựa trên `@base-ui/react`)
- **Giao diện & Styling**: Tailwind CSS v4, Lucide React (Icons), `sonner` (Toast), `react-datepicker`
- **Data Fetching & State**: Axios (`axios`) kết hợp React Context & Custom Hooks (hỗ trợ tự động refresh JWT qua Cookie)
- **Kiểm tra chất lượng**: ESLint (`npm run lint`) và TypeScript/Vite build (`npm run build`)
- **Package Manager**: `npm`

### 2.3. DevOps & Quy trình phát triển
- **Containerization**: Docker & Docker Compose (cho PostgreSQL 16 và toàn bộ môi trường ứng dụng)
- **AI Agent Integration**: Hệ thống tài liệu chỉ dẫn và ranh giới an toàn cho AI Coding Assistant ([AGENTS.md](AGENTS.md), [.agents/context/](.agents/context/))

---

## 3. Cấu trúc tổng thể dự án (Project Structure)

```
booking-app/
├── .agents/                 # Ngữ cảnh (context/) và kỹ năng (skills/) cho AI Agent
├── backend/                 # API Server (NestJS 12 + TypeORM + PostgreSQL 16)
│   ├── seeds/               # Dữ liệu mẫu JSON (tự nạp khi NODE_ENV=development)
│   ├── src/common/          # Shared kernel (config, database, migrations, seeds, filters, utils)
│   ├── src/modules/         # 8 module: health, users, auth, providers, services, schedules, bookings, reports
│   ├── test/                # Jest E2E tests
│   └── Dockerfile           # Multi-stage build độc lập cho Backend
├── frontend/                # Web Client (React 19 + Vite 8 + Tailwind v4 + shadcn/ui)
│   ├── src/                 # components/, config/, features/ (7 slices), hooks/, lib/, routes/, types/
│   └── Dockerfile           # Build độc lập & phục vụ bản build bằng Node/Vite preview
├── docs/                    # Đặc tả nghiệp vụ, API contract, DBML, plans, wireframes, PR reports
├── .env.example             # Biến môi trường mẫu cho Docker Compose
├── docker-compose.yml       # Cấu hình đóng gói & khởi chạy độc lập PostgreSQL 16, Backend và Frontend
├── AGENTS.md                # Quy tắc an toàn & hướng dẫn gốc cho AI Agent
└── README.md                # Tài liệu tổng quan dự án
```

> Xem chi tiết kiến trúc từng phân hệ tại [backend/README.md](backend/README.md) và [frontend/README.md](frontend/README.md).

---

## 4. Định hướng kiến trúc phần mềm

1. **Backend - Clean Architecture bổ dọc (Vertical Slice)**:
   - Thay vì chia lớp ngang toàn hệ thống, mã nguồn được chia theo từng module nghiệp vụ độc lập.
   - Mỗi module tự đóng gói 4 tầng rõ ràng: `domain` (nghiệp vụ thuần túy), `application` (use cases), `infrastructure` (kết nối TypeORM và cơ sở dữ liệu), `presentation` (REST controllers và Swagger).
2. **Frontend - Feature-Based Architecture (Chuẩn Bulletproof React)**:
   - Các tài nguyên liên quan đến từng tính năng (giao diện, hooks gọi API, kiểu dữ liệu) được quy tụ về một thư mục trong `features/`, đảm bảo tính đồng bộ tư duy với backend và dễ mở rộng khi dự án lớn dần.

---

## 5. Hướng dẫn khởi chạy hệ thống (Deployment & Local Guide)

Dự án cung cấp cấu hình [docker-compose.yml](docker-compose.yml) cùng hai `Dockerfile` ([backend/Dockerfile](backend/Dockerfile) và [frontend/Dockerfile](frontend/Dockerfile)) để đóng gói và khởi chạy độc lập hoàn toàn **PostgreSQL 16-alpine**, **Backend (NestJS 12)** và **Frontend (React 19 + Vite 8)** trên `node:20-alpine`, không phụ thuộc vào `node_modules` hay bản build trên máy host.

### 5.1. Yêu cầu hệ thống (Prerequisites)
- [Docker Engine](https://docs.docker.com/engine/install/) phiên bản $\ge 20.10$ hoặc [Docker Desktop](https://www.docker.com/products/docker-desktop/).
- [Docker Compose](https://docs.docker.com/compose/) phiên bản v2 trở lên (lệnh `docker compose`).
- *(Tùy chọn khi phát triển/chạy kiểm thử trên host)*: Node.js 20+, `pnpm` (backend), `npm` (frontend).

### 5.2. Chuẩn bị biến môi trường (Environment Configuration)
Có thể chạy ngay bằng giá trị mặc định trong `docker-compose.yml`, hoặc sao chép file mẫu [.env.example](.env.example) để tùy chỉnh:

```bash
cp .env.example .env
```

> [!IMPORTANT]
> **Ranh giới an toàn**: Tuyệt đối **KHÔNG** commit các file `.env` hoặc file chứa secret lên Git repository. File `.gitignore` ở root và các phân hệ đã được cấu hình tự động loại trừ các file này.

Bảng các biến môi trường cấu hình cơ bản:
| Biến môi trường | Giá trị mặc định | Giải thích |
| :--- | :--- | :--- |
| `POSTGRES_USER` | `postgres` | Tên người dùng quản trị PostgreSQL |
| `POSTGRES_PASSWORD` | `postgres` | Mật khẩu truy cập PostgreSQL |
| `POSTGRES_DB` | `booking_db` | Tên cơ sở dữ liệu cho dự án |
| `POSTGRES_PORT` | `5432` | Cổng map ra máy host của PostgreSQL |
| `NODE_ENV` | `production` | Mặc định `production` (chỉ seed Admin); đặt `development` nếu muốn nạp thêm demo data |
| `BACKEND_PORT` | `3000` | Cổng map ra host của Backend API |
| `CORS_ORIGIN` | `http://localhost:5173` | Danh sách origin được phép gọi API (phân tách bằng dấu phẩy) |
| `INITIAL_ADMIN_NAME` | `System Admin` | Họ tên tài khoản Quản trị viên khởi tạo |
| `INITIAL_ADMIN_EMAIL` | `admin@bookingapp.com` | Địa chỉ email của tài khoản Admin duy nhất |
| `INITIAL_ADMIN_PASSWORD` | `AdminPassword123@` | Mật khẩu tài khoản Admin khởi tạo |
| `JWT_SECRET` | `booking-app-jwt-secret-key-...` | Khóa bí mật ký JWT Access/Refresh Token |
| `JWT_EXPIRES_IN` | `15m` | Thời gian sống của Access Token |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Thời gian sống của Refresh Token |
| `FRONTEND_PORT` | `5173` | Cổng truy cập Web UI của Frontend |
| `VITE_API_URL` | `http://localhost:3000` | URL gốc Backend mà Frontend gọi từ trình duyệt |
| `VITE_API_PREFIX` | `/api/v1` | Tiền tố API Backend mà Frontend nối sau `VITE_API_URL` |
| `CANCELLATION_FEE_RATIO` | `0.1` | Tỷ lệ phí hủy khi khách hàng tự hủy booking đã CONFIRMED (mặc định 0.1 = 10%) |

### 5.3. Khởi chạy toàn bộ hệ thống bằng Docker Compose

Các container được đóng gói độc lập hoàn toàn (không bind-mount thư mục mã nguồn hay `node_modules` từ host):
- **Backend**: Tự động chạy `typeorm migration:run` trước khi khởi động `node dist/main` và tích hợp `healthcheck` tại `/api/v1/health`.
- **Frontend**: Build tĩnh tối ưu bằng `npm run build` trong image `node:20-alpine` và phục vụ trực tiếp qua `vite preview`.

#### Khởi chạy ngay (Build image độc lập và chạy nền)
```bash
docker compose up -d --build
```

#### Theo dõi trạng thái & Logs:
- **Kiểm tra trạng thái các container**:
  ```bash
  docker compose ps
  ```
- **Xem toàn bộ log thời gian thực**:
  ```bash
  docker compose logs -f
  ```
- **Xem log riêng cho từng service**:
  ```bash
  docker compose logs -f backend
  docker compose logs -f frontend
  docker compose logs -f postgres
  ```

#### Địa chỉ truy cập các dịch vụ:
- **Frontend App**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:3000/api/v1](http://localhost:3000/api/v1)
- **Swagger UI**: [http://localhost:3000/api/docs](http://localhost:3000/api/docs) (Tài liệu OpenAPI tương tác trực tiếp)
- **Health Check**: [http://localhost:3000/api/v1/health](http://localhost:3000/api/v1/health)
- **PostgreSQL Database**: `localhost:5432` (user: `postgres`, password: `postgres`, database: `booking_db`)

### 5.4. Các lệnh quản trị thường dùng
- **Dừng toàn bộ hệ thống**:
  ```bash
  docker compose down
  ```
- **Dừng hệ thống và xóa toàn bộ dữ liệu database (Reset Database Volume)**:
  ```bash
  docker compose down -v
  ```
- **Build lại khi cập nhật mã nguồn**:
  ```bash
  docker compose up -d --build
  # Hoặc build riêng từng service:
  docker compose up -d --build backend
  docker compose up -d --build frontend
  ```

### 5.5. Phát triển & Kiểm thử trên máy host (Local Development)
Khi phát triển code hoặc chạy bộ lệnh lint/test trên máy host, có thể bật riêng PostgreSQL bằng Docker Compose:
1. **Khởi động riêng PostgreSQL 16-alpine**:
   ```bash
   docker compose up -d postgres
   ```
2. **Backend trên máy host (Terminal 1)**:
   ```bash
   cd backend
   cp .env.example .env   # Chỉnh sửa nếu cần
   pnpm install
   pnpm run migration:run # Chạy migration lần đầu hoặc khi có schema mới
   pnpm run start:dev     # Hoặc pnpm run lint / pnpm run test:cov / pnpm run test:e2e
   ```
3. **Frontend trên máy host (Terminal 2)**:
   ```bash
   cd frontend
   cp .env.example .env   # Chỉnh sửa nếu cần
   npm install
   npm run dev            # Hoặc npm run lint / npm run build
   ```

### 5.6. Dữ liệu mẫu (Seed Data) & Hướng dẫn tùy chỉnh

- **Tài khoản Admin duy nhất (BR-01)**: Luôn tự động khởi tạo trong mọi `NODE_ENV` từ biến `INITIAL_ADMIN_*`.
- **Dữ liệu demo mẫu (`NODE_ENV=development`)**: Khi đặt `NODE_ENV=development` (trong `.env` hoặc khi chạy local), `SeedsModule` sẽ tự nạp dữ liệu từ [backend/seeds/](backend/seeds/):
  - **[backend/seeds/users.json](backend/seeds/users.json)**: Tài khoản mẫu `STAFF` và `CUSTOMER` (mật khẩu chung: `Password123@`).
  - **[backend/seeds/providers.json](backend/seeds/providers.json)**, **[backend/seeds/services.json](backend/seeds/services.json)**, **[backend/seeds/schedules.json](backend/seeds/schedules.json)**, **[backend/seeds/bookings.json](backend/seeds/bookings.json)**.

#### Quy tắc nạp & làm mới:
1. Bảng `users`: Chỉ nạp người dùng mẫu khi bảng chỉ có duy nhất tài khoản Admin (`count <= 1`).
2. Các bảng `providers`, `services`, `schedules`, `bookings`: Chỉ nạp khi bảng đang trống (`count === 0`).
3. Để nạp lại dữ liệu demo từ đầu với Docker Compose (khi đang bật `NODE_ENV=development`):
   ```bash
   docker compose down -v
   docker compose up -d --build
   ```



