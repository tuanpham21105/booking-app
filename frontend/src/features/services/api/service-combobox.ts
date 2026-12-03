import type {
  AsyncComboboxFetchParams,
  AsyncComboboxFetchResult,
} from '@/components/shared/AsyncCombobox';
import { servicesApi } from '@/features/services/api/services.api';
import type { ServiceItem } from '@/features/services/types/services.types';

export async function fetchServiceOptions({
  search,
  page,
  limit,
}: AsyncComboboxFetchParams): Promise<AsyncComboboxFetchResult<ServiceItem>> {
  const response = await servicesApi.getServices({
    page,
    limit,
    search: search || undefined,
  });

  return {
    items: response.data.map((service) => ({
      value: String(service.id),
      label: service.name,
      data: service,
    })),
    hasNextPage:
      response.meta.hasNextPage ??
      response.meta.page < response.meta.totalPages,
    total: response.meta.total,
  };
}
