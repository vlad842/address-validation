import request from 'supertest';
import { createApp } from './app';
import { SmartyProvider } from './providers/smarty/smarty.provider';
import { AppError } from './errors/app-error';

// Mock the SmartyProvider
jest.mock('./providers/smarty/smarty.provider');

const MockedSmartyProvider = SmartyProvider as jest.MockedClass<typeof SmartyProvider>;

describe('POST /validate-address', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Input validation', () => {
    it('returns 400 when address is missing', async () => {
      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it('returns 400 when address is empty string', async () => {
      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({ address: '' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('Successful validation', () => {
    it('returns 200 with valid response structure for verified address', async () => {
      MockedSmartyProvider.prototype.validate.mockResolvedValue({
        status: 'valid',
        address: {
          number: '123',
          street: 'Main St',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
        },
        uspsDeliverable: true,
      });

      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({ address: '123 Main St, New York, NY 10001' });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: 'valid',
        original: '123 Main St, New York, NY 10001',
        address: {
          number: '123',
          street: 'Main St',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
        },
      });
    });

    it('returns 200 with unverifiable status and null address when address cannot be verified', async () => {
      MockedSmartyProvider.prototype.validate.mockResolvedValue({
        status: 'unverifiable',
        address: null,
      });

      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({ address: 'Invalid Address XYZ' });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: 'unverifiable',
        original: 'Invalid Address XYZ',
        address: null,
      });
    });

    it('includes metadata fields when present', async () => {
      MockedSmartyProvider.prototype.validate.mockResolvedValue({
        status: 'corrected',
        address: {
          number: '123',
          street: 'Main St',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
        },
        warnings: ['MISSING_SECONDARY_REQUIRED'],
        needsSecondary: true,
        uspsDeliverable: false,
      });

      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({ address: '123 Main St, New York, NY 10001' });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('corrected');
      expect(response.body.warnings).toContain('MISSING_SECONDARY_REQUIRED');
      expect(response.body.needsSecondary).toBe(true);
      expect(response.body.uspsDeliverable).toBe(false);
    });
  });

  describe('Error handling', () => {
    it('returns 503 when provider is unavailable', async () => {
      MockedSmartyProvider.prototype.validate.mockRejectedValue(
        new AppError(503, 'Service temporarily unavailable')
      );

      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({ address: '123 Main St, New York, NY 10001' });

      expect(response.status).toBe(503);
      expect(response.body).toEqual({ error: 'Service temporarily unavailable' });
    });

    it('returns 500 for unexpected errors', async () => {
      MockedSmartyProvider.prototype.validate.mockRejectedValue(
        new Error('Unexpected error')
      );

      const app = createApp();

      const response = await request(app)
        .post('/validate-address')
        .send({ address: '123 Main St, New York, NY 10001' });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Internal server error' });
    });
  });
});
