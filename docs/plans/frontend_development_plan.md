# KẾ HOẠCH PHÁT TRIỂN TỔNG QUAN FRONTEND (FRONTEND DEVELOPMENT PLAN)
## DỰ ÁN: BOOKING APP (DEMO VERSION)
### Phiên bản: 1.1.0 | Tiêu chuẩn: Feature-Based Architecture (Bulletproof React) + React 19 + TypeScript + Vite 8 (Lean Architecture - Tinh gọn, Tránh Over-engineering)

---

## 1. TỔNG QUAN & NGUYÊN TẮC PHÂN CHIA GIAI ĐOẠN

### 1.1. Mục tiêu tài liệu
Tài liệu này xác lập lộ trình phát triển toàn diện cho phần Frontend của hệ thống **Booking App**, phân rã thành các giai đoạn tuần tự, khép kín và có thể **kiểm thử độc lập (Independently Testable)**. Kế hoạch bám sát:
- **Đặc tả yêu cầu nghiệp vụ**: [docs/requiments_specification/Requirements_Specification.md](docs/requiments_specification/Requirements_Specification.md) (BR-01 đến BR-06, UC-01 đến UC-12).
- **Hợp đồng API Backend**: [docs/api/api_contract.md](docs/api/api_contract.md) (Phiên bản v1.0.3 với RESTful API chuẩn NestJS).
- **Đặc tả Giao diện Wireframe**: [docs/plans/wireframe.html](docs/plans/wireframe.html) (Topbar/Navbar, Layout các trang và Modals nghiệp vụ).
- **Quy chuẩn mã nguồn Frontend**: [frontend/AGENTS.md](frontend/AGENTS.md) (Feature-Based Architecture, React 19, TypeScript strict, Axios JWT Interceptor, Tailwind CSS và shadcn/ui tinh gọn, Data Fetching qua React Hooks cơ bản).

### 1.2. Nguyên tắc phân chia theo mức độ phụ thuộc
Thứ tự các giai đoạn được sắp xếp theo nguyên tắc ưu tiên phụ thuộc (Dependency-Driven Prioritization), tương ứng và đồng bộ 1:1 với Backend:
1. **Hạ tầng & Nền tảng dùng chung (Foundation & Shared UI)**: Khởi tạo thư viện, Axios client tinh gọn, Feedback UI (Toast, Loading, Confirm Modal).
2. **Xác thực & Điều hướng (Auth & Routing RBAC)**: Quản lý phiên đăng nhập, phân quyền 4 nhóm vai trò (Guest, Customer, Staff, Admin) và Layout khung.
3. **Phân hệ thực thể ít phụ thuộc (Zero-FK)**: Quản lý Người dùng (`users` - Admin) và Nhà cung cấp (`providers`).
4. **Phân hệ thực thể phụ thuộc 1 cấp (1-FK)**: Danh mục Dịch vụ (`services`) và Lịch hẹn (`schedules`).
5. **Giao dịch cốt lõi & Máy trạng thái (Core Transactions)**: Đặt chỗ và Quản lý Booking (`bookings` - State Machine: PENDING $\rightarrow$ CONFIRMED/REJECTED/CANCELLED, tính phí hủy 10% BR-03).
6. **Tổng hợp dữ liệu & Thống kê (Analytics)**: Báo cáo Doanh thu & Lượng booking (`reports`).
7. **Trải nghiệm Demo, Cảnh báo Cascade (BR-04) & Kiểm thử tích hợp (E2E Hardening)**: Rà soát toàn bộ luồng người dùng và xác nhận dọn dẹp liên kết.

---

## 2. SƠ ĐỒ LỘ TRÌNH VÀ MA TRẬN PHỤ THUỘC (DEPENDENCY MATRIX)

```mermaid
flowchart TD
    Phase0["Giai đoạn 0: Khung Hạ tầng Nền tảng, Shared UI & Feedback System"] --> Phase1["Giai đoạn 1: Bố cục Layout, Routing RBAC & Phân hệ Xác thực Auth"]
    Phase1 --> Phase2["Giai đoạn 2: Quản lý Người dùng (Users - Admin)"]
    Phase1 --> Phase3["Giai đoạn 3: Quản lý Nhà cung cấp (Providers - Public/Staff)"]
    Phase3 --> Phase4["Giai đoạn 4: Danh mục & Khám phá Dịch vụ (Services)"]
    Phase4 --> Phase5["Giai đoạn 5: Lịch hẹn & Chỗ trống (Schedules & Multi-day Gantt)"]
    Phase2 -. Phân quyền khách .-> Phase6["Giai đoạn 6: Đặt chỗ & Quản lý Booking (Bookings Core)"]
    Phase5 --> Phase6
    Phase4 -. Đơn giá tham chiếu .-> Phase6
    Phase6 --> Phase7["Giai đoạn 7: Báo cáo Thống kê & Doanh thu (Reports)"]
    Phase6 --> Phase8["Giai đoạn 8: Hoàn thiện Cascade Warning BR-04 & E2E Testing"]
    Phase7 --> Phase8
```

---

## 3. CHI TIẾT CÁC GIAI ĐOẠN PHÁT TRIỂN (PHASE SPECIFICATIONS)

---

### GIAI ĐOẠN 0: KHUNG HẠ TẦNG NỀN TẢNG, SHARED UI & FEEDBACK SYSTEM

