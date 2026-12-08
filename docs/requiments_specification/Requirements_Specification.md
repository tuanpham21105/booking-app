# ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (REQUIREMENTS SPECIFICATION)
## DỰ ÁN: BOOKING APP (DEMO VERSION)
### Version: 1.7 (Bảo toàn dữ liệu Booking khi xóa bản ghi cha & Lưu tỷ lệ phí hủy)

#### Lịch sử thay đổi (Revision History)
| Phiên bản | Ngày cập nhật | Tóm tắt thay đổi |
| :--- | :--- | :--- |
| **1.7** | 2026-12-08 | Cập nhật quy tắc bảo toàn lịch sử `bookings` khi xóa `User`, `Provider`, `Service`, `Schedule` (**BR-04**, **UC-03**, **UC-05**, **UC-06**, **UC-07**, **UC-09**): chuyển FK `customer_id`, `schedule_id` sang `ON DELETE SET NULL`, lưu 4 cột snapshot tối thiểu (`customer_email_snapshot`, `service_name_snapshot`, `provider_name_snapshot`, `schedule_date_snapshot`), tự động xử lý trạng thái booking trước khi xóa cha kèm lý do hệ thống (`PENDING -> REJECTED`, `CONFIRMED` chưa diễn ra `-> CANCELLED` phí 0, `CONFIRMED` đã/đang diễn ra giữ nguyên). Bổ sung lưu `cancellation_fee_ratio` trên từng booking cho chính sách phí hủy (**BR-03**, **UC-11**) và thống kê doanh thu (**UC-12**). |
| **1.6** | 2026-12-07 | Bổ sung ràng buộc thời gian thực tế (chuẩn hóa theo múi giờ nghiệp vụ `+07:00`): không cho phép tạo lịch mới trong quá khứ (bao gồm cùng ngày nhưng đã qua `startTime`), không cho phép đặt booking với lịch đã bắt đầu/đã kết thúc, và không cho phép xử lý (`confirm`, `reject`, `cancel`) đối với booking thuộc lịch đã hoặc đang diễn ra (`now >= scheduleStart`) trong **BR-02**, **BR-03**, **UC-07**, **UC-08**, **UC-10**, **UC-11**. |
| **1.5** | 2026-12-04 | Bổ sung chức năng tra cứu danh sách lịch hẹn không phân trang theo khoảng thời gian (tối đa 10 ngày) và danh sách dịch vụ (tối đa 10 dịch vụ) phục vụ biểu đồ thời gian Gantt trong **UC-07** và **BR-06**. |
| **1.4** | 2026-12-03 | Bỏ phân tách ghi nhận vai trò người hủy trong **BR-03**, thống nhất ghi nhận ID người cuối cùng thực hiện thao tác xử lý booking (`confirm`, `reject`, `cancel`). |
| **1.3** | 2026-12-02 | Mở quyền truy cập `Public` (Khách vãng lai, Customer, Staff, Admin) cho thao tác xem danh sách và xem chi tiết nhà cung cấp trong **UC-05**; giữ nguyên quyền `Staff`/`Admin` cho thao tác thêm, sửa, xóa. |
| **1.2** | 2026-11-30 | Loại bỏ giới hạn trong cùng 1 ngày, cho phép lịch kéo dài xuyên nhiều ngày và cập nhật chống trùng lịch BR-05. |

---

## 1. RÀNG BUỘC & QUY TẮC NGHIỆP VỤ (BUSINESS RULES)

### BR-01: Phân quyền & Tài khoản Admin duy nhất
* Hệ thống phân quyền thành 3 vai trò: **Quản trị viên (Admin)**, **Nhân viên (Staff)**, **Khách hàng (Customer)** và nhóm người dùng **Khách vãng lai (Guest)** chưa đăng nhập.
* Tài khoản Admin là duy nhất trong hệ thống, được tạo sẵn mặc định.
* Không cho phép tạo thêm tài khoản có vai trò Admin, không cho phép nâng quyền tài khoản khác lên Admin.
* Không cho phép xóa tài khoản Admin dưới bất kỳ hình thức nào.
* Admin có toàn quyền quản lý tài khoản của Customer và Staff.

### BR-02: Cơ chế Giữ chỗ & Quản lý chỗ trống
* Mỗi lịch gắn với một dịch vụ, có ngày bắt đầu, giờ bắt đầu và thời lượng (`duration` tính theo giờ). **Hệ thống cho phép một lịch kéo dài xuyên giữa nhiều ngày** (ví dụ: tour du lịch, thuê phòng/sân dài ngày, dịch vụ lưu trú hoặc sự kiện diễn ra liên tục qua nhiều ngày). Mỗi lịch có tổng số chỗ tối đa (`totalSlots`).
* Số chỗ còn trống được tính bằng: Số chỗ tối đa trừ đi Số chỗ đã đặt.
* Khi Khách hàng gửi yêu cầu đặt lịch (trạng thái **Chờ xử lý - PENDING**): Hệ thống tạm thời giữ chỗ bằng cách cộng số lượng đặt vào số chỗ đã đặt, đảm bảo không xảy ra tình trạng đặt vượt quá số chỗ trống.
* Khi Nhân viên **Xác nhận (CONFIRMED)**: Chỗ đã giữ được chuyển thành trạng thái chính thức.
* Khi Nhân viên **Từ chối (REJECTED)** hoặc booking bị **Hủy (CANCELLED)**: Hệ thống tự động hoàn lại số chỗ trống tương ứng cho lịch đó.
* **Ràng buộc thời gian thực tế (múi giờ nghiệp vụ `+07:00`)**:
  * Không cho phép tạo lịch mới có thời điểm bắt đầu (`date` + `startTime`) ở quá khứ hoặc đã đến (`now >= scheduleStart`), bao gồm cả trường hợp cùng ngày hôm nay nhưng đã qua giờ bắt đầu.
  * Không cho phép khách hàng đặt booking mới đối với lịch đã bắt đầu hoặc đã kết thúc (`now >= scheduleStart`).
  * Không cho phép thao tác xử lý booking (`confirm`, `reject`, `cancel`) đối với các booking thuộc lịch **đã hoặc đang diễn ra** (`now >= scheduleStart`).

