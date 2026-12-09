import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Can } from '@nestjs/authorization';
import { CurrentUser } from '@nestjs/authentication';
import { RolePolicy } from '../../../../common';
import { UserRole } from '../../../users/domain/enums/user-role.enum';
import { AuthenticatedUserPayload } from '../../../auth/application/dto/authentication-user-payload.dto';
import { BookingsService } from '../../application/services/bookings.service';
import {
  BookingDetailResponseDto,
  BookingPaginationResponseDto,
  BookingQueryDto,
  CancelBookingDto,
  ConfirmBookingDto,
  CreateBookingDto,
  RejectBookingDto,
} from '../dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  /**
   * Đặt lịch dịch vụ mới (UC-08, BR-02).
   * Quyền hạn: Customer.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Đặt lịch dịch vụ mới (Customer)',
    description:
      'Khách hàng chọn lịch và số lượng chỗ cần đặt. Hệ thống kiểm tra chỗ trống, tạm giữ chỗ, snapshot đơn giá và tạo booking ở trạng thái PENDING.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Đặt lịch thành công, đã tạm giữ chỗ với trạng thái PENDING',
    type: BookingDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Số lượng đặt không hợp lệ (nhỏ hơn 1)',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Người dùng không phải là Customer',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy khung giờ lịch hẹn',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'Số chỗ trống không đủ đáp ứng số lượng yêu cầu đặt chỗ (hết chỗ)',
  })
  @Can(RolePolicy, 'hasRole', () => [[UserRole.CUSTOMER]])
  async create(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingDetailResponseDto> {
    const booking = await this.bookingsService.create(user.id!, dto, user.email);
    return BookingDetailResponseDto.fromEntity(booking);
  }

  /**
   * Xem lịch sử booking cá nhân (UC-09).
   * Quyền hạn: Customer.
   */
  @Get('my-bookings')
  @ApiOperation({
    summary: 'Xem lịch sử booking cá nhân (Customer)',
    description: 'Khách hàng xem danh sách các booking do chính mình đặt.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Danh sách booking cá nhân kèm phân trang',
    type: BookingPaginationResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập',
  })
  @Can(RolePolicy, 'hasRole', () => [[UserRole.CUSTOMER]])
  async findMyBookings(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Query() query: BookingQueryDto,
  ): Promise<BookingPaginationResponseDto> {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);
    const [bookings, total] = await this.bookingsService.findMyBookings(
      user.id!,
      page,
      limit,
      query.status,
    );
    return BookingPaginationResponseDto.from(bookings, total, page, limit);
  }

  /**
   * Quản lý toàn bộ booking hệ thống (UC-09).
   * Quyền hạn: Staff, Admin.
   */
  @Get()
  @ApiOperation({
    summary: 'Quản lý toàn bộ booking hệ thống (Staff/Admin)',
    description:
      'Nhân viên/Admin xem toàn bộ booking trong hệ thống, tìm kiếm, lọc theo ngày, dịch vụ, trạng thái.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Danh sách booking toàn hệ thống kèm phân trang',
    type: BookingPaginationResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa xác thực',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Không có quyền truy cập',
  })
  @Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
  async findAll(
    @Query() query: BookingQueryDto,
  ): Promise<BookingPaginationResponseDto> {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);
    const [bookings, total] = await this.bookingsService.findAll({
      page,
      limit,
      status: query.status,
      serviceId: query.serviceId,
      customerId: query.customerId,
      date: query.date,
    });
    return BookingPaginationResponseDto.from(bookings, total, page, limit);
  }

  /**
   * Xem chi tiết booking (UC-09).
   * Quyền hạn: Customer (Chính chủ), Staff, Admin.
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết booking (Customer chính chủ, Staff/Admin)',
    description:
      'Xem chi tiết một booking. Khách hàng chỉ xem được booking của mình; Nhân viên và Admin xem được bất kỳ booking nào.',
  })
  @ApiParam({ name: 'id', description: 'ID booking', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Thông tin chi tiết booking',
    type: BookingDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Khách hàng cố tình xem booking của người khác',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy mã booking',
  })
  @Can(RolePolicy, 'hasRole', () => [
    [UserRole.CUSTOMER, UserRole.STAFF, UserRole.ADMIN],
  ])
  async findById(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUserPayload,
  ): Promise<BookingDetailResponseDto> {
    const booking = await this.bookingsService.findById(id, {
      id: user.id,
      role: user.role,
    });
    return BookingDetailResponseDto.fromEntity(booking);
  }

  /**
   * Xác nhận duyệt booking (UC-10, BR-02).
   * Quyền hạn: Staff, Admin.
   */
  @Patch(':id/confirm')
  @ApiOperation({
    summary: 'Xác nhận duyệt booking (Staff/Admin)',
    description:
      'Nhân viên xác nhận duyệt một booking đang ở trạng thái PENDING. Chuyển sang CONFIRMED, ghi nhận confirmed_at.',
  })
  @ApiParam({ name: 'id', description: 'ID booking cần duyệt', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Booking được duyệt thành công sang trạng thái CONFIRMED',
    type: BookingDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Người dùng không có quyền Staff/Admin',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy booking',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Booking hiện tại không ở trạng thái PENDING',
  })
  @Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
  async confirm(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: ConfirmBookingDto,
  ): Promise<BookingDetailResponseDto> {
    const booking = await this.bookingsService.confirm(
      id,
      user.id ?? null,
      dto,
    );
    return BookingDetailResponseDto.fromEntity(booking);
  }

  /**
   * Từ chối booking (UC-10, BR-02).
   * Quyền hạn: Staff, Admin.
   */
  @Patch(':id/reject')
  @ApiOperation({
    summary: 'Từ chối booking (Staff/Admin)',
    description:
      'Nhân viên từ chối booking đang PENDING. Chuyển sang REJECTED, lưu lý do từ chối vào side_note, ghi nhận rejected_at, và lập tức hoàn trả số chỗ trống cho lịch.',
  })
  @ApiParam({ name: 'id', description: 'ID booking cần từ chối', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Từ chối booking thành công, đã hoàn trả số chỗ trống về lịch',
    type: BookingDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Thiếu lý do từ chối',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Không có quyền thao tác',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy booking',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Booking không ở trạng thái PENDING',
  })
  @Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
  async reject(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: RejectBookingDto,
  ): Promise<BookingDetailResponseDto> {
    const booking = await this.bookingsService.reject(
      id,
      user.id ?? null,
      dto,
    );
    return BookingDetailResponseDto.fromEntity(booking);
  }

  /**
   * Hủy booking (UC-11, BR-02, BR-03).
   * Quyền hạn: Customer (Chính chủ booking), Staff, Admin.
   */
  @Patch(':id/cancel')
  @ApiOperation({
    summary: 'Hủy booking (Customer chính chủ, Staff/Admin)',
    description:
      'Khách hàng hoặc Nhân viên hủy booking đang PENDING hoặc CONFIRMED. Hệ thống hoàn trả chỗ trống và tự động áp dụng chính sách tính phí hủy theo quy định.',
  })
  @ApiParam({ name: 'id', description: 'ID booking cần hủy', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Hủy booking thành công, trả về trạng thái CANCELLED, hoàn trả số chỗ và chi tiết mức phí hủy phát sinh',
    type: BookingDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Thiếu lý do hủy',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa xác thực',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Khách hàng cố tình hủy booking của người khác',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy mã booking',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Booking ở trạng thái không được phép hủy',
  })
  @Can(RolePolicy, 'hasRole', () => [
    [UserRole.CUSTOMER, UserRole.STAFF, UserRole.ADMIN],
  ])
  async cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: CancelBookingDto,
  ): Promise<BookingDetailResponseDto> {
    const booking = await this.bookingsService.cancel(
      id,
      { id: user.id, role: user.role },
      dto,
    );
    return BookingDetailResponseDto.fromEntity(booking);
  }
}
