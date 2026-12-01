export interface ServiceItem {
  id: number;
  providerId: number;
  providerName?: string;
  name: string;
  description?: string | null;
  price: number;
  createdAt?: string;
}

export interface ServiceProviderSummary {
  id: number;
  name: string;
  description?: string | null;
}

export interface ServiceDetail {
  id: number;
  providerId: number;
  name: string;
  description?: string | null;
  price: number;
  createdAt?: string;
  updatedAt?: string;
  provider?: ServiceProviderSummary;
  upcomingSchedules: unknown[];
}

export interface ServicesQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  providerId?: number;
}

export interface CreateServiceRequest {
  providerId: number;
  name: string;
  description?: string;
  price: number;
}

export interface UpdateServiceRequest {
  providerId?: number;
  name?: string;
  description?: string;
  price?: number;
}

export interface SuccessMessageResponse {
  success: boolean;
  message: string;
}