#### 1. Mô tả tổng quan
Thiết lập toàn bộ khung kỹ thuật nền tảng tinh gọn cho thư mục `frontend/`, tích hợp các thư viện chuẩn hóa (React Router, Axios, Tailwind CSS, Lucide React), xây dựng tầng gọi API chuẩn hóa và cài đặt hệ thống tương tác phản hồi dùng chung (Feedback UI: Toast, Loading, Confirm Modal) mà không cần các thư viện quản lý cache cồng kềnh (loại bỏ TanStack Query để giảm thiểu độ phức tạp và tránh over-engineering).

#### 2. Các luồng thao tác tổng quan
- **Luồng khởi tạo ứng dụng**: Ứng dụng đọc cấu hình biến môi trường `VITE_API_BASE_URL` từ file môi trường; khởi tạo `BrowserRouter` điều hướng trang mà không phụ thuộc vào `QueryClientProvider`.
- **Luồng gửi nhận dữ liệu HTTP (Axios Interceptors & Async Services)**:
  - Khi request xuất phát: Tự động trích xuất Bearer token từ bộ nhớ cục bộ (localStorage) và gắn vào header `Authorization: Bearer <token>`.
  - Khi nhận response thành công: Trích xuất và trả về dữ liệu payload sạch cho component/hook xử lý.
  - Khi nhận response lỗi: Tự động đọc đúng cấu trúc lỗi chuẩn NestJS (`statusCode`, `message`, `error`), kích hoạt thông báo Toast lỗi hoặc điều hướng đăng nhập lại nếu nhận mã 401.
- **Luồng phản hồi giao diện dùng chung (Feedback Flow)**:
  - Bất kỳ thao tác gửi dữ liệu nào (Thêm/Sửa/Xóa/Đặt chỗ) đều có thể kích hoạt Toast thông báo thành công hoặc cảnh báo lỗi.
  - Các thao tác bất đồng bộ hiển thị Loading Spinner hoặc Skeleton Loader tương ứng, tránh nhấp nháy màn hình.
  - Các hành động nguy hiểm (Xóa dữ liệu, Hủy lịch hẹn) gọi Modal xác nhận dùng chung (`ConfirmModal`) trước khi gửi request lên server.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Khởi tạo thành công cấu trúc thư mục chuẩn Feature-Based tinh gọn tại `frontend/src/` (`components/`, `features/`, `hooks/`, `lib/`, `routes/`, `types/`, `utils/`).
- File cấu hình môi trường `.env.example` và module kiểm tra biến môi trường `src/config/env.ts`.
- Module `src/lib/axios.ts` xử lý kết nối API, tự động gắn token và chuyển đổi lỗi NestJS thống nhất.
- Bộ UI primitives dùng chung thiết yếu tại `src/components/ui/` (`Button`, `Input`, `Dialog`, `Table`, `Badge`, `Card`, `Select`, `Skeleton`).
- Bộ phản hồi dùng chung: `ToastProvider`, `LoadingOverlay`, `ConfirmModal`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Bảo mật môi trường**: Tuyệt đối không commit hoặc hiển thị file `.env` thật, chỉ dùng `.env.example`.
- **Cấu trúc phản hồi lỗi**: Bắt buộc hỗ trợ `message` cả dạng chuỗi (`string`) và dạng mảng chuỗi (`string[]` khi class-validator báo lỗi nhiều trường).
- **Không phá vỡ Type-Safety**: Toàn bộ wrapper API và UI Props phải có kiểu TypeScript tường minh, không sử dụng `any`.

---

### GIAI ĐOẠN 1: BỐ CỤC (LAYOUT), ĐỊNH TUYẾN (ROUTING RBAC) & XÁC THỰC (AUTH)

#### 1. Mô tả tổng quan
Xây dựng phân hệ xác thực người dùng, lưu trữ trạng thái đăng nhập toàn cục (`AuthContext`), phân chia hệ thống Layout hiển thị và thiết lập bộ bảo vệ đường dẫn (Route Guards) kiểm soát quyền truy cập của 4 nhóm vai trò (Guest, Customer, Staff, Admin) theo quy tắc BR-01.

#### 2. Các luồng thao tác tổng quan
- **Luồng Đăng nhập (UC-02)**:
  - Người dùng truy cập `/login`, nhập Email và Mật khẩu (hoặc bấm chọn nhanh tài khoản Demo có sẵn trên giao diện).
  - Hệ thống gửi request xác thực `POST /api/v1/auth/login`. Nhận về cặp token và profile người dùng; lưu trữ token và cập nhật `AuthContext`.
  - Tự động chuyển hướng người dùng đến trang phù hợp với vai trò: Admin đến `/users`, Staff đến `/schedules` hoặc `/reports`, Customer đến `/services`.
- **Luồng Đăng ký tài khoản mới (UC-01)**:
  - Khách vãng lai truy cập `/register`, nhập Họ tên, Email, Mật khẩu.
  - Gửi request `POST /api/v1/auth/register`. Sau khi đăng ký thành công, hệ thống thông báo Toast và tự động đăng nhập hoặc điều hướng sang trang dịch vụ.
- **Luồng Kiểm tra phiên và Hồ sơ cá nhân**:
  - Khi tải lại trang (F5), ứng dụng gọi `GET /api/v1/auth/me` để phục hồi thông tin tài khoản hiện tại.
  - Người dùng truy cập `/profile` để xem thông tin cá nhân.
