export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'developer';
  created_at: string;
}

export interface ApiKey {
  id: number;
  provider: string;
  base_url: string | null;
  models: string[];
  has_key: boolean;
  created_at: string;
}

export interface AiModelOption {
  name: string;
  provider: string;
  label: string;
}

export interface Prompt {
  id: number;
  title: string;
  content: string;
  variables: Record<string, string> | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface BenchmarkRun {
  id: number;
  user_id: number;
  prompt_id: number | null;
  prompt?: Prompt;
  results_count?: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total_cost: number;
  results?: BenchmarkResult[];
  created_at: string;
  updated_at: string;
}

export interface BenchmarkResult {
  id: number;
  run_id: number;
  model_name: string;
  provider: string | null;
  provider_host: string | null;
  raw_output: string | null;
  latency_ms: number | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  cost: number | null;
  status: 'success' | 'failed';
  error_message: string | null;
  created_at: string;
}

export interface BenchmarkRequest {
  prompt_id: number;
  variables: Record<string, string>;
  models: string[];
  iterations: number;
}

export interface DashboardStats {
  total_benchmarks: number;
  total_cost: number;
  avg_latency: number;
  active_api_keys: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}
