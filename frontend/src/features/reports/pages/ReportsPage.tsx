import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonthlyRevenueTab } from '@/features/reports/components/MonthlyRevenueTab';
import { StatusReportTab } from '@/features/reports/components/StatusReportTab';
import { useReports } from '@/features/reports/hooks/useReports';

export function ReportsPage() {
  const {
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    serviceId,
    setServiceId,
    statusReport,
    isLoadingStatus,
    statusError,
    fetchStatusReport,
    resetStatusFilters,
    year,
    setYear,
    monthlyReport,
    isLoadingMonthly,
    monthlyError,
    fetchMonthlyReport,
  } = useReports();

  return (
    <div id="page-reports" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Báo cáo &amp; Thống kê kinh doanh
          </h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi tỷ lệ trạng thái booking và tổng hợp doanh thu thực tế theo
            tháng (kèm tiền phạt hủy).
          </p>
        </div>
      </div>

      <Tabs defaultValue="status" className="space-y-4">
        <TabsList>
          <TabsTrigger value="status">
            1. Phân bổ trạng thái booking
          </TabsTrigger>
          <TabsTrigger value="revenue">
            2. Doanh thu & Booking theo tháng
          </TabsTrigger>
        </TabsList>

        <TabsContent value="status">
          <StatusReportTab
            startDate={startDate}
            onStartDateChange={setStartDate}
            endDate={endDate}
            onEndDateChange={setEndDate}
            serviceId={serviceId}
            onServiceIdChange={setServiceId}
            report={statusReport}
            isLoading={isLoadingStatus}
            error={statusError}
            onApplyFilters={() => {
              void fetchStatusReport();
            }}
            onResetFilters={resetStatusFilters}
          />
        </TabsContent>

        <TabsContent value="revenue">
          <MonthlyRevenueTab
            year={year}
            onYearChange={setYear}
            report={monthlyReport}
            isLoading={isLoadingMonthly}
            error={monthlyError}
            onRefresh={() => {
              void fetchMonthlyReport(year);
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
