// =============================================================================
// API Service — Axios instance with Firebase Auth interceptors
// =============================================================================
import axios, { type AxiosError, type AxiosResponse } from 'axios';
import { auth } from './firebase';
import type {
  GenerateLinkResponse,
  CustomerActionResponse,
  CustomerAction,
} from '../types/quotation';

// ---------------------------------------------------------------------------
// Axios Instance
// ---------------------------------------------------------------------------
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// ---------------------------------------------------------------------------
// Request Interceptor — Attach Firebase Bearer Token
// ---------------------------------------------------------------------------
api.interceptors.request.use(
  async (config) => {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ---------------------------------------------------------------------------
// Response Interceptor — Handle 401 + uniform error shape
// ---------------------------------------------------------------------------
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Redirect to login
      window.location.href = '/internal?auth=required';
    }
    return Promise.reject(error);
  },
);

// ---------------------------------------------------------------------------
// Typed API Functions
// ---------------------------------------------------------------------------

/**
 * POST /generate-link
 * Creates a quotation_links document and optionally transitions DRAFT → SENT
 */
export async function generateLink(
  quotationId:    string,
  validityInDays: number,
): Promise<GenerateLinkResponse> {
  const { data } = await api.post<GenerateLinkResponse>('/generate-link', {
    quotationId,
    validityInDays,
  });
  return data;
}

/**
 * POST /customer-action/:token
 * Customer approves or rejects via public token
 */
export async function customerAction(
  token:  string,
  action: CustomerAction,
  note?:  string,
): Promise<CustomerActionResponse> {
  const { data } = await api.post<CustomerActionResponse>(
    `/customer-action/${token}`,
    { action, note },
  );
  return data;
}

/**
 * GET /verify-link/:token
 * Public — no auth required; validates token and returns quotation
 */
export async function verifyLink(token: string) {
  const { data } = await api.get(`/verify-link/${token}`);
  return data;
}

/**
 * DELETE /quotations/:id/messages
 * Deletes all messages and storage files for a quotation
 */
export async function deleteQuotationMessages(id: string): Promise<void> {
  await api.delete(`/quotations/${id}/messages`);
}

export default api;
