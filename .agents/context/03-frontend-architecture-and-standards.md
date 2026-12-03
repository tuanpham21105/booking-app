# Tiêu chuẩn Kiến trúc & Hướng dẫn Phát triển Frontend (Frontend Architecture & Standards)

Tài liệu này xác lập các tiêu chuẩn kỹ thuật, cấu trúc mã nguồn, quy chuẩn giao tiếp API, định tuyến phân quyền và mô hình giao diện dành cho AI Agent và Developer khi phát triển hoặc bảo trì phân hệ **Frontend** (React 19 + TypeScript + Vite 8 + Tailwind CSS + shadcn/ui).

---

## 1. Công nghệ & Thư viện quy chuẩn

- **Core Framework**: React 19 + TypeScript + Vite 8 (`npm`)
- **Routing**: React Router v7 (`react-router-dom`)
- **UI Components & Styling**:
  - Tailwind CSS v4 (`@tailwindcss/vite`, `tw-animate-css`)
  - **shadcn/ui** (sử dụng primitives từ `@base-ui/react`)
  - Icons: `lucide-react`
  - Notifications (Toast): `sonner`
  - Date Picker: `react-datepicker` (bọc qua `DateInput` dùng chung)
- **HTTP Client & Auth Storage**:
  - `axios` kèm JWT Request/Response Interceptor (tự động làm mới Access Token qua Refresh Token)
  - Lưu trữ `access_token` và `refresh_token` bằng Cookies (`frontend/src/lib/cookies.ts`)
- **Quản lý trạng thái & Data Fetching**: React Context (`AuthContext`, `RightSidebarContext`, `ConfirmModalContext`) kết hợp React Custom Hooks (`useState`, `useEffect`, `useCallback`) — tinh gọn, không dùng thư viện cache cồng kềnh.
- **Linter & Build**: ESLint (`npm run lint`), TypeScript + Vite (`npm run build`).

---

## 2. Kiến trúc Feature-Based (Bổ dọc theo tính năng)

Mã nguồn tại `frontend/src/` được tổ chức đồng bộ theo tư duy Vertical Slice của Backend:

```
frontend/src/
├── assets/                    # Hình ảnh, logo, tài nguyên tĩnh
├── components/
│   ├── ui/                    # UI primitives do shadcn sinh ra (button, card, combobox, dialog, input, select, skeleton, sonner, table, tabs, textarea)
│   └── shared/                # Layout và component dùng chung toàn app
│       ├── MainLayout.tsx     # Navbar theo vai trò, tích hợp RightSidebar & ConfirmModal provider
│       ├── AuthLayout.tsx     # Layout riêng cho màn hình đăng nhập/đăng ký
│       ├── RightSidebar.tsx   # Drawer bên phải (hỗ trợ stack điều hướng nhiều lớp)
│       ├── ConfirmModal.tsx   # Modal xác nhận hành động phá hủy/quan trọng
│       ├── AsyncCombobox.tsx  # Combobox tìm kiếm bất đồng bộ (chọn Provider, Service...)
│       ├── DateInput.tsx      # Bộ chọn ngày chuẩn hóa với react-datepicker
│       └── LoadingOverlay.tsx # Màn hình chờ khi kiểm tra phiên/quyền
├── config/
│   └── env.ts                 # Đọc và chuẩn hóa VITE_API_URL, VITE_API_PREFIX (fallback VITE_API_BASE_URL)
├── features/                  # 7 lát cắt tính năng độc lập
│   ├── auth/                  # Đăng nhập, Đăng ký, Hồ sơ cá nhân, AuthContext
│   ├── users/                 # Quản trị tài khoản người dùng (Admin)
│   ├── providers/             # Quản lý Nhà cung cấp (Public/Staff/Admin)
│   ├── services/              # Danh mục & Khám phá Dịch vụ (Public/Staff/Admin)
│   ├── schedules/             # Lịch dịch vụ, Chỗ trống & Biểu đồ Gantt đa ngày
│   ├── bookings/              # Đặt chỗ, Lịch sử, Xác nhận/Từ chối/Hủy (BR-02, BR-03)
│   └── reports/               # Báo cáo theo trạng thái & Doanh thu 12 tháng (Staff/Admin)
├── lib/
│   ├── axios.ts               # Axios instance, Cookie token helpers, Auto Refresh Token, extractErrorMessage
│   ├── cookies.ts             # Tiện ích đọc/ghi/xóa cookie
│   └── utils.ts               # Hàm cn() ghép class Tailwind
├── routes/
│   ├── AppRouter.tsx          # Khai báo toàn bộ route và phân quyền
│   ├── guards.tsx             # AuthGuard, RoleGuard, PublicOnlyRoute
│   └── PlaceholderPage.tsx    # Trang 403 Forbidden và 404 Not Found
└── types/
    └── api.ts                 # ApiError, PaginationMeta, PaginatedResponse<T>
```