### BR-03: Chính sách Hủy booking & Phí hủy
* Booking chỉ được phép hủy khi đang ở trạng thái **Chờ xử lý (PENDING)** hoặc **Đã xác nhận (CONFIRMED)** và lịch hẹn **chưa diễn ra** (`now < scheduleStart` theo múi giờ `+07:00`).
* Hệ thống lưu cố định tỷ lệ phí hủy (`cancellation_fee_ratio`) trên từng bản ghi booking:
  * **Khách hàng tự hủy**:
    * Hủy khi booking đang Chờ xử lý (`PENDING`): **Miễn phí hủy** (`cancellation_fee_ratio = 0`).
    * Hủy khi booking Đã xác nhận (`CONFIRMED`): **Tính phí hủy** (`cancellation_fee_ratio = 0.1`, tương ứng mức phí cố định 10% trên tổng giá trị dịch vụ kể từ thời điểm booking được xác nhận).
    * Ghi nhận ID người thực hiện thao tác xử lý booking cuối cùng (`confirm`, `reject`, `cancel`).
  * **Nhân viên hủy hoặc Hệ thống tự hủy do xóa dữ liệu cha (BR-04)**:
    * **Không tính phí hủy** cho khách hàng (`cancellation_fee_ratio = 0`).
    * Ghi nhận ID người thực hiện thao tác xử lý / xóa cuối cùng vào `processed_by_id`.
* Giá trị phí hủy (`cancellationFee`) được tính trực tiếp từ `unit_price_snapshot * quantity * cancellation_fee_ratio` để đảm bảo dữ liệu không bị sai lệch ngay cả khi tài khoản khách hàng đã bị xóa sau này.

### BR-04: Bảo toàn dữ liệu Booking khi xóa bản ghi cha
Để vừa cho phép dọn dẹp dữ liệu danh mục/tài khoản, vừa bảo toàn lịch sử giao dịch và báo cáo doanh thu:
* **Quan hệ danh mục**: `Provider -> Services` và `Service -> Schedules` vẫn áp dụng xóa cascade (xóa nhà cung cấp sẽ xóa các dịch vụ và lịch thuộc nhà cung cấp đó; xóa dịch vụ sẽ xóa các lịch thuộc dịch vụ đó).
* **Không xóa bản ghi `bookings`**: Hệ thống vẫn cho phép xóa `User` (trừ Admin theo BR-01), `Provider`, `Service`, `Schedule` ngay cả khi đang có booking ở trạng thái `PENDING` hoặc `CONFIRMED`, nhưng **trước khi xóa bản ghi cha (trong cùng transaction)** phải xử lý trạng thái các booking liên quan (thuộc `customer_id` nếu xóa User, hoặc thuộc `schedule_id` liên kết nếu xóa Schedule/Service/Provider) theo quy tắc:
  * Nếu booking đang **`PENDING`**: tự động chuyển sang **`REJECTED`** (`rejected_at = now`, `processed_by_id` = ID người thực hiện lệnh xóa, `cancellation_fee_ratio = 0`) và ghi nhận lý do hệ thống vào `side_note`.
  * Nếu booking đang **`CONFIRMED`**: đối chiếu thời điểm xóa với thời điểm bắt đầu của lịch (`scheduleStart` theo múi giờ `+07:00`):
    * Nếu lịch **đã hoặc đang diễn ra** (`now >= scheduleStart`): **giữ nguyên trạng thái `CONFIRMED`** để bảo toàn doanh thu thực tế.
    * Nếu lịch **chưa diễn ra** (`now < scheduleStart`): tự động chuyển sang **`CANCELLED`** (`cancelled_at = now`, `processed_by_id` = ID người thực hiện lệnh xóa, `cancellation_fee_ratio = 0`, miễn phí hủy cho khách) và ghi nhận lý do hệ thống vào `side_note`.
  * Các booking đã ở trạng thái `CANCELLED` hoặc `REJECTED` trước đó được giữ nguyên.
* **Tách liên kết (`ON DELETE SET NULL`) & Snapshot**: Sau khi cập nhật trạng thái booking xong mới xóa bản ghi cha; `bookings.customer_id` (khi xóa User) hoặc `bookings.schedule_id` (khi xóa Schedule/Service/Provider) tự động chuyển về `NULL`, thông tin ngữ cảnh tối thiểu được bảo toàn qua 4 cột snapshot (`customer_email_snapshot`, `service_name_snapshot`, `provider_name_snapshot`, `schedule_date_snapshot`).
* *(Lưu ý khi xóa `User`)*: Các booking mà người dùng đó từng đóng vai trò người xử lý (`processed_by_id`) chỉ chuyển `processed_by_id` về `NULL`, không thay đổi trạng thái booking.

