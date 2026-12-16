import type {
  AccountRole,
  ApiErrorPayload,
  AuthProvidersResponse,
  AuthSessionResponse,
  AvatarId,
  CapacitySummary,
  CareBookingClientDto,
  CareBookingPsychologistDto,
  CareSessionFormat,
  CreateManualPlanPayload,
  CreateManualTaskPayload,
  DailyPlan,
  DisplayPresetId,
  ForgotPasswordResponse,
  GeneratePlanPayload,
  GlobalDisplayConfigDto,
  OnboardingProfile,
  PlanHistoryItem,
  PlanTask,
  PsychologistDashboardDto,
  PsychologistProfileDto,
  PublicUser,
  RefreshResponse,
  RegisterPsychologistMetaPayload,
  ReorderTasksPayload,
  ResendVerificationResponse,
  ResetPasswordResponse,
  ScheduleWarning,
  UpdatePsychologistBookingPayload,
  UpdatePsychologistProfilePayload,
  UpdateTaskPayload,
  UpsertOnboardingPayload,
  ValidateResetTokenResponse,
  ValidationDetails,
  VerifyEmailResponse,
} from '../types/api';
import {
  demoClearAllPlans,
  demoCreateManualPlan,
  demoCreateManualTask,
  demoDeleteTask,
  demoExportUserData,
  demoGeneratePlan,
  demoGetMe,
  demoGetOnboarding,
  demoGetPlanByDate,
  demoGetPlanHistory,
  demoGetPsychologistDashboard,
  demoSaveOnboarding,
  demoReorderTasks,
  demoUpdateProfile,
  demoUpdatePsychologistBooking,
  demoUpdatePsychologistProfile,
  demoUpdateTask,
  disableDemoSession,
  getDemoRole,
  isDemoModeActive,
} from './demoStore';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

let accessToken: string | null = null;
let inflightRefresh: Promise<RefreshResponse | null> | null = null;

export interface ApiResult<T> {
  data: T;
  status: number;
  latencyMs: number;
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: ValidationDetails,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function clearAccessToken(): void {
  accessToken = null;
}

export function hasAccessToken(): boolean {
  return accessToken !== null;
}

async function performRefresh(): Promise<RefreshResponse | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    try {
      const response = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        accessToken = null;
        return null;
      }
      const payload = (await response.json()) as RefreshResponse;
      accessToken = payload.access_token;
      return payload;
    } catch {
      accessToken = null;
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

async function parseErrorResponse(response: Response): Promise<ApiClientError> {
  try {
    const json = (await response.json()) as Partial<ApiErrorPayload>;
    return new ApiClientError(
      response.status,
      json.code ?? `HTTP_${response.status}`,
      json.message ?? `Permintaan gagal dengan status ${response.status}.`,
      json.details,
    );
  } catch {
    return new ApiClientError(
      response.status,
      `HTTP_${response.status}`,
      `Permintaan gagal dengan status ${response.status}.`,
    );
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
    retryOnUnauthorized?: boolean;
  } = {},
): Promise<ApiResult<T>> {
  const { method = 'GET', body, auth = true, retryOnUnauthorized = true } = options;
  const start = performance.now();

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && auth && retryOnUnauthorized && !path.startsWith('/api/v1/auth/')) {
    const refreshed = await performRefresh();
    if (refreshed) {
      return request<T>(path, { method, body, auth, retryOnUnauthorized: false });
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = (await response.json()) as T;
  const latencyMs = Math.round(performance.now() - start);
  return { data, status: response.status, latencyMs };
}

export function checkReadiness(): Promise<ApiResult<{ status: string; db: string }>> {
  return request<{ status: string; db: string }>('/health/ready', {
    auth: false,
    retryOnUnauthorized: false,
  });
}

export async function registerUser(payload: {
  nama: string;
  usn: string;
  email: string;
  pw: string;
  timezone?: string;
  account_role?: AccountRole;
  psychologist_profile?: RegisterPsychologistMetaPayload;
}): Promise<ApiResult<AuthSessionResponse>> {
  const result = await request<AuthSessionResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: payload,
    auth: false,
    retryOnUnauthorized: false,
  });
  accessToken = result.data.access_token ?? null;
  return result;
}