- **Luồng Đăng xuất**:
  - Người dùng bấm "Đăng xuất", ứng dụng gửi `POST /api/v1/auth/logout`, xóa token khỏi localStorage, đặt lại `AuthContext` về trạng thái Guest và chuyển về `/login`.
- **Luồng Kiểm soát quyền truy cập (Route Guards Flow)**:
  - Người dùng chưa đăng nhập cố tình vào trang nội bộ $\rightarrow$ Chuyển hướng về `/login` kèm lưu đường dẫn trước đó.
  - Customer cố tình vào trang quản trị của Staff/Admin $\rightarrow$ Hiển thị trang 403 Forbidden hoặc điều hướng về trang chủ.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- `AuthContext` và hook `useAuth` quản lý trạng thái đăng nhập, phân quyền và lưu trữ token.
- Bộ Route Guards: `PublicRoute`, `AuthGuard`, `RoleGuard(roles: Role[])`.
- Cấu trúc Layout:
  - `MainLayout`: Thanh Navbar (hiển thị logo, menu động theo quyền, tên tài khoản, nút Đăng xuất), Breadcrumbs và vùng chứa nội dung chính.
  - `AuthLayout`: Bố cục tối giản căn giữa màn hình cho các trang đăng nhập/đăng ký.
- Feature `auth` tại `src/features/auth/`:
  - Trang Đăng nhập (`LoginPage` - `page-login`) kèm bảng tài khoản Demo chọn nhanh.
  - Trang Đăng ký (`RegisterPage` - `page-register`).
  - Trang Hồ sơ cá nhân (`ProfilePage` - `page-profile`).
  - API services & Hooks: `authService` (`login`, `register`, `getMe`, `changePassword`, `logout`) và hook `useAuth`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Ràng buộc vai trò BR-01**: Quyền Admin là duy nhất; giao diện đăng ký công khai chỉ cho phép tạo tài khoản vai trò Customer.
- **Bảo mật Token**: Tự động dọn dẹp token trong bộ nhớ khi token hết hạn và không thể refresh.

---

### GIAI ĐOẠN 2: PHÂN HỆ QUẢN LÝ NGƯỜI DÙNG (USERS - DÀNH CHO ADMIN)

#### 1. Mô tả tổng quan
Xây dựng giao diện và các luồng quản trị tài khoản người dùng dành riêng cho vai trò Quản trị viên (Admin), bao gồm xem danh sách, tìm kiếm, lọc theo vai trò, thêm tài khoản Staff/Customer, chỉnh sửa thông tin, đặt lại mật khẩu và xóa tài khoản có cảnh báo dọn dẹp liên kết (BR-04).

#### 2. Các luồng thao tác tổng quan
- **Luồng Tra cứu & Phân trang người dùng (UC-03)**:
  - Admin vào trang `/users`, hệ thống hiển thị bảng danh sách người dùng với các cột: Họ tên, Email, Vai trò (Badge màu sắc tương ứng), Ngày tạo, Thao tác.
  - Hỗ trợ ô tìm kiếm (theo tên hoặc email) kèm tính năng lọc theo vai trò (`STAFF` hoặc `CUSTOMER`) và phân trang dữ liệu.
- **Luồng Thêm mới người dùng**:
  - Admin bấm "Thêm tài khoản", mở Dialog `CreateUserModal`.
  - Nhập Họ tên, Email, Mật khẩu ban đầu và chọn Vai trò (`STAFF` hoặc `CUSTOMER`).
  - Gửi request `POST /api/v1/users`, sau khi thành công thì tự động đóng dialog, hiển thị Toast và làm mới danh sách dữ liệu (gọi refetch/fetch callback).
- **Luồng Cập nhật & Đặt lại mật khẩu (Reset Password)**:
  - Admin bấm "Sửa" để cập nhật họ tên người dùng.
  - Admin bấm "Reset mật khẩu", mở modal nhập mật khẩu mới và xác nhận gửi `PATCH /api/v1/users/:id/reset-password`.
- **Luồng Xóa người dùng & Cảnh báo liên kết (BR-04)**:
  - Admin bấm "Xóa" tài khoản.
  - Hệ thống bật `ConfirmModal` cảnh báo nguy hiểm: *"Tài khoản này có thể có các lượt đặt lịch (bookings) liên quan. Hệ thống sẽ xóa toàn bộ các booking của tài khoản trước khi xóa người dùng này. Bạn có chắc chắn muốn tiếp tục?"*
  - Admin bấm xác nhận $\rightarrow$ gửi `DELETE /api/v1/users/:id`.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Feature `users` tại `src/features/users/`:
  - Trang `UsersPage` (`page-users`) với bảng dữ liệu responsive, bộ lọc tìm kiếm và phân trang.
  - Dialog Thêm người dùng (`CreateUserModal`).
  - Dialog Sửa thông tin & Reset mật khẩu (`EditUserModal`, `ResetPasswordModal`).
  - Dialog Xóa người dùng kèm cảnh báo hủy booking liên kết (BR-04).
  - API services & Hooks: `userService` (`getUsers`, `createUser`, `updateUser`, `resetPassword`, `deleteUser`) và hook `useUsers` nạp dữ liệu.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Ràng buộc BR-01**: Tuyệt đối không cho phép tạo thêm tài khoản vai trò Admin; không hiển thị nút Xóa đối với tài khoản Admin mặc định; không cho phép nâng quyền người dùng khác lên Admin.