### BR-05: Trùng lịch dịch vụ (Chống chồng lấn thời gian xuyên ngày - Time Overlap Validation)
* Trong cùng một dịch vụ, không được phép tạo các lịch có khoảng thời gian `[Thời điểm bắt đầu, Thời điểm kết thúc]` giao thoa (chồng lấn) với nhau.
* Quy tắc kiểm tra chồng lấn áp dụng trên trục thời gian liên tục (`start_datetime` đến `end_datetime = start_datetime + duration`), áp dụng cho cả các lịch trong cùng ngày lẫn các lịch kéo dài xuyên giữa nhiều ngày.

### BR-06: Phân quyền hiển thị danh sách Bookings khi tra cứu Lịch hẹn (Schedule Bookings Visibility)
Khi tra cứu danh sách lịch hẹn (`GET /schedules`), tra cứu lịch biểu Gantt (`GET /schedules/timeline`) hoặc xem chi tiết một lịch hẹn (`GET /schedules/:id`), hệ thống trả về kèm theo danh sách `bookings` tương ứng với lịch đó dựa trên cơ chế phân quyền (RBAC):
* **Nhân viên (Staff) & Quản trị viên (Admin)**: Trả về **mọi bookings** (toàn bộ các đặt chỗ của tất cả khách hàng) phát sinh trong lịch đó nhằm phục vụ việc quản trị, kiểm soát và vận hành.
* **Khách hàng (Customer)**: Trả về **mọi bookings của bản thân** (chỉ các đặt chỗ do chính khách hàng đó thực hiện) trong lịch đó. Tuyệt đối không để lộ thông tin booking của khách hàng khác nhằm bảo mật quyền riêng tư.
* **Khách vãng lai (Guest - Chưa đăng nhập)**: Tuyệt đối **không kèm theo bất kỳ thông tin booking nào** (danh sách bookings rỗng `[]`), chỉ xem được thông tin chung của lịch và số chỗ còn trống.

---

## 2. DANH SÁCH CA SỬ DỤNG (USE CASE LIST)

| Mã UC | Tên Ca sử dụng | Tác nhân (Actor) | Mô tả tóm tắt |
| :--- | :--- | :--- | :--- |
| **UC-01** | Đăng ký tài khoản | Khách vãng lai (Guest) | Đăng ký tài khoản Khách hàng mới bằng tên, email, mật khẩu |
| **UC-02** | Đăng nhập hệ thống | 3 Vai trò (Admin, Staff, Customer) | Đăng nhập bằng email và mật khẩu |
| **UC-03** | Quản lý tài khoản | Admin | Xem danh sách, thêm, sửa, reset mật khẩu, xóa tài khoản Customer/Staff |
| **UC-04** | Xem, tìm kiếm dịch vụ | Mọi người (Không cần đăng nhập) | Xem danh sách dịch vụ, tìm kiếm theo tên, xem chi tiết và lịch còn trống |
| **UC-05** | Quản lý nhà cung cấp | Khách vãng lai, Customer, Staff, Admin | Khách vãng lai/Customer/Staff/Admin xem danh sách và chi tiết nhà cung cấp; Staff thêm, sửa, xóa thông tin nhà cung cấp dịch vụ |
| **UC-06** | Quản lý dịch vụ | Staff | Thêm mới, chỉnh sửa thông tin, xóa dịch vụ |
| **UC-07** | Quản lý lịch & số chỗ trống | Khách vãng lai, Customer, Staff, Admin | Xem danh sách/chi tiết lịch kèm bookings theo phân quyền (Staff: tất cả, Customer: của bản thân, Guest: không kèm); Staff tạo, sửa, xóa lịch |
| **UC-08** | Đặt lịch dịch vụ | Customer | Chọn dịch vụ, chọn lịch và số lượng chỗ cần đặt |
| **UC-09** | Xem lịch sử booking | Customer, Staff | Customer xem booking cá nhân; Staff xem tất cả booking hệ thống |
| **UC-10** | Xác nhận / Từ chối booking | Staff | Duyệt hoặc từ chối các booking đang chờ xử lý |
| **UC-11** | Hủy booking | Customer, Staff | Hủy booking đang chờ hoặc đã xác nhận, áp dụng tính phí hủy |
| **UC-12** | Báo cáo tổng quan booking | Staff | Thống kê số lượng booking theo trạng thái và theo tháng, tính doanh thu |

---

## 3. ĐẶC TẢ CHI TIẾT CA SỬ DỤNG (USE CASE SPECIFICATIONS)

### UC-01: Đăng ký tài khoản
* **Tác nhân**: Khách vãng lai (Guest)
* **Tiền điều kiện**: Người dùng chưa đăng nhập.
* **Luồng chính**:
  1. Người dùng nhập các thông tin đăng ký gồm: Họ và tên, Email, Mật khẩu.
  2. Hệ thống kiểm tra tính hợp lệ của thông tin và kiểm tra email chưa tồn tại trong hệ thống.
  3. Hệ thống tạo tài khoản mới với vai trò là Khách hàng (Customer).
  4. Hệ thống thông báo đăng ký thành công và hiển thị thông tin tài khoản vừa tạo (không bao gồm mật khẩu).
