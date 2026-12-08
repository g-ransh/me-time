import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().default('postgresql://localhost:5432/metime'),
  JWT_SECRET: z.string().min(16).default('local_dev_jwt_secret_key_change_in_prod'),
  SUPABASE_URL: z.string().default('https://placeholder.supabase.co'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().default('placeholder_service_role_key'),
  DADDYLIVE_API_KEY: z.string().optional().default(''),
  OFFSIDE_BASE_URL: z.string().url().default('https://offside.st/api/v1/public'),
  STREAMFREE_BASE_URL: z.string().url().default('https://streamfree.top/api/v1'),
  AURASPORTS_BASE_URL: z.string().url().default('https://aurasports.xyz/api'),
  DADDYLIVE_BASE_URL: z.string().url().default('https://thedaddy.li'),
});

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('CRITICAL CONFIGURATION ERROR: Invalid environment variables:');
    console.error(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
};

export const env = parseEnv();