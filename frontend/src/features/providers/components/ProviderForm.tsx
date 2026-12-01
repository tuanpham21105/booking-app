import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
      {isEditing && provider && (
        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Chỉnh sửa nhà cung cấp (#{provider.id})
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
        <textarea
          id="provider-description"
          rows={4}
          placeholder="Nhập mô tả giới thiệu về nhà cung cấp (tùy chọn)..."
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
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
          {isEditing ? 'Lưu thay đổi' : 'Tạo nhà cung cấp'}
        </Button>
      </div>
    </form>
  );
}