* **Luồng phụ / Ngoại lệ**:
  * Nếu thông tin không hợp lệ hoặc email đã tồn tại: Hệ thống hiển thị thông báo lỗi tương ứng và yêu cầu nhập lại.

---

### UC-02: Đăng nhập hệ thống
* **Tác nhân**: Admin, Staff, Customer
* **Tiền điều kiện**: Không có.
* **Luồng chính**:
  1. Người dùng nhập Email và Mật khẩu.
  2. Hệ thống kiểm tra tài khoản tồn tại và so khớp mật khẩu.
  3. Hệ thống xác thực thành công, cấp quyền truy cập và chuyển hướng người dùng theo đúng vai trò.
* **Luồng phụ / Ngoại lệ**:
  * Nếu email hoặc mật khẩu không đúng: Hệ thống thông báo lỗi đăng nhập không thành công.

---

### UC-03: Quản lý tài khoản
* **Tác nhân**: Quản trị viên (Admin)
* **Tiền điều kiện**: Đã đăng nhập với vai trò Admin.
* **Nghiệp vụ chi tiết**:
  * **Xem, tìm kiếm, lọc danh sách tài khoản**:
    * Admin lọc danh sách theo điều kiện (vai trò Customer hoặc Staff) hoặc tìm kiếm theo từ khóa (tên, email).
    * Hệ thống trả về danh sách tài khoản phân trang (không hiển thị mật khẩu).
  * **Xem chi tiết tài khoản**:
    * Admin chọn xem một tài khoản cụ thể theo mã định danh.
    * *Luồng chính*: Hệ thống hiển thị đầy đủ thông tin tài khoản.
    * *Ngoại lệ*: Nếu tài khoản không tồn tại, hệ thống thông báo lỗi không tìm thấy.
  * **Thêm tài khoản mới**:
    * Admin nhập tên, email, mật khẩu và chọn vai trò (Customer hoặc Staff).
    * *Luồng chính*: Hệ thống kiểm tra thông tin hợp lệ, email chưa tồn tại, tạo tài khoản mới và thông báo thành công.
    * *Ngoại lệ*: Nếu thông tin không hợp lệ, email bị trùng, hoặc cố tình chọn vai trò Admin, hệ thống từ chối tạo và thông báo lỗi.
  * **Chỉnh sửa tài khoản**:
    * Admin cập nhật thông tin tên, email hoặc vai trò (Customer/Staff) của tài khoản được chọn.
    * *Luồng chính*: Hệ thống kiểm tra email không trùng với người khác, cập nhật thông tin và thông báo thành công.
    * *Ngoại lệ*: Nếu tài khoản không tồn tại, dữ liệu không hợp lệ, email bị trùng, hoặc sửa tài khoản Admin, hệ thống từ chối cập nhật.
  * **Reset mật khẩu**:
    * Admin nhập mật khẩu mới cho tài khoản cần đổi.
    * *Luồng chính*: Hệ thống kiểm tra mật khẩu hợp lệ, cập nhật mật khẩu mới và thông báo thành công.
    * *Ngoại lệ*: Nếu tài khoản không tồn tại hoặc mật khẩu mới không hợp lệ, hệ thống báo lỗi.
  * **Xóa tài khoản**:
    * Admin yêu cầu xóa một tài khoản.
    * *Luồng chính*: Hệ thống đưa ra cảnh báo về ảnh hưởng tới các booking liên kết; sau khi xác nhận, trong cùng transaction hệ thống xử lý các booking của tài khoản theo quy tắc **BR-04** (`PENDING -> REJECTED`, `CONFIRMED` chưa diễn ra `-> CANCELLED` không phí hủy kèm lý do hệ thống, `CONFIRMED` đã/đang diễn ra giữ nguyên), sau đó xóa tài khoản (khóa ngoại `customer_id` và `processed_by_id` trên `bookings` chuyển về `NULL`, lịch sử booking vẫn được giữ lại).
    * *Ngoại lệ*:
      * Nếu tài khoản yêu cầu xóa là Admin: Hệ thống tuyệt đối từ chối và thông báo không được phép xóa tài khoản Admin.
      * Nếu tài khoản không tồn tại: Hệ thống thông báo lỗi không tìm thấy.

---

### UC-04: Xem, tìm kiếm, lọc dịch vụ
* **Tác nhân**: Mọi người dùng (Khách vãng lai, Customer, Staff, Admin)
* **Tiền điều kiện**: Không yêu cầu đăng nhập.
* **Nghiệp vụ chi tiết**:
  * **Xem và tìm kiếm danh sách dịch vụ**:
    * Người dùng xem danh sách dịch vụ, tìm kiếm theo tên dịch vụ hoặc lọc theo nhà cung cấp.
    * Hệ thống hiển thị danh sách dịch vụ phân trang kèm thông tin nhà cung cấp tương ứng.
  * **Xem chi tiết dịch vụ**:
    * Người dùng chọn một dịch vụ cụ thể.
    * *Luồng chính*: Hệ thống hiển thị chi tiết thông tin dịch vụ, nhà cung cấp và danh sách các lịch kèm số chỗ còn trống sắp diễn ra.
    * *Ngoại lệ*: Nếu dịch vụ không tồn tại, hệ thống báo lỗi không tìm thấy.

