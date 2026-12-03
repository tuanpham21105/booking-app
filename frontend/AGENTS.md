# AGENTS.md - Frontend Guidelines (React 19 + Feature-Based Architecture)

Tài liệu hướng dẫn cụ thể cho AI Agent khi làm việc trong thư mục `frontend/`.

---

## 1. Công nghệ & Thư viện quy chuẩn

- **Framework**: React 19 + TypeScript + Vite 8
- **Package Manager**: `npm`
- **Routing**: React Router v7 (`react-router-dom`)
- **UI Components**: **shadcn/ui** (dựa trên `@base-ui/react` và Tailwind CSS v4)
- **Styling & Icons**: Tailwind CSS v4, Lucide React (`lucide-react`), `sonner` (Toast), `react-datepicker` (DateInput)
- **Data Fetching & State**: Axios (`axios`) kết hợp React Context và Custom Hooks (`useState`, `useEffect`, `useCallback`)
- **HTTP Client & Auth**: Axios (`axios`) với JWT Request/Response Interceptor (tự động refresh token qua Cookie)
- **Linter**: ESLint (`npm run lint`)
- **Build Tool**: TypeScript + Vite (`npm run build`)

---

## 2. Kiến trúc Feature-Based (Bổ dọc theo tính năng - Chuẩn Bulletproof React)

Dự án được tổ chức đồng bộ với tư duy Clean Architecture bổ dọc của Backend: Mỗi tính năng nghiệp vụ được đóng gói độc lập trong một thư mục tại `features/`.

```
frontend/src/
├── assets/              # Hình ảnh, logo, tài nguyên tĩnh
├── components/          # UI Components
│   ├── ui/              # Các component do shadcn sinh ra (button, card, combobox, dialog, input, select, skeleton, sonner, table, tabs, textarea)
│   └── shared/          # Component dùng chung (MainLayout, AuthLayout, RightSidebar, ConfirmModal, AsyncCombobox, DateInput, LoadingOverlay)
├── config/              # Cấu hình biến môi trường (env.ts)
│
├── features/            # 7 lát cắt tính năng độc lập (Feature Slices)
│   ├── auth/            # Xác thực, Đăng ký, Hồ sơ cá nhân & AuthContext
│   ├── users/           # Quản trị Người dùng (Admin)
│   ├── providers/       # Quản lý Nhà cung cấp & Combobox tìm kiếm
│   ├── services/        # Danh mục & Khám phá Dịch vụ
│   ├── schedules/       # Lịch dịch vụ, Chỗ trống & Biểu đồ Gantt đa ngày
│   ├── bookings/        # Đặt chỗ, Lịch sử & Vòng đời Booking (BR-02, BR-03)
│   └── reports/         # Báo cáo trạng thái & Doanh thu 12 tháng (Staff/Admin)
│
├── hooks/               # Custom hooks dùng chung toàn app (nếu có)
├── lib/                 # Khởi tạo Axios (JWT/Refresh Interceptor), Cookie helpers (cookies.ts), cn() (utils.ts)
├── routes/              # Khai báo React Router (AppRouter), Guards (AuthGuard, RoleGuard, PublicOnlyRoute) & PlaceholderPage (403/404)
└── types/               # Kiểu dữ liệu chung toàn hệ thống (ApiError, PaginationMeta, PaginatedResponse)
```

---

## 3. Quy chuẩn viết code & Ranh giới an toàn

1. **Ranh giới an toàn cho Agent**:
   - TUYỆT ĐỐI KHÔNG đọc/sửa file `.env` thật (chỉ dùng `.env.example`).
   - TUYỆT ĐỐI KHÔNG tự suy diễn nghiệp vụ (khi cần quyết định logic giao diện/tính phí/điều hướng, phải hỏi lại Developer).
   - TUYỆT ĐỐI KHÔNG chạy `git commit` hay `git push`.
2. **Type-Safety & React 19 Best Practices**:
   - Khai báo kiểu TypeScript rõ ràng cho Props và API response, không dùng `any`.
   - Quản lý bất đồng bộ tinh gọn qua Axios và React Custom Hooks (đầy đủ loading, error và làm mới dữ liệu sau khi thực hiện thao tác; không sử dụng thư viện quản lý cache cồng kềnh).
   - Tự động gắn token `Authorization: Bearer <token>` vào request header qua Axios interceptor.
3. **Trải nghiệm người dùng (UX)**:
   - Xử lý đầy đủ trạng thái `isLoading` (Skeleton loader) và thông báo lỗi thân thiện.
   - Bắt buộc có Modal xác nhận trước các hành động quan trọng (Hủy booking, Xóa dữ liệu).
4. **Quy chuẩn Drawer / Sidebar bên phải (Right Sidebar Pattern)**:
   - Mọi giao diện **Xem chi tiết, Thêm mới, Chỉnh sửa** và **các nút thao tác trên item** (Sửa, Reset mật khẩu, Xóa, Duyệt/Từ chối, v.v.) bắt buộc hiển thị trong **Right Sidebar (Offcanvas Drawer bên phải)** thay vì float modal.
   - Bảng danh sách chỉ hiển thị nút **Xem chi tiết** (không đặt hàng loạt nút thao tác trực tiếp trên từng dòng bảng).
   - Các Page sử dụng hook `useRightSidebar()` tích hợp sẵn trong `MainLayout` để mở/đóng sidebar bên phải.
   - Float modal (`ConfirmModal`) chỉ dùng cho bước xác nhận cuối cùng của các hành động phá hủy/nguy hiểm (ví dụ: Xóa dữ liệu theo BR-04).

---

## 4. Lệnh kiểm tra bắt buộc (Verification Commands)

Phân hệ Frontend **không yêu cầu viết unit test hay E2E test tự động**. Trước khi bàn giao code, chỉ cần đảm bảo vượt qua linter và biên dịch:
```bash
npm run lint    # Kiểm tra ESLint
npm run build   # Biên dịch và kiểm tra lỗi TypeScript (tsc -b && vite build)
```

Chi tiết tiêu chuẩn Frontend xem thêm tại [.agents/context/03-frontend-architecture-and-standards.md](.agents/context/03-frontend-architecture-and-standards.md).
