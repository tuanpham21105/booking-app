# Booking App - Frontend Client

Phân hệ giao diện người dùng (Frontend Client) cho hệ thống **Booking App** (Hệ thống Đặt lịch Dịch vụ), được xây dựng trên nền tảng **React 19**, **Vite 8**, **TypeScript**, và **Tailwind CSS + shadcn/ui** theo kiến trúc **Feature-Based (Chuẩn Bulletproof React)**.

---

## 1. Công nghệ sử dụng (Tech Stack)

- **Core Framework**: [React 19](https://react.dev/) + [Vite 8](https://vite.dev/) + TypeScript
- **Package Manager**: `npm`
- **Routing**: [React Router v7](https://reactrouter.com/) với Route Guards (`AuthGuard`, `RoleGuard`, `PublicOnlyRoute`)
- **UI Components**: **[shadcn/ui](https://ui.shadcn.com/)** (dựa trên `@base-ui/react` và Tailwind CSS v4)
- **Styling & Icons**: Tailwind CSS v4, Lucide React (`lucide-react`), `sonner` (Toast), `react-datepicker`
- **Data Fetching & State**: Axios (`axios`) kết hợp React Context (`AuthContext`, `RightSidebarContext`, `ConfirmModalContext`) và Custom Hooks
- **HTTP Client & Auth**: Axios (`axios`) kèm JWT Request/Response Interceptor (tự động refresh token qua Cookie)
- **Linter & Build**: ESLint (`npm run lint`), TypeScript + Vite (`npm run build`)

---

## 2. Kiến trúc Feature-Based (Bổ dọc theo tính năng)

Mã nguồn frontend được tổ chức đồng bộ với tư duy Clean Architecture bổ dọc của Backend: Mỗi tính năng nghiệp vụ được đóng gói độc lập trong một thư mục tại `src/features/`.

```
frontend/src/
├── components/
│   ├── ui/              # Primitives từ shadcn/ui (@base-ui/react)
│   └── shared/          # MainLayout, AuthLayout, RightSidebar, ConfirmModal, AsyncCombobox, DateInput, LoadingOverlay
├── config/              # Biến môi trường (env.ts)
├── features/            # 7 feature slices: auth, users, providers, services, schedules, bookings, reports
├── hooks/               # Custom hooks dùng chung
├── lib/                 # Axios instance (JWT/Refresh Interceptor, extractErrorMessage), cookies, cn()
├── routes/              # AppRouter, Guards (AuthGuard, RoleGuard, PublicOnlyRoute) & trang 403/404
└── types/               # Kiểu dữ liệu dùng chung (ApiError, PaginationMeta, PaginatedResponse)
```

---

## 3. Các phân hệ người dùng & Luồng nghiệp vụ chính

### 3.1. Khách hàng (CUSTOMER)
- **Khám phá dịch vụ**: Tìm kiếm dịch vụ theo tên, lọc theo nhà cung cấp, xem chi tiết dịch vụ và lịch còn trống.
- **Đặt lịch theo thời gian thực**: Chọn khung giờ (Time Slot) khả dụng trên biểu đồ Lịch dịch vụ hoặc chi tiết dịch vụ; hệ thống kiểm soát chống đặt vượt quá số chỗ (anti-overbooking).
- **Quản lý lịch sử đặt chỗ**: Xem trạng thái booking (`PENDING` - Chờ xử lý, `CONFIRMED` - Đã xác nhận, `REJECTED` - Bị từ chối, `CANCELLED` - Đã hủy).
- **Hủy lịch linh hoạt**: Xem trước mức phí hủy ước tính 10% (theo BR-03) trước khi xác nhận hủy booking đã xác nhận.

### 3.2. Nhân viên & Quản trị viên (STAFF / ADMIN)
- **Quản lý dịch vụ & khung giờ**: Tạo, chỉnh sửa thông tin dịch vụ, nhà cung cấp và cấu hình sức chứa/slot.
- **Xử lý booking**: Duyệt, từ chối hoặc hủy yêu cầu đặt chỗ từ khách hàng.
- **Báo cáo & Thống kê**: Biểu đồ thống kê số lượng booking theo trạng thái và doanh thu theo tháng.
- **Quản trị người dùng (Admin)**: Quản lý danh sách tài khoản và phân quyền vai trò.

---

## 4. Yêu cầu môi trường & Cài đặt (Prerequisites & Setup)

### Yêu cầu tiên quyết
- **Node.js**: phiên bản `>= 20.x` hoặc `>= 22.x`
- **npm**: phiên bản `>= 10.x`

### Cài đặt dependencies
Di chuyển vào thư mục `frontend/` và chạy lệnh:

```bash
npm install
```

### Cấu hình biến môi trường
Tạo file `.env` từ file mẫu `.env.example`:

```bash
cp .env.example .env
```

Các biến môi trường cơ bản:
- `VITE_API_URL`: URL gốc của Backend (mặc định: `http://localhost:3000`)
- `VITE_API_PREFIX`: Tiền tố API Backend (mặc định: `/api/v1`)
  *(Hệ thống cũng hỗ trợ fallback `VITE_API_BASE_URL` trong `src/config/env.ts`)*

---

## 5. Các lệnh thực thi (Available Scripts)

```bash
# Khởi chạy máy chủ phát triển Vite (hot reload tại http://localhost:5173)
npm run dev

# Biên dịch dự án sang mã nguồn tối ưu production (dist/)
npm run build

# Xem trước bản build production trên local
npm run preview

# Kiểm tra cú pháp và quy chuẩn code với ESLint
npm run lint
```

---

## 6. Quy chuẩn giao diện & Trải nghiệm người dùng (UI/UX)

- **Right Sidebar Pattern**: Mọi giao diện xem chi tiết, thêm mới, chỉnh sửa và các nút thao tác trên bản ghi được mở trong ngăn kéo bên phải (`RightSidebar`) hỗ trợ lịch sử nhiều lớp.
- **Trạng thái tải dữ liệu**: Sử dụng `Skeleton` loader hoặc `LoadingOverlay` khi truy vấn dữ liệu và kiểm tra phiên xác thực.
- **Xác nhận hành động quan trọng**: Hiển thị `ConfirmModal` trước khi thực hiện các hành động phá hủy/nguy hiểm (Hủy booking kèm ước tính phí hủy BR-03, Xóa dữ liệu kèm cảnh báo Cascade BR-04).
- **Thông báo phản hồi (Feedback)**: Hiển thị Toast thông báo (`sonner`) khi thực hiện thành công hoặc gặp lỗi.
- **Biểu đồ Lịch dịch vụ (Gantt Chart)**: Hiển thị lịch hẹn đa ngày (`ScheduleGanttChart`) dùng API `GET /api/v1/schedules/timeline` với cơ chế tải 2 chiều (`10` dịch vụ/trang × cửa sổ `10` ngày) và lọc hiển thị booking theo vai trò (BR-06).
- **Thiết kế thích ứng (Responsive)**: Tương thích hoàn chỉnh trên Mobile, Tablet và Desktop.

---

## 7. Hướng dẫn dành cho AI Agent & Developer

- Phân hệ Frontend **không yêu cầu viết unit test hay E2E test tự động**; chỉ cần đảm bảo pass `npm run lint` và `npm run build`.
- Trước khi thực hiện thay đổi, vui lòng đọc kỹ:
  - [Root AGENTS.md](../AGENTS.md) - Ranh giới an toàn và quy tắc phát triển tổng thể.
  - [Frontend AGENTS.md](./AGENTS.md) - Quy chuẩn chi tiết cho Frontend.
  - [.agents/context/01-workflow-and-ai-rules.md](../.agents/context/01-workflow-and-ai-rules.md) - Quy trình Git và mẫu khai báo AI Attribution.
  - [.agents/context/03-frontend-architecture-and-standards.md](../.agents/context/03-frontend-architecture-and-standards.md) - Tiêu chuẩn kiến trúc và UI/UX Frontend.