export async function loginUser(payload: {
  identifier: string;
  pw: string;
}): Promise<ApiResult<AuthSessionResponse>> {
  const result = await request<AuthSessionResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: payload,
    auth: false,
    retryOnUnauthorized: false,
  });
  accessToken = result.data.access_token ?? null;
  return result;
}

export function getAuthProviders(): Promise<ApiResult<AuthProvidersResponse>> {
  return request<AuthProvidersResponse>('/api/v1/auth/providers', {
    auth: false,
    retryOnUnauthorized: false,
  });
}

export function getGoogleAuthUrl(mode: 'login' | 'signup'): string {
  return `${BASE_URL}/api/v1/auth/google?mode=${encodeURIComponent(mode)}`;
}

export async function verifyEmailToken(token: string): Promise<ApiResult<VerifyEmailResponse>> {
  const result = await request<VerifyEmailResponse>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { token },
    auth: false,
    retryOnUnauthorized: false,
  });
  accessToken = result.data.access_token;
  return result;
}

export async function verifyEmailCode(
  email: string,
  code: string,
): Promise<ApiResult<VerifyEmailResponse>> {
  const result = await request<VerifyEmailResponse>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { email, code },
    auth: false,
    retryOnUnauthorized: false,
  });
  accessToken = result.data.access_token;
  return result;
}

export function resendVerificationEmail(
  email: string,
): Promise<ApiResult<ResendVerificationResponse>> {
  return request<ResendVerificationResponse>('/api/v1/auth/resend-verification', {
    method: 'POST',
    body: { email },
    auth: false,
    retryOnUnauthorized: false,
  });
}

export function requestPasswordReset(email: string): Promise<ApiResult<ForgotPasswordResponse>> {
  return request<ForgotPasswordResponse>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
    auth: false,
    retryOnUnauthorized: false,
  });
}

export function validateResetToken(token: string): Promise<ApiResult<ValidateResetTokenResponse>> {
  return request<ValidateResetTokenResponse>('/api/v1/auth/reset-password/validate', {
    method: 'POST',
    body: { token },
    auth: false,
    retryOnUnauthorized: false,
  });
}

export function validateResetCode(
  email: string,
  code: string,
): Promise<ApiResult<ValidateResetTokenResponse>> {
  return request<ValidateResetTokenResponse>('/api/v1/auth/reset-password/validate', {
    method: 'POST',
    body: { email, code },
    auth: false,
    retryOnUnauthorized: false,
  });
}

export function confirmPasswordReset(
  token: string,
  pw: string,
): Promise<ApiResult<ResetPasswordResponse>> {
  return request<ResetPasswordResponse>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { token, pw },
    auth: false,
    retryOnUnauthorized: false,
  });
}

export function confirmPasswordResetByCode(
  email: string,
  code: string,
  pw: string,
): Promise<ApiResult<ResetPasswordResponse>> {
  return request<ResetPasswordResponse>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { email, code, pw },
    auth: false,
    retryOnUnauthorized: false,
  });
}

export async function restoreSession(): Promise<RefreshResponse | null> {
  return performRefresh();
}

export async function logoutUser(): Promise<void> {
  if (isDemoModeActive()) {
    disableDemoSession();
    accessToken = null;
    return;
  }
  try {
    await request('/api/v1/auth/logout', {
      method: 'POST',
      auth: false,
      retryOnUnauthorized: false,
    });
  } finally {
    accessToken = null;
  }
}

export async function getMe(): Promise<ApiResult<{ user: PublicUser }>> {
  if (isDemoModeActive()) {
    return { data: demoGetMe(), status: 200, latencyMs: 1 };
  }
  return request<{ user: PublicUser }>('/api/v1/auth/me');
}

