export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: "user" | "admin";
  status: "active" | "suspended";
  storage_quota_bytes: number | null;
  created_at: string;
  updated_at: string;
};

export type TelegramConnection = {
  id: string;
  user_id: string;
  label: string;
  bot_username: string | null;
  bot_id: number | null;
  channel_id: string;
  channel_title: string | null;
  status: "active" | "error" | "disabled";
  last_checked_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type StorageProject = {
  id: string;
  user_id: string;
  connection_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type FolderRow = {
  id: string;
  user_id: string;
  project_id: string;
  parent_id: string | null;
  name: string;
  created_at: string;
  updated_at: string;
};

export type FileRow = {
  id: string;
  user_id: string;
  project_id: string;
  folder_id: string | null;
  name: string;
  mime_type: string;
  size_bytes: number;
  parts_count: number;
  status: "uploading" | "ready" | "failed";
  download_count: number;
  created_at: string;
  updated_at: string;
};

export type FileWithProject = FileRow & {
  storage_projects?: { name: string } | null;
};

export type ApiKeyRow = {
  id: string;
  user_id: string;
  project_id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  status: "active" | "revoked";
  rate_limit_per_minute: number | null;
  request_count: number;
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
};

export type ApiLogRow = {
  id: string;
  user_id: string;
  api_key_id: string | null;
  project_id: string | null;
  method: string;
  path: string;
  status_code: number;
  duration_ms: number;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
};

export type PlatformSettings = {
  id: string;
  site_name: string;
  logo_url: string | null;
  support_email: string | null;
  registration_enabled: boolean;
  maintenance_mode: boolean;
  max_upload_bytes: number;
  max_parts_per_file: number;
  api_rate_limit_per_minute: number;
  default_storage_quota_bytes: number;
  updated_at: string;
};

export type ActivityPoint = {
  day: string;
  uploads: number;
  bytes: number;
  api_calls: number;
};

export type DashboardStats = {
  total_files: number;
  total_bytes: number;
  api_requests_30d: number;
  api_requests_24h: number;
  projects: number;
  connections: number;
  active_keys: number;
  shared_links: number;
  quota_bytes: number;
};

export type AdminStats = {
  users: number;
  active_users: number;
  suspended_users: number;
  admins: number;
  files: number;
  bytes: number;
  connections: number;
  failed_files: number;
  api_keys: number;
  api_requests_30d: number;
  api_requests_24h: number;
};
