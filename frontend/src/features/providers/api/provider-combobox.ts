import type {
  AsyncComboboxFetchParams,
  AsyncComboboxFetchResult,
} from '@/components/shared/AsyncCombobox';
import { providersApi } from '@/features/providers/api/providers.api';
import type { ProviderItem } from '@/features/providers/types/providers.types';

export async function fetchProviderOptions({
  search,
  page,
  limit,
}: AsyncComboboxFetchParams): Promise<AsyncComboboxFetchResult<ProviderItem>> {
  const response = await providersApi.getProviders({
    page,
    limit,
    search: search || undefined,
  });

  return {
    items: response.data.map((provider) => ({
      value: String(provider.id),
      label: provider.name,
      data: provider,
    })),
    hasNextPage:
      response.meta.hasNextPage ??
      response.meta.page < response.meta.totalPages,
    total: response.meta.total,
  };
}