- **Ràng buộc BR-04**: Bắt buộc phải có modal cảnh báo trước khi xóa tài khoản về việc toàn bộ booking liên quan sẽ bị xóa theo.

---

### GIAI ĐOẠN 3: PHÂN HỆ QUẢN LÝ NHÀ CUNG CẤP (PROVIDERS)

#### 1. Mô tả tổng quan
Xây dựng phân hệ quản lý thông tin các nhà cung cấp dịch vụ (Providers). Cho phép người dùng xem thông tin đối tác và cho phép Nhân viên (Staff) hoặc Quản trị viên (Admin) tạo mới, cập nhật và xóa nhà cung cấp với cảnh báo xóa cascade (BR-04).

#### 2. Các luồng thao tác tổng quan
- **Luồng Tra cứu danh sách Nhà cung cấp (UC-05)**:
  - Người dùng truy cập `/providers`, hệ thống hiển thị danh sách các nhà cung cấp dưới dạng lưới thẻ (Cards) hoặc Bảng, gồm: Tên nhà cung cấp, Địa chỉ, Số điện thoại liên hệ, Email, Mô tả.
  - Hỗ trợ thanh tìm kiếm theo tên nhà cung cấp và phân trang.
- **Luồng Thêm mới Nhà cung cấp**:
  - Staff/Admin bấm "Thêm nhà cung cấp", mở Dialog `ProviderFormModal`.
  - Nhập tên, thông tin liên hệ và mô tả ngắn; gửi `POST /api/v1/providers`.
- **Luồng Cập nhật thông tin Nhà cung cấp**:
  - Staff/Admin bấm "Chỉnh sửa", form tự động nạp dữ liệu cũ; sau khi chỉnh sửa gửi `PATCH /api/v1/providers/:id`.
- **Luồng Xóa Nhà cung cấp & Cảnh báo liên kết đa cấp (BR-04)**:
  - Staff/Admin bấm "Xóa" một nhà cung cấp.
  - Hệ thống kiểm tra và bật Modal cảnh báo cấp độ cao: *"Xóa nhà cung cấp này sẽ đồng thời xóa toàn bộ các dịch vụ liên kết, các lịch hẹn và các booking phát sinh từ các dịch vụ đó. Hành động này không thể hoàn tác!"*
  - Bấm xác nhận $\rightarrow$ gửi `DELETE /api/v1/providers/:id`.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Feature `providers` tại `src/features/providers/`:
  - Trang `ProvidersPage` (`page-providers`) hiển thị danh sách nhà cung cấp.
  - Dialog Thêm/Sửa nhà cung cấp (`ProviderFormModal`).
  - Modal Xóa nhà cung cấp tích hợp cảnh báo cascade đa cấp BR-04.
  - API services & Hooks: `providerService` (`getProviders`, `getProviderDetail`, `createProvider`, `updateProvider`, `deleteProvider`) và hook `useProviders` / `useProviderDetail`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Phân quyền giao diện**: Khách vãng lai và Customer chỉ có quyền xem danh sách (Read-only); các nút Thêm/Sửa/Xóa chỉ hiển thị với vai trò Staff và Admin.
- **Ràng buộc BR-04**: Luôn hiển thị cảnh báo về việc xóa dây chuyền (Dịch vụ $\rightarrow$ Lịch $\rightarrow$ Booking) khi thực hiện xóa nhà cung cấp.

---

### GIAI ĐOẠN 4: PHÂN HỆ DANH MỤC & KHÁM PHÁ DỊCH VỤ (SERVICES)

#### 1. Mô tả tổng quan
Xây dựng phân hệ khám phá dịch vụ cho khách hàng (xem danh mục, tìm kiếm, lọc theo nhà cung cấp, xem chi tiết dịch vụ) và giao diện quản lý dịch vụ dành cho Nhân viên (Staff/Admin) để thêm mới, chỉnh sửa thông tin hoặc xóa dịch vụ có cảnh báo liên kết (BR-04).

#### 2. Các luồng thao tác tổng quan
- **Luồng Khám phá & Tìm kiếm dịch vụ (UC-04)**:
  - Khách vãng lai và Khách hàng truy cập `/services`, hệ thống hiển thị danh mục các dịch vụ kèm hình ảnh đại diện, tên dịch vụ, tên nhà cung cấp, giá tiền (format VNĐ), thời lượng mặc định (giờ) và mô tả.
  - Cung cấp bộ lọc đa năng: Ô tìm kiếm từ khóa, danh sách chọn lọc theo Nhà cung cấp (`providerId`), sắp xếp theo giá.
- **Luồng Xem chi tiết dịch vụ & Lịch còn trống**:
  - Người dùng bấm vào thẻ dịch vụ để xem trang/modal chi tiết: Thông tin chi tiết dịch vụ, nhà cung cấp liên kết và danh sách các lịch hẹn (`schedules`) hiện có đang còn chỗ trống để tiện đặt lịch.
- **Luồng Thêm mới / Cập nhật Dịch vụ (Staff - UC-06)**:
  - Staff bấm "Thêm dịch vụ", mở Dialog `ServiceFormModal`.
  - Chọn Nhà cung cấp từ danh sách dropdown, nhập tên dịch vụ, mô tả, đơn giá (`price`) và thời lượng (`duration`).
  - Gửi request `POST /api/v1/services` hoặc `PATCH /api/v1/services/:id`.
