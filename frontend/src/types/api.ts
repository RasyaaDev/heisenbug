export type UserRole = 'worker' | 'student' | 'hybrid' | null;
export type AccountRole = 'user' | 'psychologist' | 'superadmin';
export type DisplayPresetId = '1440x900' | '1440x1024';

export interface GlobalDisplayConfigDto {
  display_preset: DisplayPresetId;
  viewport: {
    width: 1440;
    height: 900 | 1024;
  };
  updated_at: string | null;
  updated_by_name: string | null;
}
export type StretchIntervalMinutes = 45 | 60 | 90;
export type AvatarId =
  | 'avatar-01'
  | 'avatar-02'
  | 'avatar-03'
  | 'avatar-04'
  | 'avatar-05'
  | 'avatar-06'
  | 'avatar-07';

export interface PublicUser {
  id: string;
  nama: string;
  usn: string;
  email: string;
  timezone: string;
  role: UserRole;
  account_role?: AccountRole;
  piko_nickname?: string | null;
  personal_focus?: string | null;
  avatar_id?: AvatarId | null;
  nudges_enabled: boolean;
  email_verified?: boolean;
  email_verified_at?: string | null;
  auth_providers?: Array<'password' | 'google'>;
  last_login_at: string | null;
  created_at: string | null;
}

export interface AuthSessionResponse {
  message: string;
  user: PublicUser;
  verification_required?: boolean;
  cooldown_seconds?: number;
  access_token?: string;
  token_type?: 'Bearer';
  expires_in?: number;
}

export interface AuthProvidersResponse {
  providers: {
    google: boolean;
    email_verification_required: boolean;
    resend_cooldown_seconds: number;
  };
}