---

### UC-05: Quản lý nhà cung cấp
* **Tác nhân**: Mọi người dùng (Khách vãng lai, Customer, Staff, Admin) cho thao tác xem; Nhân viên (Staff, Admin) cho thao tác quản trị (thêm, sửa, xóa).
* **Tiền điều kiện**: Không yêu cầu đăng nhập khi xem danh sách/chi tiết nhà cung cấp; đã đăng nhập với vai trò Staff hoặc Admin khi thêm, sửa, xóa.
* **Nghiệp vụ chi tiết**:
  * **Xem danh sách nhà cung cấp**: Người dùng (Khách vãng lai, Customer, Staff, Admin) xem danh sách phân trang, tìm kiếm theo tên.
  * **Xem chi tiết nhà cung cấp**: Người dùng xem thông tin chi tiết của nhà cung cấp kèm danh sách các dịch vụ của nhà cung cấp đó. Ngoại lệ: Báo lỗi nếu nhà cung cấp không tồn tại.
  * **Thêm nhà cung cấp mới**: Nhân viên nhập tên, email, số điện thoại, địa chỉ. Hệ thống kiểm tra tên/email không trùng lặp và tạo mới. Ngoại lệ: Báo lỗi nếu thông tin không hợp lệ hoặc bị trùng lặp.
  * **Chỉnh sửa nhà cung cấp**: Nhân viên cập nhật thông tin nhà cung cấp. Hệ thống kiểm tra tính hợp lệ và lưu lại. Ngoại lệ: Báo lỗi nếu không tìm thấy hoặc trùng lặp thông tin với nhà cung cấp khác.
  * **Xóa nhà cung cấp**:
    * *Luồng chính*: Hệ thống kiểm tra nếu còn dịch vụ/lịch/booking liên kết, đưa ra cảnh báo và trong cùng transaction xử lý trạng thái các booking liên quan theo quy tắc **BR-04** (`PENDING -> REJECTED`, `CONFIRMED` chưa diễn ra `-> CANCELLED` không phí hủy kèm lý do hệ thống, `CONFIRMED` đã/đang diễn ra giữ nguyên), sau đó xóa toàn bộ dịch vụ (kèm lịch) và xóa nhà cung cấp (`bookings.schedule_id` chuyển về `NULL`, dữ liệu booking được bảo toàn).
    * *Ngoại lệ*: Báo lỗi nếu nhà cung cấp không tồn tại.

---

### UC-06: Quản lý dịch vụ
* **Tác nhân**: Nhân viên (Staff)
* **Tiền điều kiện**: Đã đăng nhập với vai trò Staff.
* **Nghiệp vụ chi tiết**:
  * **Thêm dịch vụ mới**:
    * Nhân viên chọn nhà cung cấp và nhập thông tin dịch vụ (tên, mô tả, giá dịch vụ).
    * *Luồng chính*: Hệ thống kiểm tra nhà cung cấp tồn tại, thông tin dịch vụ hợp lệ và tạo dịch vụ mới.
    * *Ngoại lệ*: Báo lỗi nếu nhà cung cấp không tồn tại hoặc thông tin dịch vụ không hợp lệ.
  * **Chỉnh sửa dịch vụ**:
    * Nhân viên cập nhật thông tin dịch vụ và nhà cung cấp liên kết.
    * *Luồng chính*: Hệ thống kiểm tra thông tin hợp lệ và cập nhật dữ liệu dịch vụ.
    * *Ngoại lệ*: Báo lỗi nếu không tìm thấy dịch vụ/nhà cung cấp hoặc thông tin không hợp lệ.
  * **Xóa dịch vụ**:
    * *Luồng chính*: Hệ thống kiểm tra, cảnh báo nếu còn lịch và booking liên kết; trong cùng transaction xử lý trạng thái các booking của dịch vụ theo quy tắc **BR-04** (`PENDING -> REJECTED`, `CONFIRMED` chưa diễn ra `-> CANCELLED` không phí hủy kèm lý do hệ thống, `CONFIRMED` đã/đang diễn ra giữ nguyên), sau đó xóa toàn bộ lịch của dịch vụ và xóa dịch vụ (`bookings.schedule_id` chuyển về `NULL`, dữ liệu booking được bảo toàn).
    * *Ngoại lệ*: Báo lỗi nếu dịch vụ không tồn tại.

---

### UC-07: Quản lý lịch & số chỗ trống
* **Tác nhân**: Khách vãng lai (Guest), Khách hàng (Customer), Nhân viên (Staff), Quản trị viên (Admin)
* **Tiền điều kiện**:
  * Đối với hành động tra cứu/xem lịch: Không bắt buộc đăng nhập (cho phép Guest, Customer, Staff, Admin).
  * Đối với hành động tạo mới, cập nhật, xóa lịch: Đã đăng nhập với vai trò Staff hoặc Admin.
