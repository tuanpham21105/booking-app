import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { providersApi } from '@/features/providers/api/providers.api';
import type {
  ProviderDetail,
  ProviderItem,
} from '@/features/providers/types/providers.types';
import { extractErrorMessage } from '@/lib/axios';

interface ProviderFormProps {
  provider?: ProviderDetail | ProviderItem;
  onSuccess: (savedProvider: ProviderDetail) => void;
  onCancel: () => void;
}

export function ProviderForm({
  provider,
  onSuccess,
  onCancel,
}: ProviderFormProps) {
  const isEditing = Boolean(provider);
  const [name, setName] = useState(provider?.name ?? '');
  const [description, setDescription] = useState(provider?.description ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Vui lòng nhập tên nhà cung cấp.');
      return;
    }

    const trimmedDescription = description.trim();
    setSubmitting(true);
    try {
      const saved = provider
        ? await providersApi.updateProvider(provider.id, {
            name: trimmedName,
            description: trimmedDescription || undefined,
          })
        : await providersApi.createProvider({
            name: trimmedName,
            description: trimmedDescription || undefined,
          });

      toast.success(
        isEditing
          ? 'Cập nhật thông tin nhà cung cấp thành công.'
          : 'Thêm nhà cung cấp mới thành công.',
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
      <div className="border-b pb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        {isEditing && provider
          ? `Chỉnh sửa nhà cung cấp (#${provider.id})`
          : 'Thông tin nhà cung cấp mới'}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="provider-name" className="text-sm font-medium">
          Tên nhà cung cấp <span className="text-destructive">*</span>
        </label>
        <Input
          id="provider-name"
          required
          maxLength={150}
          placeholder="VD: Trung Tâm Thể Thao Pegasus"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="provider-description" className="text-sm font-medium">
          Mô tả
        </label>
        <Textarea
          id="provider-description"
          rows={4}
          placeholder="Nhập mô tả giới thiệu về nhà cung cấp (tùy chọn)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={submitting}
          className="min-h-24"
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={submitting}
        >
          Hủy
        </Button>
        <Button type="submit" className="flex-1" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isEditing ? 'Lưu thay đổi' : 'Tạo nhà cung cấp'}
        </Button>
      </div>
    </form>
  );
}
