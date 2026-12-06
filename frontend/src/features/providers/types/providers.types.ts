export interface ProviderItem {
  id: number;
  name: string;
  description?: string | null;
  servicesCount: number;
  createdAt?: string;
}

export interface ProviderServiceItem {
  id: number;
  name: string;
  price: number;
}

export interface ProviderDetail {
  id: number;
  name: string;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
  services: ProviderServiceItem[];
}

export interface ProvidersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface CreateProviderRequest {
  name: string;
  description?: string;
}

export interface UpdateProviderRequest {
  name?: string;
  description?: string;
}

export interface SuccessMessageResponse {
  success: boolean;
  message: string;
}
