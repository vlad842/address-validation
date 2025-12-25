import express, { Express } from 'express';
import { AddressController } from './controllers/address.controller';
import { AddressValidationService } from './services/address-validation.service';
import { SmartyProvider } from './providers/smarty/smarty.provider';
import { errorHandler } from './middleware/error-handler';

export const createApp = (): Express => {
  const app = express();

  // Middleware
  app.use(express.json());

  // Initialize dependencies
  const smartyProvider = new SmartyProvider();
  const validationService = new AddressValidationService(smartyProvider);
  const addressController = new AddressController(validationService);

  // Routes
  app.post('/validate-address', addressController.validateAddress);

  app.use(errorHandler);

  return app;
};

