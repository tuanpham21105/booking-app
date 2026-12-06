/**
 * Kiểu dữ liệu đại diện cho 1 dòng kết quả trả về từ truy vấn raw SQL
 * lấy chi tiết Service kèm danh sách tối đa 5 Schedule sắp tới và booked_slots.
 */
export interface ServiceDetailWithSchedulesRow {
  id: number;
  provider_id: number;
  provider_name?: string | null;
  provider_description?: string | null;
  name: string;
  description: string | null;
  price: string | number;
  created_at: Date | string;
  updated_at: Date | string;
  schedule_id: number | null;
  schedule_date: Date | string | null;
  schedule_start_time: string | null;
  schedule_duration: number | null;
  schedule_total_slots: number | null;
  schedule_created_at: Date | string | null;
  schedule_updated_at: Date | string | null;
  schedule_booked_slots: string | number | null;
}
