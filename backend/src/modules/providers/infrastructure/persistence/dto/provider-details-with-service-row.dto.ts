export interface ProviderLatestServiceRow {
  provider_id: number;
  provider_name: string;
  provider_description: string | null;
  provider_created_at: Date | string;
  provider_updated_at: Date | string;
  service_id: number | null;
  service_provider_id: number | null;
  service_name: string | null;
  service_description: string | null;
  service_price: string | number | null;
  service_created_at: Date | string | null;
  service_updated_at: Date | string | null;
}