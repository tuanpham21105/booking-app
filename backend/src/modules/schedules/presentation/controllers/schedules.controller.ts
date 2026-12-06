import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolePolicy } from '../../../../common';
import { UserRole } from '../../../users';
import { AuthenticatedUserPayload } from '../../../auth/application/dto/authentication-user-payload.dto';
import { SchedulesService } from '../../application/services/schedules.service';
import {
  CreateScheduleDto,
  ScheduleDetailResponseDto,
  SchedulePaginationResponseDto,
  ScheduleQueryDto,
  ScheduleTimelineQueryDto,
  ScheduleTimelineResponseDto,
  SuccessMessageResponseDto,
  UpdateScheduleDto,
} from '../dto';

@ApiTags('Schedules')
@Controller('schedules')
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  /**
   * Xem & Tìm kiếm danh sách lịch hẹn phân trang 2D Gantt (UC-04, UC-07, BR-02, BR-05, BR-06).
   * Quyền hạn: Public (Khách vãng lai, Customer, Staff, Admin).
   * Hỗ trợ lọc danh sách bookings đi kèm theo quyền hạn người dùng (BR-06).
   */
  @Get()
  @ApiOperation({
    summary: 'Xem danh sách lịch hẹn (Public - Phân trang 2D Gantt & Bookings BR-06)',
    description:
      'Lấy danh sách lịch hẹn kèm thông tin số chỗ còn trống, hỗ trợ phân trang 2 chiều (ngang theo khoảng ngày, dọc theo page-limit) và danh sách bookings theo phân quyền.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Danh sách lịch hẹn kèm phân trang, thông tin chỗ trống và bookings theo phân quyền',
    type: SchedulePaginationResponseDto,
  })
  @ApiBearerAuth()
  @Authenticate({ optional: true })
  @Can.Anyone()
  async findAll(
    @Query() query: ScheduleQueryDto,
    @CurrentUser() user?: AuthenticatedUserPayload,
  ): Promise<SchedulePaginationResponseDto> {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);
    const [schedules, total] = await this.schedulesService.findAll(
      page,
      limit,
      query.serviceId,
      query.date,
      query.fromDate,
      query.toDate,
    );

    return SchedulePaginationResponseDto.from(
      schedules,
      total,
      page,
      limit,
      user,
    );
  }

  /**
   * Lấy danh sách lịch hẹn phục vụ biểu đồ Gantt không phân trang (UC-07, BR-02, BR-05, BR-06).
   * Bắt buộc truyền serviceIds (1–10 ID) và khoảng thời gian [fromDate, toDate] (tối đa 10 ngày bao gồm cả 2 đầu).
   */
  @Get('timeline')
  @ApiOperation({
    summary:
      'Lấy danh sách lịch hẹn phục vụ biểu đồ Gantt (Public - Không phân trang, Bookings BR-06)',
    description:
      'Lấy toàn bộ lịch hẹn giao thoa trong khoảng thời gian [fromDate, toDate] (tối đa 10 ngày lịch bao gồm cả 2 đầu) và thuộc danh sách serviceIds (1–10 dịch vụ).',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Danh sách toàn bộ lịch hẹn thỏa mãn điều kiện lọc Gantt kèm bookings theo phân quyền',
    type: ScheduleTimelineResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Tham số truy vấn không hợp lệ (thiếu tham số, khoảng ngày vượt quá 10 ngày hoặc serviceIds vượt quá giới hạn 1–10)',
  })
  @ApiBearerAuth()
  @Authenticate({ optional: true })
  @Can.Anyone()
  async findTimeline(
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: ScheduleTimelineQueryDto,
    @CurrentUser() user?: AuthenticatedUserPayload,
  ): Promise<ScheduleTimelineResponseDto> {
    const customerId =
      user?.role === UserRole.CUSTOMER && user.id ? user.id : undefined;

    const schedules = await this.schedulesService.findTimeline(
      query.serviceIds,
      query.fromDate,
      query.toDate,
      customerId,
    );

    return ScheduleTimelineResponseDto.from(schedules, user);
  }

  /**
   * Xem chi tiết một lịch hẹn theo ID (UC-04, UC-07, BR-06).
   * Quyền hạn: Public (Khách vãng lai, Customer, Staff, Admin).
   * Hỗ trợ hiển thị bookings theo phân quyền (BR-06).
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết lịch hẹn (Public - Bookings BR-06)',
    description:
      'Lấy thông tin chi tiết của một lịch hẹn gồm thời gian bắt đầu, thời lượng xuyên ngày, tổng số chỗ, số chỗ đã đặt, chỗ còn trống và danh sách bookings theo phân quyền.',
  })
  @ApiParam({ name: 'id', description: 'ID lịch hẹn', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Chi tiết lịch hẹn kèm bookings theo phân quyền',
    type: ScheduleDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy lịch hẹn',
  })
  @ApiBearerAuth()
  @Authenticate({ optional: true })
  @Can.Anyone()
  async findById(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: AuthenticatedUserPayload,
  ): Promise<ScheduleDetailResponseDto> {
    const schedule = await this.schedulesService.findById(id);
    return ScheduleDetailResponseDto.fromEntity(schedule, user);
  }

  /**
   * Tạo mới lịch hẹn cho dịch vụ (UC-07, BR-02, BR-05).
   * Quyền hạn: Staff, Admin.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo mới lịch hẹn (Staff/Admin)',
    description:
      'Tạo khung giờ lịch hẹn mới cho dịch vụ, hỗ trợ thời lượng xuyên nhiều ngày và tự động kiểm tra chống trùng/chồng lấn thời gian trên trục thời gian liên tục theo quy tắc BR-05.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Tạo lịch hẹn mới thành công',
    type: ScheduleDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc ngày trong quá khứ',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Dịch vụ liên kết không tồn tại',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'Khung giờ bị trùng hoặc chồng lấn với lịch khác của cùng dịch vụ (kể cả lịch xuyên ngày - vi phạm BR-05)',
  })
  @ApiBearerAuth()
  @Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
  async create(
    @Body() dto: CreateScheduleDto,
    @CurrentUser() user?: AuthenticatedUserPayload,
  ): Promise<ScheduleDetailResponseDto> {
    const schedule = await this.schedulesService.create(dto);
    return ScheduleDetailResponseDto.fromEntity(schedule, user);
  }

  /**
   * Cập nhật thông tin lịch hẹn (UC-07, BR-02, BR-05).
   * Quyền hạn: Staff, Admin.
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Cập nhật lịch hẹn (Staff/Admin)',
    description:
      'Cập nhật thời gian hoặc số chỗ của lịch hẹn, tự động kiểm tra chống chồng lấn thời gian xuyên ngày (BR-05) và đảm bảo tổng số chỗ không nhỏ hơn số chỗ đã đặt (BR-02).',
  })
  @ApiParam({ name: 'id', description: 'ID lịch hẹn cần sửa', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cập nhật lịch hẹn thành công',
    type: ScheduleDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Dữ liệu không hợp lệ hoặc tổng số chỗ mới nhỏ hơn số chỗ đã đặt trước đó (BR-02)',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy lịch hẹn',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'Khung giờ mới bị chồng lấn với lịch khác của cùng dịch vụ (BR-05)',
  })
  @ApiBearerAuth()
  @Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleDto,
    @CurrentUser() user?: AuthenticatedUserPayload,
  ): Promise<ScheduleDetailResponseDto> {
    const schedule = await this.schedulesService.update(id, dto);
    return ScheduleDetailResponseDto.fromEntity(schedule, user);
  }

  /**
   * Xóa lịch hẹn theo ID (UC-07, BR-04).
   * Quyền hạn: Staff, Admin.
   */
  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa lịch hẹn (Staff/Admin)',
    description:
      'Xóa lịch hẹn và tự động dọn dẹp các booking liên kết (cascade delete theo BR-04).',
  })
  @ApiParam({ name: 'id', description: 'ID lịch hẹn cần xóa', type: Number, example: 1 })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Xóa lịch hẹn thành công',
    type: SuccessMessageResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy lịch hẹn cần xóa',
  })
  @ApiBearerAuth()
  @Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
  async delete(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<SuccessMessageResponseDto> {
    await this.schedulesService.delete(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Xóa lịch và booking liên kết thành công',
    };
  }
}