* **Nghiệp vụ chi tiết**:
  * **Xem danh sách lịch**:
    * Người dùng xem lịch biểu trực quan dạng Gantt Chart hoặc danh sách, lọc theo dịch vụ, theo ngày hoặc theo khoảng thời gian (`fromDate` - `toDate`), xem số chỗ đã đặt và số chỗ còn trống.
    * Hệ thống hỗ trợ hiển thị các lịch đơn ngày cũng như các lịch kéo dài xuyên qua nhiều ngày liên tiếp.
    * *Quy tắc trả về danh sách bookings đi kèm (BR-06)*:
      * **Đối với Nhân viên (Staff / Admin)**: Trả về kèm theo **toàn bộ danh sách bookings** trong từng khung giờ lịch đó để theo dõi và vận hành.
      * **Đối với Khách hàng (Customer)**: Trả về kèm theo **danh sách các booking của chính bản thân** trong từng khung giờ lịch đó (không nhìn thấy booking của khách hàng khác).
      * **Đối với Khách vãng lai (Guest)**: **Không kèm theo bất kỳ thông tin booking nào** (danh sách bookings rỗng `[]`).
  * **Xem lịch biểu Gantt theo khoảng thời gian & danh sách dịch vụ (Timeline)**:
    * Người dùng xem toàn bộ lịch hẹn phục vụ hiển thị biểu đồ thời gian Gantt bằng cách lọc bắt buộc theo danh sách mã dịch vụ (`serviceIds`: tối thiểu 1 và tối đa 10 dịch vụ) và khoảng thời gian (`fromDate` - `toDate`: tối đa 10 ngày lịch bao gồm cả 2 đầu, tức `toDate - fromDate <= 9` ngày và `fromDate <= toDate`).
    * Chức năng **không phân trang**, trả về toàn bộ các lịch (bao gồm cả lịch đơn ngày và lịch kéo dài xuyên nhiều ngày có thời gian giao thoa với khoảng `[fromDate, toDate]`) thuộc danh sách dịch vụ được chọn.
    * Do mỗi lịch hẹn có thời lượng tối thiểu 1 giờ (`duration >= 1`), số lượng bản ghi tối đa trên lý thuyết trả về trong một lần truy vấn là `10 (ngày) × 10 (dịch vụ) × 24 (giờ) = 2.400` lịch hẹn.
    * *Quy tắc trả về danh sách bookings đi kèm (BR-06)*: Áp dụng tương tự như chức năng **Xem danh sách lịch** (**Staff / Admin**: toàn bộ bookings; **Customer**: chỉ các booking của chính bản thân; **Guest**: mảng rỗng `[]`).
    * *Ngoại lệ*: Báo lỗi dữ liệu đầu vào không hợp lệ (`400 Bad Request`) nếu thiếu tham số bắt buộc, `fromDate > toDate`, khoảng thời gian vượt quá 10 ngày (`toDate - fromDate > 9` ngày), hoặc số lượng dịch vụ trong `serviceIds` nhỏ hơn 1 hoặc vượt quá 10.
  * **Xem chi tiết lịch**:
    * Người dùng xem chi tiết lịch theo mã định danh (dịch vụ, ngày bắt đầu, giờ bắt đầu, thời lượng tính theo giờ, thời điểm kết thúc xuyên ngày, tổng số chỗ, chỗ đã đặt, chỗ còn trống).
    * *Quy tắc trả về danh sách bookings đi kèm (BR-06)*:
      * **Đối với Nhân viên (Staff / Admin)**: Trả về chi tiết lịch kèm **toàn bộ danh sách bookings** trong khung giờ đó.
      * **Đối với Khách hàng (Customer)**: Trả về chi tiết lịch kèm **danh sách các booking của chính bản thân** trong khung giờ đó.
      * **Đối với Khách vãng lai (Guest)**: Trả về chi tiết lịch và số chỗ còn trống, **tuyệt đối không kèm theo thông tin booking nào** (danh sách bookings rỗng `[]`).
    * *Ngoại lệ*: Báo lỗi nếu không tìm thấy lịch.
  * **Thêm lịch mới**:
    * Nhân viên chọn dịch vụ, ngày bắt đầu, giờ bắt đầu, thời lượng (`duration` tính theo giờ, cho phép giá trị kéo dài xuyên nhiều ngày) và tổng số chỗ tối đa.
    * *Luồng chính*: Hệ thống kiểm tra dịch vụ tồn tại, thời điểm bắt đầu lịch (`date` + `startTime` theo múi giờ nghiệp vụ `+07:00`) phải ở tương lai (`now < scheduleStart`), không bị trùng/chồng lấn thời gian trên trục thời gian liên tục với lịch khác của cùng dịch vụ (áp dụng quy tắc chống chồng lấn thời gian xuyên ngày BR-05), sau đó tạo lịch mới.
    * *Ngoại lệ*: Báo lỗi nếu dịch vụ không tồn tại, thời điểm bắt đầu ở quá khứ (bao gồm cùng ngày nhưng đã qua giờ bắt đầu), thông tin không hợp lệ hoặc bị trùng lịch.
  * **Chỉnh sửa lịch**:
    * Nhân viên cập nhật thời gian bắt đầu, thời lượng và số chỗ tối đa của lịch.
    * *Luồng chính*: Hệ thống kiểm tra khoảng thời gian mới không chồng lấn với lịch khác của cùng dịch vụ và số chỗ tối đa mới không được nhỏ hơn số chỗ đã đặt trước đó, sau đó cập nhật lịch.
    * *Ngoại lệ*: Báo lỗi nếu không tìm thấy lịch, bị trùng lịch, hoặc số chỗ mới nhỏ hơn số chỗ đã đặt.
  * **Xóa lịch**:
    * *Luồng chính*: Hệ thống cảnh báo nếu còn booking liên kết; trong cùng transaction xử lý trạng thái các booking của lịch theo quy tắc **BR-04** (`PENDING -> REJECTED`, `CONFIRMED` chưa diễn ra `-> CANCELLED` không phí hủy kèm lý do hệ thống, `CONFIRMED` đã/đang diễn ra giữ nguyên), sau đó xóa lịch (`bookings.schedule_id` chuyển về `NULL`, dữ liệu booking được bảo toàn).
    * *Ngoại lệ*: Báo lỗi nếu lịch không tồn tại.

