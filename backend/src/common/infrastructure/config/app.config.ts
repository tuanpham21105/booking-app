import { registerAs } from '@nestjs/config';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigin: string;
  cancellationFeeRatio: number;
}

const DEFAULT_CANCELLATION_FEE_RATIO = 0.1;

function parseCancellationFeeRatio(rawValue: string | undefined): number {
  if (rawValue === undefined || rawValue.trim() === '') {
    return DEFAULT_CANCELLATION_FEE_RATIO;
  }

  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return DEFAULT_CANCELLATION_FEE_RATIO;
  }

  return parsed;
}

export const appConfig = registerAs<AppConfig>('app', () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? process.env.BACKEND_PORT ?? '3000', 10),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  cancellationFeeRatio: parseCancellationFeeRatio(
    process.env.CANCELLATION_FEE_RATIO,
  ),
}));
