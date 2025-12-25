import { Request, Response, NextFunction } from 'express';
import { AddressValidationService } from '../services/address-validation.service';
import { validationRequestSchema } from '../types/address.types';
import { AppError } from '../errors/app-error';

export class AddressController {
  constructor(private validationService: AddressValidationService) {}

  validateAddress = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parseResult = validationRequestSchema.safeParse(req.body);
      if (!parseResult.success) {
        const errorMessage =
          parseResult.error.issues[0]?.message || 'Invalid request body';
        throw new AppError(400, errorMessage);
      }

      const { address } = parseResult.data;
      const result = await this.validationService.validateAddress(address);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