- **Luồng Xóa Dịch vụ & Cảnh báo liên kết (BR-04)**:
  - Staff bấm "Xóa" dịch vụ.
  - Modal cảnh báo xác nhận: *"Xóa dịch vụ này sẽ tự động xóa toàn bộ các lịch hẹn và các booking liên quan đến dịch vụ này. Bạn có muốn tiếp tục?"*
  - Bấm xác nhận $\rightarrow$ gửi `DELETE /api/v1/services/:id`.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Feature `services` tại `src/features/services/`:
  - Trang `ServicesPage` (`page-services`) với chế độ xem lưới thẻ thân thiện với khách hàng và bảng điều khiển cho Staff.
  - Component `ServiceCard`, `ServiceFilter` và `ServiceDetailModal`.
  - Dialog Thêm/Sửa dịch vụ (`ServiceFormModal`).
  - API services & Hooks: `serviceService` (`getServices`, `getServiceDetail`, `createService`, `updateService`, `deleteService`) và hook `useServices` / `useServiceDetail`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Trải nghiệm khách hàng**: Dịch vụ phải hiển thị đơn giá chuẩn hóa định dạng tiền tệ Việt Nam (`Intl.NumberFormat`).
- **Ràng buộc BR-04**: Cảnh báo rõ ràng việc xóa dịch vụ sẽ kéo theo việc xóa các lịch và booking liên đới.

---

### GIAI ĐOẠN 5: PHÂN HỆ QUẢN LÝ LỊCH HẸN & KHUNG GIỜ CHỖ TRỐNG (SCHEDULES & MULTI-DAY GANTT)

#### 1. Mô tả tổng quan
Xây dựng giao diện tra cứu và quản lý lịch hẹn (Schedules). Hỗ trợ hiển thị lịch kéo dài xuyên nhiều ngày (Multi-day Schedules theo BR-02), bộ lọc phân trang ngang theo khoảng thời gian (`fromDate` - `toDate`) và dọc theo trang danh sách (2D Pagination); kiểm soát hiển thị danh sách booking theo RBAC (BR-06); và kiểm tra chống trùng lịch liên tục xuyên ngày (BR-05).

#### 2. Các luồng thao tác tổng quan
- **Luồng Tra cứu Lịch hẹn & Xem chỗ trống (UC-07, BR-02, BR-06)**:
  - Người dùng truy cập `/schedules`, xem danh sách lịch được tổ chức theo dòng thời gian (Timeline / Gantt hoặc danh sách bảng).
  - Bộ lọc: Chọn dịch vụ, chọn khoảng thời gian từ ngày `fromDate` đến ngày `toDate`.
  - Thông tin hiển thị mỗi lịch: Tên dịch vụ, thời điểm bắt đầu, thời điểm kết thúc, thời lượng, số chỗ tối đa (`totalSlots`), số chỗ đã đặt (`bookedSlots`) và số chỗ còn lại (`availableSlots`).
  - Hiển thị danh sách booking trong lịch tuân thủ nghiêm ngặt **BR-06**:
    - **Staff / Admin**: Hiển thị danh sách toàn bộ các khách hàng đã đặt trong lịch đó để quản trị vận hành.
    - **Customer**: Chỉ hiển thị các booking của chính bản thân khách hàng đó trong lịch, ẩn toàn bộ thông tin của khách hàng khác.
    - **Guest (Chưa đăng nhập)**: Hoàn toàn không hiển thị danh sách booking nào, chỉ xem được số chỗ trống.
- **Luồng Tạo mới / Chỉnh sửa Lịch hẹn (Staff - UC-07, BR-05)**:
  - Staff bấm "Tạo lịch", mở Dialog `ScheduleFormModal`.
  - Chọn dịch vụ, chọn ngày và giờ bắt đầu (`startDatetime`), nhập thời lượng `duration` (tính theo giờ, cho phép lịch kéo dài xuyên qua nhiều ngày tiếp theo) và tổng số chỗ (`totalSlots`).
  - Gửi `POST /api/v1/schedules`.
  - **Xử lý chống trùng lịch (BR-05)**: Nếu khung giờ `[startDatetime, endDatetime]` bị giao thoa với một lịch khác của cùng dịch vụ, API trả về lỗi 409 Conflict; giao diện hiển thị thông báo lỗi nổi bật giải thích rõ khoảng thời gian đang bị chồng lấn để Staff điều chỉnh.
- **Luồng Xóa Lịch hẹn (Staff - BR-04)**:
  - Staff bấm "Xóa" một lịch.
  - Modal cảnh báo: *"Lịch này có thể đang có khách hàng đặt chỗ. Việc xóa lịch sẽ hủy và xóa toàn bộ các booking trong lịch này. Bạn có chắc chắn muốn xóa?"*
  - Xác nhận $\rightarrow$ gửi `DELETE /api/v1/schedules/:id`.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Feature `schedules` tại `src/features/schedules/`:
  - Trang `SchedulesPage` (`page-schedules`) với bộ lọc thời gian 2 chiều (2D Pagination) và thanh tiến độ lấp đầy chỗ trống.
  - Component chi tiết lịch hiển thị danh sách booking phân quyền theo vai trò (BR-06).
  - Dialog Thêm/Sửa lịch hẹn (`ScheduleFormModal`) hỗ trợ nhập thời lượng xuyên ngày và xử lý validation chồng lấn thời gian (BR-05).
  - Modal Xóa lịch kèm cảnh báo hủy booking liên quan (BR-04).
  - API services & Hooks: `scheduleService` (`getSchedules`, `getScheduleDetail`, `createSchedule`, `updateSchedule`, `deleteSchedule`) và hook `useSchedules` / `useScheduleDetail`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Ràng buộc thời gian BR-05**: Cho phép lịch xuyên ngày nhưng cấm tuyệt đối chồng lấn thời gian trên cùng một dịch vụ.
