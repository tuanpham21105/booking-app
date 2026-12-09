const rawApiUrl = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000'
).replace(/\/+$/, '');

const rawApiPrefix = (import.meta.env.VITE_API_PREFIX ?? '/api/v1').trim();
const normalizedPrefix = rawApiPrefix
  ? `/${rawApiPrefix.replace(/^\/+|\/+$/g, '')}`
  : '';

const rawCancellationFeeRatio = Number(
  import.meta.env.VITE_CANCELLATION_FEE_RATIO ?? '0.1',
);
const cancellationFeeRatio =
  Number.isFinite(rawCancellationFeeRatio) &&
  rawCancellationFeeRatio >= 0 &&
  rawCancellationFeeRatio <= 1
    ? rawCancellationFeeRatio
    : 0.1;

export const env = {
  apiUrl: rawApiUrl,
  apiPrefix: normalizedPrefix,
  apiBaseUrl: `${rawApiUrl}${normalizedPrefix}`,
  cancellationFeeRatio,
} as const;
