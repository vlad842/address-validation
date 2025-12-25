import { AddressProvider, ProviderResult } from '../providers/address-provider.interface';
import { ValidationResponse } from '../types/address.types';

export class AddressValidationService {
  constructor(private provider: AddressProvider) {}

  async validateAddress(freeformAddress: string): Promise<ValidationResponse> {
    const result: ProviderResult = await this.provider.validate(freeformAddress);

    return {
      status: result.status,
      address: result.address,
      original: freeformAddress,
      warnings: result.warnings,
      needsSecondary: result.needsSecondary,
      uspsDeliverable: result.uspsDeliverable,
    };
  }
}