- **Bảo mật quyền riêng tư BR-06**: Khách hàng không được thấy thông tin đặt chỗ của khách hàng khác; Khách vãng lai không nhận được dữ liệu booking.

---

### GIAI ĐOẠN 6: PHÂN HỆ ĐẶT CHỖ & QUẢN LÝ BOOKING (BOOKINGS CORE)

#### 1. Mô tả tổng quan
Triển khai toàn bộ luồng giao dịch cốt lõi của hệ thống: Khách hàng đặt chỗ (giữ chỗ tạm thời theo BR-02), xem lịch sử đặt chỗ cá nhân; Nhân viên duyệt (CONFIRMED) hoặc từ chối (REJECTED) booking; và quy trình Hủy booking có cơ chế tính phí hủy tự động (10% nếu booking đã xác nhận theo BR-03).

#### 2. Các luồng thao tác tổng quan
- **Luồng Khách hàng Đặt chỗ (Customer - UC-08, BR-02)**:
  - Khách hàng từ màn hình Dịch vụ hoặc Lịch hẹn bấm nút "Đặt lịch", mở Dialog `CreateBookingModal`.
  - Khách hàng chọn số lượng chỗ cần đặt (`slotsCount`), giao diện hiển thị số chỗ còn trống khả dụng và tính trước tổng tiền thanh toán tạm tính (`slotsCount * price`).
  - Khách hàng bấm "Xác nhận đặt", gửi `POST /api/v1/bookings`.
  - Hệ thống tạo booking ở trạng thái **Chờ xử lý (PENDING)** và tạm thời giữ chỗ (cộng vào `bookedSlots`), đảm bảo không ai khác đặt vượt quá số chỗ trống.
- **Luồng Xem danh sách & Lịch sử Booking (UC-09)**:
  - Người dùng truy cập trang `/bookings`:
    - **Customer**: Chỉ thấy danh sách các lượt đặt của chính mình kèm trạng thái (`PENDING`, `CONFIRMED`, `REJECTED`, `CANCELLED`).
    - **Staff / Admin**: Thấy toàn bộ booking trong hệ thống kèm bộ lọc trạng thái, lọc theo ngày, theo khách hàng và phân trang.
- **Luồng Duyệt & Từ chối Booking (Staff - UC-10, BR-02)**:
  - Staff xem danh sách các booking đang ở trạng thái `PENDING`.
  - Bấm "Xác nhận" (Confirm) $\rightarrow$ gửi `PATCH /api/v1/bookings/:id/confirm`, trạng thái chuyển thành `CONFIRMED` (chính thức).
  - Bấm "Từ chối" (Reject) $\rightarrow$ mở modal nhập lý do từ chối $\rightarrow$ gửi `PATCH /api/v1/bookings/:id/reject`, trạng thái chuyển thành `REJECTED` và hệ thống tự động hoàn lại số chỗ trống cho lịch hẹn.
- **Luồng Hủy Booking & Tính phí hủy (BR-03, UC-11)**:
  - Người dùng bấm nút "Hủy" trên một booking đang ở trạng thái `PENDING` hoặc `CONFIRMED`.
  - Mở Dialog `CancelBookingModal`. Giao diện tự động gọi trước API `GET /api/v1/bookings/:id/cancellation-fee` để tính toán chính sách phí:
    - **Nếu Khách hàng tự hủy**:
      - Booking đang `PENDING`: Hiển thị *"Miễn phí hủy (0 VNĐ)"*.
      - Booking đang `CONFIRMED`: Hiển thị thông báo nổi bật *"Chính sách hủy: Áp dụng phí hủy 10% trên tổng giá trị dịch vụ. Số tiền phí hủy: xxx VNĐ"*.
    - **Nếu Nhân viên thực hiện hủy**:
      - Hiển thị *"Nhân viên hủy: Miễn phí hủy cho khách hàng (0 VNĐ)"*.
  - Người dùng nhập lý do hủy và bấm "Xác nhận hủy" $\rightarrow$ gửi `PATCH /api/v1/bookings/:id/cancel`. Trạng thái chuyển thành `CANCELLED`, hoàn lại chỗ trống cho lịch hẹn.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Feature `bookings` tại `src/features/bookings/`:
  - Dialog Đặt chỗ (`CreateBookingModal` / `SlotBookingDialog`) hỗ trợ tính nhẩm tiền và kiểm tra số chỗ khả dụng.
  - Trang Quản lý Đặt chỗ (`BookingsPage` - `page-bookings`) phân tách giao diện xem theo quyền Customer vs Staff.
  - Dialog Duyệt / Từ chối booking dành cho Staff.
  - Dialog Hủy booking (`CancelBookingModal`) tích hợp tự động tính toán và cảnh báo mức phí hủy 10% theo đúng BR-03.
  - API services & Hooks: `bookingService` (`getBookings`, `getBookingDetail`, `createBooking`, `confirmBooking`, `rejectBooking`, `cancelBooking`, `getCancellationFee`) và hook `useBookings` / `useBookingDetail`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Ràng buộc giữ chỗ BR-02**: Trạng thái `PENDING` giữ chỗ ngay lập tức; khi `REJECTED` hoặc `CANCELLED` phải hoàn trả chỗ trống ngay trên UI.