export interface VerifyEmailResponse {
  verified: true;
  message: string;
  user: PublicUser;
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

export interface ResendVerificationResponse {
  sent: true;
  cooldown_seconds: number;
  message: string;
}

export interface ForgotPasswordResponse {
  accepted: true;
  cooldown_seconds: number;
  message: string;
}

export interface ValidateResetTokenResponse {
  valid: boolean;
}

export interface ResetPasswordResponse {
  reset: true;
  message: string;
}

export interface RefreshResponse {
  user: PublicUser;
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

export interface WorkBreak {
  start: string;
  end: string;
  label: string;
}

export interface OnboardingProfile {
  work_start: string | null;
  work_end: string | null;
  breaks: WorkBreak[];
  work_days: number[];
  stretch_interval_minutes: StretchIntervalMinutes;
  available_work_minutes: number | null;
  role: UserRole;
  timezone: string;
  nudges_enabled: boolean;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
}

export interface UpsertOnboardingPayload {
  work_start: string;
  work_end: string;
  breaks: WorkBreak[];
  work_days?: number[];
  stretch_interval_minutes?: StretchIntervalMinutes;
  role?: UserRole;
  timezone?: string;
  nudges_enabled?: boolean;
}

export type FactorScore = 0 | 1 | 2;
export type MentalLoadLevel = 1 | 2 | 3 | 4 | 5;
export type MentalLoadLabel = 'Santai' | 'Ringan' | 'Sedang' | 'Berat' | 'Sangat berat';
export type TaskType = 'main' | 'side';
export type TaskStatus = 'todo' | 'done' | 'skipped';
export type TaskSource = 'ai' | 'manual';
export type AiConfidence = 'low' | 'medium' | 'high';
export type AiStatus = 'ok' | 'needs_clarification' | 'no_tasks' | 'safety';
export type CapacityStatus = 'safe' | 'tight' | 'overloaded';

export interface FactorDetail {
  score: FactorScore;
  evidence: string;
}

export interface TaskFactors {
  cognitive: FactorDetail;
  stakes: FactorDetail;
  time_pressure: FactorDetail;
  social: FactorDetail;
  uncertainty: FactorDetail;
  emotion: FactorDetail;
}

export interface PlanTask {
  id: string;
  plan_id: string;
  source: TaskSource;
  title: string;
  task_type: TaskType;
  priority_score: number;
  priority_rank: number;
  mental_load: MentalLoadLevel;
  mental_load_label: MentalLoadLabel;
  estimated_minutes: number;
  factors: TaskFactors | null;
  time_hint: {
    fixed_start: string | null;
    deadline: string | null;
  };
  outside_work_hours: boolean;
  scheduled_start: string | null;
  scheduled_end: string | null;
  source_quote: string | null;
  ai_confidence: AiConfidence | null;
  overrides: {
    mental_load: boolean;
    estimated_minutes: boolean;
    task_type: boolean;
  };
  status: TaskStatus;
  completed_at: string | null;
}

export interface CapacitySummary {
  available_work_minutes: number;
  total_estimated_minutes: number;
  outside_work_minutes: number;
  utilization_ratio: number;
  daily_stress_score: number;
  stress_threshold: number;
  status: CapacityStatus;
  warning: string | null;
}

export interface ScheduleWarning {
  code: 'BREAK_CONFLICT' | 'OUTSIDE_WORK_HOURS' | 'TASK_OVERLAP';
  message: string;
  related_task_id?: string;
}

export interface ClarifyingPrompt {
  question: string;
  placeholder: string;
  options: string[];
}

export interface DailyPlan {
  id: string;
  plan_date: string;
  ai_status: AiStatus;
  ai_summary: string | null;
  clarifying_questions: string[];
  clarifying_prompts?: ClarifyingPrompt[];
  capacity: CapacitySummary;
  main_tasks: PlanTask[];
  side_tasks: PlanTask[];
  created_at: string | null;
  updated_at: string | null;
}

export interface PlanHistoryItem extends DailyPlan {
  raw_dump: string;
}

export interface GeneratePlanPayload {
  plan_date: string;
  raw_dump: string;
  force_regenerate: boolean;
}

export interface ManualPlanTaskInput {
  title: string;
  task_type: TaskType;
  mental_load: MentalLoadLevel;
  estimated_minutes: number;
}

export interface CreateManualPlanPayload {
  plan_date: string;
  force_regenerate?: boolean;
  tasks: ManualPlanTaskInput[];
}

export interface CreateManualTaskPayload {
  title: string;
  task_type: TaskType;
  mental_load: MentalLoadLevel;
  estimated_minutes: number;
  outside_work_hours?: boolean;
  hint_fixed_start?: string | null;
  hint_deadline?: string | null;
  scheduled_start?: string | null;
  scheduled_end?: string | null;
}

export interface UpdateTaskPayload {
  title?: string;
  task_type?: TaskType;
  mental_load?: MentalLoadLevel;
  estimated_minutes?: number;
  outside_work_hours?: boolean;
  hint_fixed_start?: string | null;
  hint_deadline?: string | null;
  scheduled_start?: string | null;
  scheduled_end?: string | null;
  status?: TaskStatus;
}

export interface ReorderTasksPayload {
  task_type: TaskType;
  ordered_task_ids: string[];
}

export interface ValidationDetails {
  section?: string;
  fieldErrors?: Record<string, string[]>;
  formErrors?: string[];
  code?: string;
}

export interface ApiErrorPayload {
  status: 'error';
  code: string;
  message: string;
  details?: ValidationDetails;
}

export type CareCategoryId = 'stres_kerja' | 'burnout' | 'akademik' | 'cemas_tidur';
export type CareSessionFormat = 'video' | 'chat';
export type CareBookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'declined';

export interface PsychologistAvailability {
  days: number[];
  slots: string[];
}

export interface SharedLoadDayPoint {
  date: string;
  day_label: string;
  load_level: number;
}

export interface SharedMentalLoadSnapshot {
  days_recorded: number;
  average_load: number;
  peak_day: string | null;
  peak_load: number;
  points: SharedLoadDayPoint[];
}

export interface BookedSlotItem {
  date: string;
  time_start: string;
}

export interface PsychologistProfileDto {
  id: string;
  user_id: string;
  display_name: string;
  full_title: string;
  category: CareCategoryId;
  sipp_number: string;
  education: string;
  languages: string;
  formats: CareSessionFormat[];
  summary: string;
  approach: string;
  suitable_for: string[];
  avatar_url: string;
  availability: PsychologistAvailability;
  is_accepting_bookings: boolean;
  booked_slots?: BookedSlotItem[];
  created_at: string | null;
  updated_at: string | null;
}

export interface CareBookingClientDto {
  id: string;
  ref_code: string;
  psychologist_id: string;
  psychologist_name: string;
  psychologist_category: CareCategoryId;
  psychologist_avatar_url: string;
  format: CareSessionFormat;
  session_date: string;
  time_start: string;
  time_end: string;
  client_note: string;
  share_weekly_load: boolean;
  status: CareBookingStatus;
  meeting_link: string | null;
  psychologist_response_note: string;
  client_reflection: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface CareBookingPsychologistDto {
  id: string;
  ref_code: string;
  client_id: string;
  client_name: string;
  client_email: string;
  format: CareSessionFormat;
  session_date: string;
  time_start: string;
  time_end: string;
  client_note: string;
  share_weekly_load: boolean;
  shared_load_snapshot: SharedMentalLoadSnapshot | null;
  status: CareBookingStatus;
  meeting_link: string | null;
  psychologist_response_note: string;
  clinical_notes: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface PsychologistDashboardStats {
  pending_count: number;
  today_count: number;
  upcoming_count: number;
  completed_count: number;
}

export interface PsychologistDashboardDto {
  profile: PsychologistProfileDto;
  stats: PsychologistDashboardStats;
  bookings: CareBookingPsychologistDto[];
}

export interface RegisterPsychologistMetaPayload {
  sipp_number: string;
  category: CareCategoryId;
  full_title?: string;
  education?: string;
  formats?: CareSessionFormat[];
}

export interface UpdatePsychologistBookingPayload {
  status?: 'confirmed' | 'declined' | 'completed';
  meeting_link?: string | null;
  psychologist_response_note?: string;
  clinical_notes?: string;
}

export interface UpdatePsychologistProfilePayload {
  display_name?: string;
  full_title?: string;
  category?: CareCategoryId;
  sipp_number?: string;
  education?: string;
  languages?: string;
  formats?: CareSessionFormat[];
  summary?: string;
  approach?: string;
  suitable_for?: string[];
  avatar_url?: string;
  is_accepting_bookings?: boolean;
  availability?: PsychologistAvailability;
}
