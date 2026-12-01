import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Toaster } from '@/components/ui/sonner';
import { env } from '@/config/env';
import { apiClient, extractErrorMessage } from '@/lib/axios';

function HomeSmokePage() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthStatus, setHealthStatus] = useState<'idle' | 'ok' | 'error'>(
    'idle',
  );

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    try {
      await apiClient.get('/health');
      setHealthStatus('ok');
      toast.success('Kết nối Backend API thành công!');
    } catch (error) {
      setHealthStatus('error');
      toast.error(extractErrorMessage(error));
    } finally {
      setCheckingHealth(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Booking App — Phase 0</CardTitle>
            <Badge
              variant={
                healthStatus === 'ok'
                  ? 'default'
                  : healthStatus === 'error'
                    ? 'destructive'
                    : 'secondary'
              }
            >
              {healthStatus === 'ok'
                ? 'API Online'
                : healthStatus === 'error'
                  ? 'API Offline'
                  : 'Ready'}
            </Badge>
          </div>
          <CardDescription>
            Base API: <code className="text-xs">{env.apiBaseUrl}</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button onClick={handleCheckHealth} disabled={checkingHealth}>
            {checkingHealth ? 'Đang kiểm tra...' : 'Kiểm tra API Health'}
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.success('Thông báo Toast hoạt động!')}
          >
            Test Toast
          </Button>
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
            Test Confirm Modal
          </Button>
        </CardContent>
      </Card>

      <ConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Xác nhận thao tác"
        description="Đây là modal xác nhận dùng chung cho các hành động xóa hoặc hủy."
        variant="destructive"
        onConfirm={() => {
          setConfirmOpen(false);
          toast.info('Đã xác nhận thao tác!');
        }}
      />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<HomeSmokePage />} />
      </Routes>
      <Toaster position="top-right" richColors />
    </BrowserRouter>
  );
}

export default App;
