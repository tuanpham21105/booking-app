import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ProviderItem } from '@/features/providers/types/providers.types';
import { servicesApi } from '@/features/services/api/services.api';
import type {
  ServiceDetail,
  ServiceItem,
} from '@/features/services/types/services.types';
import { extractErrorMessage } from '@/lib/axios';

interface ServiceFormProps {
  service?: ServiceDetail | ServiceItem;
  providers: ProviderItem[];
  onSuccess: (savedService: ServiceDetail) => void;
  onCancel: () => void;
}

export function ServiceForm({
  service,
  providers,
  onSuccess,
  onCancel,
}: ServiceFormProps) {
  const isEditing = Boolean(service);
  const [providerId, setProviderId] = useState<string>(
    service ? String(service.providerId) : providers[0] ? String(providers[0].id) : '',
  );
  const [name, setName] = useState(service?.name ?? '');
  const [price, setPrice] = useState(
    service !== undefined ? String(service.price) : '',
  );
  const [description, setDescription] = useState(service?.description ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const parsedProviderId = Number(providerId);
    if (!providerId || Number.isNaN(parsedProviderId) || parsedProviderId <= 0) {
      toast.error('Vui lòng chọn nhà cung cấp.');
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Vui lòng nhập tên dịch vụ.');
      return;
    }

    const parsedPrice = Number(price);
    if (price.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error('Đơn giá phải là số lớn hơn hoặc bằng 0.');
      return;
    }

    const trimmedDescription = description.trim();
    setSubmitting(true);
    try {
      const saved = service
        ? await servicesApi.updateService(service.id, {
            providerId: parsedProviderId,
            name: trimmedName,
            price: parsedPrice,
            description: trimmedDescription || undefined,
          })
        : await servicesApi.createService({
            providerId: parsedProviderId,
            name: trimmedName,
            price: parsedPrice,
            description: trimmedDescription || undefined,
          });

      toast.success(
        isEditing
          ? 'Cập nhật dịch vụ thành công.'
          : 'Thêm dịch vụ mới thành công.',
      );
      onSuccess(saved);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isEditing && service && (
        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Chỉnh sửa dịch vụ (#{service.id})
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={submitting}
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Quay lại
          </Button>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-sm font-medium">
          Nhà cung cấp <span className="text-destructive">*</span>
        </label>
        <Select
          value={providerId}
          onValueChange={(value) => {
            if (value !== null) {
              setProviderId(value);
            }
          }}
          disabled={submitting || providers.length === 0}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Chọn nhà cung cấp" />
          </SelectTrigger>
          <SelectContent>
            {providers.map((provider) => (
              <SelectItem key={provider.id} value={String(provider.id)}>
                {provider.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {providers.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Chưa có nhà cung cấp nào. Vui lòng tạo nhà cung cấp trước.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="service-name" className="text-sm font-medium">
          Tên dịch vụ <span className="text-destructive">*</span>
        </label>
        <Input
          id="service-name"
          required
          maxLength={150}
          placeholder="VD: Thuê sân cầu lông VIP"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="service-price" className="text-sm font-medium">
          Đơn giá (VNĐ) <span className="text-destructive">*</span>
        </label>
        <Input
          id="service-price"
          type="number"
          required
          min={0}
          step="any"
          placeholder="VD: 150000"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="service-description" className="text-sm font-medium">
          Mô tả
        </label>
        <textarea
          id="service-description"
          rows={4}
          placeholder="Nhập mô tả chi tiết về dịch vụ (tùy chọn)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={submitting}
          className="flex min-h-[96px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={submitting}
        >
          Hủy
        </Button>
        <Button type="submit" disabled={submitting || providers.length === 0}>
          {submitting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
          {isEditing ? 'Lưu thay đổi' : 'Tạo dịch vụ'}
        </Button>
      </div>
    </form>
  );
}