---

### UC-08: Đặt lịch dịch vụ
* **Tác nhân**: Khách hàng (Customer)
* **Tiền điều kiện**: Đã đăng nhập với vai trò Customer.
* **Luồng chính**:
  1. Khách hàng chọn dịch vụ, chọn lịch hẹn cụ thể và chọn số lượng chỗ cần đặt.
  2. Hệ thống kiểm tra dịch vụ và lịch có tồn tại, đồng thời kiểm tra lịch chưa bắt đầu (`now < scheduleStart` theo múi giờ `+07:00`), tính số chỗ còn trống của lịch.
  3. Hệ thống kiểm tra số chỗ còn trống có đủ đáp ứng số lượng khách yêu cầu hay không.
  4. Hệ thống tính tổng chi phí dịch vụ dựa trên số lượng đặt.
  5. Hệ thống tạm thời giữ chỗ (cộng dồn số lượng đặt vào số chỗ đã đặt của lịch), lưu snapshot đơn giá (`unit_price_snapshot`) cùng 4 trường ngữ cảnh tối thiểu (`customer_email_snapshot`, `service_name_snapshot`, `provider_name_snapshot`, `schedule_date_snapshot`) và tạo bản ghi booking ở trạng thái **Chờ xử lý (PENDING)** với `cancellation_fee_ratio = 0`.
  6. Hệ thống hiển thị thông tin xác nhận đặt lịch thành công cùng chi phí tạm tính.
* **Luồng phụ / Ngoại lệ**:
  * Nếu dịch vụ hoặc lịch không tồn tại: Báo lỗi không tìm thấy.
  * Nếu lịch hẹn đã bắt đầu hoặc đã kết thúc (`now >= scheduleStart`): Hệ thống từ chối đặt và báo lỗi.
  * Nếu số lượng đặt không hợp lệ hoặc vượt quá số chỗ trống còn lại: Hệ thống từ chối đặt và thông báo lịch đã hết chỗ hoặc không đủ số lượng yêu cầu.

---

### UC-09: Xem lịch sử booking
* **Tác nhân**: Customer, Staff
* **Tiền điều kiện**: Đã đăng nhập vào hệ thống.
* **Nghiệp vụ chi tiết**:
  * **Đối với Khách hàng (Customer)**:
    * *Xem danh sách*: Khách hàng chỉ xem được danh sách các booking do chính mình đặt, có thể lọc theo trạng thái booking.
    * *Xem chi tiết*: Khách hàng xem thông tin chi tiết một booking của mình. Nếu booking thuộc về người khác, hệ thống từ chối truy cập và báo lỗi không có quyền.
  * **Đối với Nhân viên (Staff)**:
    * *Xem danh sách*: Nhân viên xem được danh sách phân trang của tất cả booking trong hệ thống, có thể tìm kiếm và lọc theo trạng thái, ngày hoặc dịch vụ.
    * *Xem chi tiết*: Nhân viên có quyền xem chi tiết bất kỳ booking nào trong hệ thống kèm thông tin khách hàng, dịch vụ, lịch và thông tin người xử lý (nếu có). Trường hợp khách hàng hoặc lịch/dịch vụ/nhà cung cấp gốc đã bị xóa (`customerId = null` hoặc `scheduleId = null`), hệ thống vẫn hiển thị đầy đủ lịch sử booking dựa trên dữ liệu snapshot đã lưu (`customer_email_snapshot`, `service_name_snapshot`, `provider_name_snapshot`, `schedule_date_snapshot`).
  * **Ngoại lệ chung**: Báo lỗi không tìm thấy nếu mã booking không tồn tại.

---

### UC-10: Xác nhận / Từ chối booking
* **Tác nhân**: Nhân viên (Staff)
* **Tiền điều kiện**: Đã đăng nhập với vai trò Staff.
* **Nghiệp vụ chi tiết**:
  * **Xác nhận booking (Confirm)**:
    * Nhân viên chọn xác nhận một booking đang ở trạng thái Chờ xử lý.
    * *Luồng chính*: Hệ thống kiểm tra booking đang ở trạng thái Chờ xử lý (`PENDING`) và lịch hẹn chưa bắt đầu (`now < scheduleStart` theo múi giờ `+07:00`), chuyển trạng thái booking sang **Đã xác nhận (CONFIRMED)**, ghi nhận thời điểm xác nhận và thông báo thành công.
    * *Ngoại lệ*: Báo lỗi nếu booking không tồn tại, trạng thái booking hiện tại không phải là Chờ xử lý, hoặc lịch hẹn đã/đang diễn ra (`now >= scheduleStart`).
  * **Từ chối booking (Reject)**:
    * Nhân viên chọn từ chối một booking đang Chờ xử lý và nhập lý do từ chối.
    * *Luồng chính*: Hệ thống kiểm tra booking đang ở trạng thái `PENDING` và lịch hẹn chưa bắt đầu (`now < scheduleStart` theo múi giờ `+07:00`), chuyển trạng thái sang **Đã từ chối (REJECTED)**, lưu lý do từ chối và lập tức hoàn lại số chỗ trống cho lịch tương ứng.
    * *Ngoại lệ*: Báo lỗi nếu booking không tồn tại, trạng thái booking không phải là Chờ xử lý, hoặc lịch hẹn đã/đang diễn ra (`now >= scheduleStart`).