- **Ràng buộc tính phí hủy BR-03**: Chỉ cho phép hủy khi ở trạng thái `PENDING` hoặc `CONFIRMED`; Customer hủy `CONFIRMED` bắt buộc phải được thông báo rõ mức phí 10%.

---

### GIAI ĐOẠN 7: PHÂN HỆ BÁO CÁO THỐNG KÊ & DOANH THU (REPORTS & ANALYTICS)

#### 1. Mô tả tổng quan
Xây dựng trang bảng điều khiển (Dashboard) báo cáo kinh doanh và phân tích dữ liệu dành cho Nhân viên (Staff) và Quản trị viên (Admin). Trực quan hóa các chỉ số quan trọng, tỷ lệ lấp đầy chỗ trống, cơ cấu trạng thái booking và biểu đồ doanh thu theo tháng.

#### 2. Các luồng thao tác tổng quan
- **Luồng Xem Tổng quan Kinh doanh (Summary Dashboard - UC-12)**:
  - Staff/Admin truy cập `/reports`, hệ thống tải dữ liệu từ `GET /api/v1/reports/summary`.
  - Hiển thị các thẻ chỉ số KPI tổng hợp:
    - Tổng số lượt đặt chỗ (Total Bookings).
    - Số lượng booking Chờ xử lý (`PENDING`), Đã xác nhận (`CONFIRMED`), Bị từ chối (`REJECTED`) và Đã hủy (`CANCELLED`).
    - Tổng doanh thu thực tế ghi nhận (Total Revenue từ các booking đã xác nhận và khoản phí hủy phát sinh).
- **Luồng Phân tích Doanh thu & Tăng trưởng theo Tháng (Monthly Analytics)**:
  - Giao diện gọi `GET /api/v1/reports/monthly` với bộ lọc năm/tháng.
  - Trực quan hóa dữ liệu qua biểu đồ cột hoặc bảng so sánh: Biến động doanh thu theo từng tháng và số lượng booking tương ứng.
  - Hỗ trợ xem nhanh tỷ lệ hủy lịch và tỷ lệ xác nhận thành công.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Feature `reports` tại `src/features/reports/`:
  - Trang Báo cáo Thống kê (`ReportsPage` - `page-reports`).
  - Component KPI Cards (`MetricCard`) hiển thị các con số thống kê chính.
  - Component biểu đồ doanh thu & số lượng booking theo tháng (`MonthlyRevenueChart`).
  - API services & Hooks: `reportService` (`getReportSummary`, `getMonthlyReports`) và hook `useReports`.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- **Phân quyền truy cập**: Phân hệ Báo cáo chỉ khả dụng với vai trò `STAFF` và `ADMIN`. Khách hàng hoặc Khách vãng lai bị chặn truy cập qua `RoleGuard`.
- **Hiển thị số liệu chuẩn xác**: Doanh thu phải được format tiền tệ VNĐ rõ ràng; xử lý trạng thái khi chưa có phát sinh dữ liệu (Empty state).

---

### GIAI ĐOẠN 8: HOÀN THIỆN CASCADE WARNING (BR-04), RÀ SOÁT UX/UI & KIỂM THỬ TÍCH HỢP (E2E)

#### 1. Mô tả tổng quan
Rà soát toàn diện trải nghiệm người dùng theo thiết kế [docs/plans/wireframe.html](docs/plans/wireframe.html), hoàn thiện toàn bộ các modal cảnh báo xóa liên kết (BR-04), tối ưu hóa trải nghiệm tương tác (Empty states, Skeleton loading, Error boundary) và chạy kiểm thử hồi quy toàn diện.

#### 2. Các luồng thao tác tổng quan
- **Luồng Diễn tập Demo Toàn trình (End-to-End Demo Journey)**:
  - Khách vãng lai (Guest) vào xem danh sách dịch vụ và lịch hẹn $\rightarrow$ Đăng nhập tài khoản Customer $\rightarrow$ Thực hiện Đặt chỗ (`PENDING`).
  - Đăng xuất và đăng nhập tài khoản Staff $\rightarrow$ Duyệt booking (`CONFIRMED`).
  - Đăng xuất và đăng nhập lại Customer $\rightarrow$ Bấm Hủy booking $\rightarrow$ Kiểm tra Modal tính đúng 10% phí hủy.
  - Đăng nhập Staff $\rightarrow$ Vào trang Báo cáo xem doanh thu và thống kê cập nhật ngay lập tức.
