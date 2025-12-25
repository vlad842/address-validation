import { Address, ValidationStatus } from '../types/address.types';

export interface ProviderResult {
  status: ValidationStatus;
  address: Address | null;
  warnings?: string[];
  needsSecondary?: boolean;
  uspsDeliverable?: boolean;
}

export interface AddressProvider {
  validate(freeformAddress: string): Promise<ProviderResult>;
}