Mỗi thư mục trong `features/<feature_name>/` tự đóng gói theo cấu trúc chuẩn:
- `api/`: Các hàm gọi endpoint REST tương ứng qua `apiClient`.
- `components/`: Form, Sidebar chi tiết, Tab hoặc biểu đồ đặc thù của tính năng.
- `hooks/`: Custom hook quản lý state danh sách, phân trang, filter và thao tác CRUD.
- `pages/`: Trang cấp route (ví dụ `ServicesPage.tsx`, `BookingsPage.tsx`).
- `types/`: Kiểu dữ liệu TypeScript cho request/response và domain UI.
- `utils/` *(tùy chọn)*: Các hàm xử lý nghiệp vụ hiển thị đặc thù (như `booking.utils.ts`, `schedule-date.utils.ts`).

---

## 3. Giao tiếp API, Xác thực & Phân quyền (RBAC)

### 3.1. Cấu hình biến môi trường (`frontend/src/config/env.ts`)
- `VITE_API_URL`: URL gốc của Backend (mặc định `http://localhost:3000`).
- `VITE_API_PREFIX`: Tiền tố API (mặc định `/api/v1`).
- `env.apiBaseUrl`: Tự động ghép chuẩn hóa thành `${VITE_API_URL}${VITE_API_PREFIX}` (ví dụ `http://localhost:3000/api/v1`).

### 3.2. Axios Interceptor & Refresh Token (`frontend/src/lib/axios.ts`)
- **Request Interceptor**: Đọc `access_token` từ cookie và gắn header `Authorization: Bearer <token>`.
- **Response Interceptor**:
  - Khi gặp lỗi `401` trên endpoint không phải `/auth/login`, `/auth/register`, `/auth/refresh`: Tự động gọi `POST /auth/refresh` (dùng chung một `refreshPromise` để tránh gọi trùng lặp khi nhiều request 401 xảy ra đồng thời), lưu cặp token mới và thực thi lại request gốc.
  - Nếu refresh thất bại: Xóa token trong cookie để đưa phiên về trạng thái chưa đăng nhập.
- **Chuẩn hóa thông báo lỗi**: Luôn dùng `extractErrorMessage(error)` để xử lý cả `message` dạng `string` lẫn `string[]` (lỗi validation từ NestJS) trước khi hiển thị `toast.error(...)`.

### 3.3. Định tuyến & Phân quyền (`frontend/src/routes/AppRouter.tsx`, `guards.tsx`)
Hệ thống hỗ trợ 4 nhóm vai trò:
- **Guest (Chưa đăng nhập)**:
  - `PublicOnlyRoute`: `/login`, `/register` (nếu đã đăng nhập sẽ tự điều hướng theo vai trò).
  - Public trong `MainLayout`: `/services`, `/schedules`, `/403`.
- **Customer (`CUSTOMER`)**: Kế thừa quyền Guest + `/profile`, `/bookings` (Lịch sử đặt lịch, tạo/hủy booking).
- **Staff (`STAFF`)**: Kế thừa quyền Customer + `/providers`, `/reports` + quyền quản trị Dịch vụ, Lịch dịch vụ, duyệt/từ chối booking.
- **Admin (`ADMIN`)**: Toàn quyền Staff + `/users` (Quản lý người dùng và phân quyền).

---

## 4. Quy chuẩn Giao diện & Trải nghiệm người dùng (UI/UX Patterns)