---

### UC-11: Hủy booking
* **Tác nhân**: Customer, Staff
* **Tiền điều kiện**: Đã đăng nhập vào hệ thống.
* **Nghiệp vụ chi tiết**:
  * **Khách hàng yêu cầu hủy**:
    * Khách hàng chọn booking cần hủy và nhập lý do hủy.
    * *Luồng chính*:
      1. Hệ thống kiểm tra booking phải thuộc sở hữu của khách hàng đó.
      2. Hệ thống kiểm tra trạng thái booking phải là Chờ xử lý (`PENDING`) hoặc Đã xác nhận (`CONFIRMED`) và lịch hẹn chưa bắt đầu (`now < scheduleStart` theo múi giờ `+07:00`).
      3. Nếu booking đang `PENDING`: Không tính phí hủy (`cancellation_fee_ratio = 0`, phí hủy bằng 0).
      4. Nếu booking đã `CONFIRMED`: Tính phí hủy 10% tổng giá trị booking (`cancellation_fee_ratio = 0.1`) tính từ thời điểm xác nhận.
      5. Hệ thống hoàn lại số chỗ trống cho lịch, chuyển trạng thái booking sang **Đã hủy (CANCELLED)**, ghi nhận người xử lý là Khách hàng và thông báo chi tiết phí hủy.
    * *Ngoại lệ*:
      * Nếu booking không thuộc sở hữu của khách hàng: Hệ thống từ chối và báo lỗi không có quyền.
      * Nếu booking đang ở trạng thái khác (đã bị từ chối hoặc đã bị hủy trước đó): Báo lỗi trạng thái không hợp lệ để hủy.
      * Nếu lịch hẹn đã hoặc đang diễn ra (`now >= scheduleStart`): Hệ thống từ chối và báo lỗi không thể hủy booking trong quá khứ/đang diễn ra.
  * **Nhân viên yêu cầu hủy**:
    * Nhân viên chọn booking cần hủy và nhập lý do hủy vận hành.
    * *Luồng chính*:
      1. Hệ thống kiểm tra trạng thái booking phải là `PENDING` hoặc `CONFIRMED` và lịch hẹn chưa bắt đầu (`now < scheduleStart` theo múi giờ `+07:00`).
      2. Hệ thống không tính phí hủy đối với khách hàng (`cancellation_fee_ratio = 0`, phí hủy bằng 0).
      3. Hệ thống hoàn lại số chỗ trống cho lịch, chuyển trạng thái booking sang **Đã hủy (CANCELLED)**, ghi nhận người hủy là Nhân viên.
    * *Ngoại lệ*: Báo lỗi nếu booking không tồn tại, trạng thái không hợp lệ để hủy, hoặc lịch hẹn đã/đang diễn ra (`now >= scheduleStart`).

---

### UC-12: Báo cáo tổng quan booking
* **Tác nhân**: Nhân viên (Staff)
* **Tiền điều kiện**: Đã đăng nhập với vai trò Staff.
* **Nghiệp vụ chi tiết**:
  * **Báo cáo theo trạng thái booking**:
    * Nhân viên gửi điều kiện lọc theo khoảng thời gian và dịch vụ. *(Lưu ý: khi lọc theo `serviceId`, hệ thống chỉ thống kê các booking có lịch hẹn liên kết với dịch vụ đó còn tồn tại; khi không lọc `serviceId`, thống kê bao gồm toàn bộ booking kể cả các booking có lịch/dịch vụ đã bị xóa).*
    * Hệ thống tổng hợp và trả về thống kê số lượng cùng tỷ lệ phần trăm theo từng trạng thái: Chờ xử lý, Đã xác nhận, Đã hủy, Đã từ chối.
  * **Báo cáo theo tháng và Doanh thu**:
    * Nhân viên chọn năm cần xem báo cáo.
    * Hệ thống thống kê số lượng booking phát sinh và tổng doanh thu thực tế theo từng tháng trong năm.
    * *Quy tắc tính doanh thu tháng*: Doanh thu được tính bằng Tổng tiền của các booking Đã xác nhận (`CONFIRMED`) cộng với Phí phạt hủy thu được từ các booking `CANCELLED` có phát sinh tỷ lệ phí hủy (`unit_price_snapshot * quantity * cancellation_fee_ratio` với `cancellation_fee_ratio > 0`), đảm bảo chính xác ngay cả khi tài khoản khách hàng hoặc lịch/dịch vụ đã bị xóa.