- **Luồng Kiểm tra Cảnh báo Xóa liên kết (Cascade Deletion BR-04)**:
  - Thử nghiệm xóa Nhà cung cấp $\rightarrow$ Kiểm tra modal cảnh báo rõ việc xóa dây chuyền Dịch vụ, Lịch và Booking.
  - Thử nghiệm xóa Dịch vụ $\rightarrow$ Kiểm tra cảnh báo xóa Lịch và Booking liên kết.
  - Thử nghiệm xóa Lịch hẹn $\rightarrow$ Kiểm tra cảnh báo xóa Booking liên quan.
  - Thử nghiệm xóa Tài khoản Người dùng $\rightarrow$ Kiểm tra cảnh báo xóa Booking của tài khoản đó.
- **Luồng Kiểm tra Xử lý Biên & Phục hồi lỗi**:
  - Tắt server backend $\rightarrow$ Giao diện hiển thị Toast lỗi kết nối hoặc Error Boundary thân thiện, không bị sập trắng trang (White Screen of Death).
  - Nhập sai form dữ liệu $\rightarrow$ Hiển thị lỗi validation ngay dưới từng ô input hoặc qua Toast.

#### 3. Kết quả cần đạt được (Concrete Deliverables)
- Toàn bộ 4 loại Modal xác nhận xóa cascade (Người dùng, Nhà cung cấp, Dịch vụ, Lịch hẹn) tuân thủ chặt chẽ BR-04.
- Đảm bảo 100% trang có trạng thái `isLoading` (Skeleton) và `isEmpty` (EmptyState component minh họa).
- Kiểm tra mã nguồn đạt chuẩn:
  - `npm run lint` pass không có lỗi.
  - `npm run build` biên dịch thành công, không có lỗi TypeScript.

#### 4. Các ràng buộc kỹ thuật & nghiệp vụ
- Tuân thủ nghiêm ngặt Definition of Done: Không dùng `@ts-ignore`, không ép kiểu `any` tùy tiện, mã nguồn sạch sẽ và có thể demo trực tiếp độc lập.

---

## 4. TỔNG HỢP DANH MỤC TRANG & ÁNH XẠ WIREFRAME / API CONTRACT

| Giai đoạn | Tên Trang / Modal | Wireframe ID | API Contract Endpoints | Quyền truy cập (RBAC) |
| :--- | :--- | :--- | :--- | :--- |
| **P0** | Shared UI, Toast, Loading | `#generic-modal` | `/api/v1/health` | Public (Mọi vai trò) |
| **P1** | Đăng nhập (`LoginPage`) | `#page-login` | `POST /api/v1/auth/login` | Guest (Chưa đăng nhập) |
| **P1** | Đăng ký (`RegisterPage`) | `#page-register` | `POST /api/v1/auth/register` | Guest |
| **P1** | Hồ sơ (`ProfilePage`) | `#page-profile` | `GET /api/v1/auth/me`, `PATCH .../change-password` | Customer, Staff, Admin |
| **P2** | Quản lý Người dùng (`UsersPage`) | `#page-users` | `/api/v1/users/*` (GET, POST, PATCH, DELETE) | Admin duy nhất (BR-01) |
| **P3** | Quản lý Nhà cung cấp (`ProvidersPage`) | `#page-providers` | `/api/v1/providers/*` | Xem: Public; Sửa: Staff, Admin |
| **P4** | Danh mục Dịch vụ (`ServicesPage`) | `#page-services` | `/api/v1/services/*` | Xem: Public; Sửa: Staff, Admin |
| **P5** | Lịch hẹn & Chỗ trống (`SchedulesPage`) | `#page-schedules` | `/api/v1/schedules/*` | Xem: Public; Sửa: Staff, Admin (BR-06) |
| **P6** | Đặt lịch & Quản lý (`BookingsPage`) | `#page-bookings` | `/api/v1/bookings/*` (create, confirm, reject, cancel) | Customer (đặt, hủy), Staff (duyệt, hủy) |
| **P7** | Báo cáo Thống kê (`ReportsPage`) | `#page-reports` | `/api/v1/reports/summary`, `/api/v1/reports/monthly` | Staff, Admin |
| **P8** | Modal Xóa Cascade & E2E Polish | `#generic-modal` | Toàn bộ các API `DELETE` (BR-04) | Staff, Admin |

---

## 5. TIÊU CHUẨN HOÀN THÀNH NHIỆM VỤ (DEFINITION OF DONE - DOD)

Mỗi giai đoạn hoặc tính năng Frontend khi hoàn thành bắt buộc phải đáp ứng:
1. **Kiến trúc Feature-Based**: Đặt đúng vị trí trong `src/features/<feature>/` (gồm `api/`, `components/`, `hooks/`, `types/`).
2. **Type-Safety tuyệt đối**: Định nghĩa Interface/Type rõ ràng cho Request, Response và Component Props; không dùng `any` hoặc `@ts-ignore`.
3. **Quản lý Bất đồng bộ Tinh gọn (Lean Async State)**: Sử dụng Axios kết hợp React Custom Hooks (`useState`, `useEffect`, `useCallback`) hoặc Service functions trực tiếp; hiển thị rõ ràng các trạng thái `isLoading`, `error` và tự động làm mới dữ liệu (refetch) sau khi Thêm/Sửa/Xóa thành công; tuyệt đối tránh over-engineering với các thư viện cache phức tạp.
4. **Phản hồi người dùng (UX)**: Đầy đủ trạng thái Loading (Skeleton/Spinner), Error (Toast) và Dialog xác nhận hành động hủy/xóa.
5. **Kiểm tra biên dịch**: Chạy `npm run lint` và `npm run build` trong thư mục `frontend/` thành công 100%.