1. **Right Sidebar Pattern (`useRightSidebar`)**:
   - Mọi luồng **Xem chi tiết**, **Thêm mới**, **Chỉnh sửa** và **thao tác trên bản ghi** (Sửa, Reset mật khẩu, Duyệt/Từ chối/Hủy booking, Xóa) đều mở trong **RightSidebar** (ngăn kéo bên phải) tích hợp sẵn trong `MainLayout`.
   - Bảng danh sách chỉ hiển thị nút **Xem chi tiết** trên từng dòng, giữ bảng gọn gàng và nhất quán.
   - `RightSidebar` hỗ trợ lịch sử ngăn xếp (`push`, `pop`, `replace`, `close`), cho phép đi từ màn hình chi tiết sang form chỉnh sửa và quay lại mượt mà.
2. **Confirm Modal (`useConfirmModal`)**:
   - Float modal (`ConfirmModal`) chỉ dùng cho bước xác nhận cuối cùng của các hành động phá hủy/nguy hiểm (xóa dữ liệu kèm cảnh báo Cascade BR-04, hủy booking kèm ước tính phí hủy BR-03).
3. **Thông báo & Trạng thái tải**:
   - Sử dụng `toast.success` / `toast.error` (`sonner`) cho phản hồi thao tác.
   - Dùng `Skeleton` khi tải dữ liệu bảng/card và `LoadingOverlay` khi kiểm tra phiên xác thực.

---

## 5. Quy chuẩn Kiểm tra chất lượng (Verification & No-Test Policy)

Theo định hướng của dự án, phân hệ **Frontend không yêu cầu viết unit test hay E2E test tự động**. Trước khi bàn giao thay đổi ở Frontend, chỉ cần đảm bảo vượt qua 2 lệnh kiểm tra tĩnh và biên dịch:

```bash
npm run lint    # Kiểm tra ESLint (0 error, 0 warning)
npm run build   # Kiểm tra kiểu TypeScript (tsc -b) và build Vite production (dist/)
```

---

## 6. Lộ trình triển khai Frontend (Roadmap Reference)

Toàn bộ lộ trình Frontend tại [docs/plans/frontend_development_plan.md](docs/plans/frontend_development_plan.md) đã được hoàn thành:

| Giai đoạn (Phase) | Tên phân hệ | Trạng thái | Trọng tâm triển khai |
| :--- | :--- | :---: | :--- |
| **Phase 0** | Hạ tầng, Shared UI & Feedback System | **Hoàn thành** | Cấu trúc Feature-Based, `env.ts`, `axios.ts` (Cookie + Refresh Token), `RightSidebar`, `ConfirmModal`, `sonner` |
| **Phase 1** | Layout, Routing RBAC & Auth | **Hoàn thành** | `MainLayout`, `AuthLayout`, `AppRouter`, `guards.tsx`, `LoginPage`, `RegisterPage`, `ProfilePage` |
| **Phase 2** | Quản lý Người dùng (`users`) | **Hoàn thành** | Danh sách phân trang, tạo/sửa user, đổi mật khẩu, xóa user (Admin) |
| **Phase 3** | Quản lý Nhà cung cấp (`providers`) | **Hoàn thành** | Danh sách, chi tiết, CRUD nhà cung cấp và `AsyncCombobox` |
| **Phase 4** | Danh mục Dịch vụ (`services`) | **Hoàn thành** | Khám phá/tìm kiếm dịch vụ, xem chi tiết và CRUD dịch vụ |
| **Phase 5** | Lịch hẹn & Chỗ trống (`schedules`) | **Hoàn thành** | Hiển thị `ScheduleGanttChart` đa ngày, CRUD khung giờ & sức chứa |
| **Phase 6** | Đặt chỗ & Vòng đời Booking (`bookings`) | **Hoàn thành** | Đặt lịch theo slot, lọc/xem chi tiết, duyệt/từ chối/hủy kèm tính phí hủy 10% (BR-03) |
| **Phase 7** | Báo cáo & Thống kê (`reports`) | **Hoàn thành** | `StatusReportTab` và `MonthlyRevenueTab` cho Staff/Admin |
| **Phase 8** | Hoàn thiện & Cảnh báo Cascade (BR-04) | **Hoàn thành** | Cảnh báo xóa liên kết ở `ConfirmModal`, hoàn thiện UI/UX và luồng RBAC toàn hệ thống |
