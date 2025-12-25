import { z } from 'zod';

export type ValidationStatus = 'valid' | 'corrected' | 'unverifiable';

export interface Address {
  number: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  secondary?: string;
}

export const validationRequestSchema = z.object({
  address: z.string().min(1, 'Address is required').trim(),
});

export type ValidationRequest = z.infer<typeof validationRequestSchema>;

export interface ValidationResponse {
  status: ValidationStatus;
  address: Address | null;
  original: string;
  warnings?: string[];
  needsSecondary?: boolean;
  uspsDeliverable?: boolean;
}