export interface UpdateProfilePayload {
  nama: string;
  piko_nickname?: string | null;
  personal_focus?: string | null;
  avatar_id?: AvatarId | null;
  role?: 'worker' | 'student' | 'hybrid' | null;
}

export async function updateMyProfile(
  payload: UpdateProfilePayload,
): Promise<ApiResult<{ user: PublicUser; message: string }>> {
  if (isDemoModeActive()) {
    return { data: demoUpdateProfile(payload), status: 200, latencyMs: 1 };
  }
  return request<{ user: PublicUser; message: string }>('/api/v1/me', {
    method: 'PATCH',
    body: payload,
  });
}

export async function getOnboarding(): Promise<ApiResult<{ profile: OnboardingProfile }>> {
  if (isDemoModeActive()) {
    return { data: demoGetOnboarding(), status: 200, latencyMs: 1 };
  }
  return request<{ profile: OnboardingProfile }>('/api/v1/onboarding');
}

export async function saveOnboarding(
  payload: UpsertOnboardingPayload,
): Promise<ApiResult<{ profile: OnboardingProfile }>> {
  if (isDemoModeActive()) {
    return { data: demoSaveOnboarding(payload), status: 200, latencyMs: 1 };
  }
  return request<{ profile: OnboardingProfile }>('/api/v1/onboarding', {
    method: 'PUT',
    body: payload,
  });
}

export async function generatePlan(payload: GeneratePlanPayload): Promise<ApiResult<{ plan: DailyPlan }>> {
  if (isDemoModeActive()) {
    return { data: demoGeneratePlan(payload), status: 201, latencyMs: 12 };
  }
  return request<{ plan: DailyPlan }>('/api/v1/plans/generate', {
    method: 'POST',
    body: payload,
  });
}

export async function createManualPlan(
  payload: CreateManualPlanPayload,
): Promise<ApiResult<{ plan: DailyPlan }>> {
  if (isDemoModeActive()) {
    return { data: demoCreateManualPlan(payload), status: 201, latencyMs: 5 };
  }
  return request<{ plan: DailyPlan }>('/api/v1/plans/manual', {
    method: 'POST',
    body: payload,
  });
}

export async function getPlanByDate(date: string): Promise<ApiResult<{ plan: DailyPlan }>> {
  if (isDemoModeActive()) {
    const found = demoGetPlanByDate(date);
    if (!found) {
      throw new ApiClientError(404, 'PLAN_NOT_FOUND', 'Belum ada rencana untuk tanggal tersebut.');
    }
    return { data: found, status: 200, latencyMs: 1 };
  }
  return request<{ plan: DailyPlan }>(`/api/v1/plans/${encodeURIComponent(date)}`);
}

export async function getPlanHistory(params?: {
  start?: string;
  end?: string;
  limit?: number;
}): Promise<ApiResult<{ items: PlanHistoryItem[] }>> {
  if (isDemoModeActive()) {
    return { data: demoGetPlanHistory(params), status: 200, latencyMs: 1 };
  }
  const qs = new URLSearchParams();
  if (params?.start) qs.set('start', params.start);
  if (params?.end) qs.set('end', params.end);
  if (params?.limit !== undefined) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return request<{ items: PlanHistoryItem[] }>(
    query ? `/api/v1/plans/history?${query}` : '/api/v1/plans/history',
  );
}

export async function createManualTask(
  planId: string,
  payload: CreateManualTaskPayload,
): Promise<ApiResult<{ task: PlanTask; capacity: CapacitySummary; warnings: ScheduleWarning[] }>> {
  if (isDemoModeActive()) {
    const created = demoCreateManualTask(planId, payload);
    if (!created) {
      throw new ApiClientError(404, 'PLAN_NOT_FOUND', 'Plan tidak ditemukan.');
    }
    return { data: created, status: 201, latencyMs: 1 };
  }
  return request<{ task: PlanTask; capacity: CapacitySummary; warnings: ScheduleWarning[] }>(
    `/api/v1/plans/${encodeURIComponent(planId)}/tasks`,
    {
      method: 'POST',
      body: payload,
    },
  );
}

