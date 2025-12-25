import { AxiosError } from 'axios';
import { AppError } from './app-error';

export function handleAxiosError(
  error: AxiosError,
  context?: string
): AppError {
  if (context) {
    console.error(`[${context}] API Error:`, {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message,
      code: error.code,
    });
  }

  // Service unavailable or connection refused
  if (error.response?.status === 503 || error.code === 'ECONNREFUSED') {
    return new AppError(503, 'Service temporarily unavailable');
  }

  // Authentication/authorization error (invalid credentials)
  if (error.response?.status === 401) {
    return new AppError(500, 'Service configuration error');
  }

  // Default to internal server error
  return new AppError(500, 'Internal server error');
}
