const rawApiUrl = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000'
).replace(/\/+$/, '');

const rawApiPrefix = (import.meta.env.VITE_API_PREFIX ?? '/api/v1').trim();
const normalizedPrefix = rawApiPrefix
  ? `/${rawApiPrefix.replace(/^\/+|\/+$/g, '')}`
  : '';

export const env = {
  apiUrl: rawApiUrl,
  apiPrefix: normalizedPrefix,
  apiBaseUrl: `${rawApiUrl}${normalizedPrefix}`,
} as const;