export async function updateTask(
  taskId: string,
  payload: UpdateTaskPayload,
): Promise<ApiResult<{ task: PlanTask; capacity: CapacitySummary; warnings: ScheduleWarning[] }>> {
  if (isDemoModeActive()) {
    const updated = demoUpdateTask(taskId, payload);
    if (!updated) {
      throw new ApiClientError(404, 'TASK_NOT_FOUND', 'Tugas tidak ditemukan.');
    }
    return { data: updated, status: 200, latencyMs: 1 };
  }
  return request<{ task: PlanTask; capacity: CapacitySummary; warnings: ScheduleWarning[] }>(
    `/api/v1/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function reorderPlanTasks(
  planId: string,
  payload: ReorderTasksPayload,
): Promise<ApiResult<{ plan: DailyPlan }>> {
  if (isDemoModeActive()) {
    const reordered = demoReorderTasks(planId, payload.task_type, payload.ordered_task_ids);
    if (!reordered) {
      throw new ApiClientError(404, 'PLAN_NOT_FOUND', 'Plan tidak ditemukan.');
    }
    return { data: reordered, status: 200, latencyMs: 1 };
  }
  return request<{ plan: DailyPlan }>(
    `/api/v1/plans/${encodeURIComponent(planId)}/tasks/reorder`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function deleteTask(
  taskId: string,
): Promise<ApiResult<{ deleted: true; capacity: CapacitySummary }>> {
  if (isDemoModeActive()) {
    const deleted = demoDeleteTask(taskId);
    if (!deleted) {
      throw new ApiClientError(404, 'TASK_NOT_FOUND', 'Tugas tidak ditemukan.');
    }
    return { data: deleted, status: 200, latencyMs: 1 };
  }
  return request<{ deleted: true; capacity: CapacitySummary }>(
    `/api/v1/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
    },
  );
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface ChangePasswordResponse {
  changed: true;
  message: string;
  user: PublicUser;
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

export async function changePassword(
  payload: ChangePasswordPayload,
): Promise<ApiResult<ChangePasswordResponse>> {
  if (isDemoModeActive()) {
    throw new ApiClientError(
      400,
      'DEMO_MODE_RESTRICTED',
      'Akun demo tidak menggunakan kata sandi. Buat akun gratis untuk mengubah sandi.',
    );
  }
  const result = await request<ChangePasswordResponse>('/api/v1/auth/change-password', {
    method: 'POST',
    body: payload,
  });
  accessToken = result.data.access_token;
  return result;
}

export interface ExportUserDataResponse {
  exported_at: string;
  user: PublicUser;
  onboarding: OnboardingProfile | null;
  plans: Array<DailyPlan & { raw_dump: string }>;
}

export async function exportUserData(): Promise<ApiResult<ExportUserDataResponse>> {
  if (isDemoModeActive()) {
    return { data: demoExportUserData(), status: 200, latencyMs: 1 };
  }
  return request<ExportUserDataResponse>('/api/v1/me/export');
}

export async function clearAllPlans(): Promise<
  ApiResult<{ cleared: true; deleted_plans: number; message: string }>
> {
  if (isDemoModeActive()) {
    return { data: demoClearAllPlans(), status: 200, latencyMs: 1 };
  }
  return request<{ cleared: true; deleted_plans: number; message: string }>('/api/v1/plans', {
    method: 'DELETE',
  });
}

export async function deleteMyAccount(): Promise<ApiResult<{ deleted: true; message: string }>> {
  if (isDemoModeActive()) {
    disableDemoSession();
    accessToken = null;
    return {
      data: { deleted: true, message: 'Keluar dari mode akun demo.' },
      status: 200,
      latencyMs: 1,
    };
  }
  const result = await request<{ deleted: true; message: string }>('/api/v1/me', {
    method: 'DELETE',
    body: { confirm: true },
    retryOnUnauthorized: false,
  });
  accessToken = null;
  return result;
}

export async function getCarePsychologists(): Promise<
  ApiResult<{ psychologists: PsychologistProfileDto[] }>
> {
  return request<{ psychologists: PsychologistProfileDto[] }>('/api/v1/care/psychologists');
}

export async function getClientCareBookings(): Promise<
  ApiResult<{ bookings: CareBookingClientDto[] }>
> {
  return request<{ bookings: CareBookingClientDto[] }>('/api/v1/care/bookings');
}

export async function createClientCareBooking(payload: {
  psychologist_id: string;
  format: CareSessionFormat;
  session_date: string;
  time_start: string;
  time_end: string;
  client_note: string;
  share_weekly_load: boolean;
}): Promise<ApiResult<{ booking: CareBookingClientDto; email_notified?: boolean; message: string }>> {
  return request<{ booking: CareBookingClientDto; email_notified?: boolean; message: string }>(
    '/api/v1/care/bookings',
    {
      method: 'POST',
      body: payload,
    },
  );
}

export async function updateClientCareBooking(
  bookingId: string,
  payload: {
    action: 'cancel' | 'reschedule' | 'reflection';
    format?: CareSessionFormat;
    session_date?: string;
    time_start?: string;
    time_end?: string;
    client_reflection?: string;
  },
): Promise<ApiResult<{ booking: CareBookingClientDto; email_notified?: boolean; message: string }>> {
  return request<{ booking: CareBookingClientDto; email_notified?: boolean; message: string }>(
    `/api/v1/care/bookings/${encodeURIComponent(bookingId)}`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function getPsychologistDashboard(): Promise<ApiResult<PsychologistDashboardDto>> {
  if (isDemoModeActive() && getDemoRole() === 'psychologist') {
    return { data: demoGetPsychologistDashboard(), status: 200, latencyMs: 1 };
  }
  return request<PsychologistDashboardDto>('/api/v1/care/psychologist/dashboard');
}

export async function updatePsychologistBooking(
  bookingId: string,
  payload: UpdatePsychologistBookingPayload,
): Promise<ApiResult<{ booking: CareBookingPsychologistDto; message: string }>> {
  if (isDemoModeActive() && getDemoRole() === 'psychologist') {
    const updated = demoUpdatePsychologistBooking(bookingId, payload);
    if (!updated) {
      throw new ApiClientError(404, 'BOOKING_NOT_FOUND', 'Booking tidak ditemukan di mode demo.');
    }
    return { data: updated, status: 200, latencyMs: 1 };
  }
  return request<{ booking: CareBookingPsychologistDto; message: string }>(
    `/api/v1/care/psychologist/bookings/${encodeURIComponent(bookingId)}`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function updatePsychologistProfile(
  payload: UpdatePsychologistProfilePayload,
): Promise<ApiResult<{ profile: PsychologistProfileDto; message: string }>> {
  if (isDemoModeActive() && getDemoRole() === 'psychologist') {
    return { data: demoUpdatePsychologistProfile(payload), status: 200, latencyMs: 1 };
  }
  return request<{ profile: PsychologistProfileDto; message: string }>(
    '/api/v1/care/psychologist/profile',
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function getGlobalDisplayConfig(): Promise<ApiResult<GlobalDisplayConfigDto>> {
  return request<GlobalDisplayConfigDto>('/api/v1/display-config', {
    auth: false,
    retryOnUnauthorized: false,
  });
}

export async function updateGlobalDisplayConfig(
  displayPreset: DisplayPresetId,
): Promise<ApiResult<{ message: string; config: GlobalDisplayConfigDto }>> {
  return request<{ message: string; config: GlobalDisplayConfigDto }>('/api/v1/display-config', {
    method: 'PUT',
    body: { display_preset: displayPreset },
  });
}
