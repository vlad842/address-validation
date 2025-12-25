import axios, { AxiosError } from 'axios';
import { AddressProvider, ProviderResult } from '../address-provider.interface';
import { mapSmartyResponse } from './smarty.mapper';
import { env } from '../../config/env';
import { AppError } from '../../errors/app-error';
import { handleAxiosError } from '../../errors/axios-error-handler';

export class SmartyProvider implements AddressProvider {
  private readonly baseUrl = 'https://us-street.api.smarty.com/street-address';
  private readonly authId: string;
  private readonly authToken: string;

  constructor() {
    this.authId = env.SMARTY_AUTH_ID;
    this.authToken = env.SMARTY_AUTH_TOKEN;
  }

  async validate(freeformAddress: string): Promise<ProviderResult> {
    try {
      const response = await axios.get(this.baseUrl, {
        params: {
          street: freeformAddress,
          candidates: 1,
          match: 'enhanced',
        },
        auth: {
          username: this.authId,
          password: this.authToken,
        },
      });

      return mapSmartyResponse(freeformAddress, response.data);
    } catch (error) {
      if (error instanceof AxiosError) {
        throw handleAxiosError(error, 'SmartyProvider');
      }
      console.error('[SmartyProvider] Unexpected error:', error);
      throw new AppError(500, 'Internal server error');
    }
  }
}

