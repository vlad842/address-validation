import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().optional().default('3000'),
  SMARTY_AUTH_ID: z.string().min(1, 'SMARTY_AUTH_ID is required'),
  SMARTY_AUTH_TOKEN: z.string().min(1, 'SMARTY_AUTH_TOKEN is required'),
});

function parseEnv() {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues
        .map((issue) => issue.path.join('.'))
        .join(', ');
      throw new Error(`Missing or invalid environment variables: ${missingVars}`);
    }
    throw error;
  }
}

export const env = parseEnv();

