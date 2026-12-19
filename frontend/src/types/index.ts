export type TaskStatus =
  | 'planning'
  | 'pending'
  | 'running'
  | 'paused'
  | 'awaiting_approval'
  | 'completed'
  | 'failed'
  | 'cancelled'

export type StepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'awaiting_approval'

export interface TaskStep {
  step_id: string
  order_index: number
  description: string
  tool_name: string
  tool_input: Record<string, unknown>
  depends_on: string[]
  sensitive: boolean
  status: StepStatus
  output: { data?: Record<string, unknown>; artifacts?: string[] } | null
  error: string | null
  retry_count: number
  started_at: string | null
  finished_at: string | null
}

export interface Task {
  id: number
  instruction: string
  status: TaskStatus
  plan: { summary?: string; steps?: unknown[]; clarification_needed?: string | null } | null
  result: { summary?: string; artifacts?: string[]; steps_completed?: number } | null
  error: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
  duration_seconds: number | null
  steps: TaskStep[]
}

export interface TaskSummary {
  id: number
  instruction: string
  status: TaskStatus
  created_at: string
  duration_seconds: number | null
  step_count: number
  completed_steps: number
  failed_steps: number
}

export interface ToolInfo {
  name: string
  description: string
  input_schema: Record<string, unknown>
  enabled: boolean
  requires_approval: boolean
  available: boolean
  availability_note: string | null
}

export interface DashboardStats {
  total_tasks: number
  completed: number
  failed: number
  running: number
  pending: number
  recent_activity: { id: number; instruction: string; status: string; created_at: string | null }[]
}

export interface LogEntry {
  id: number
  event: string
  step_id: string | null
  detail: Record<string, unknown> | null
  created_at: string
}

export interface AgentEvent {
  event: string
  data: {
    task_id: number
    step_id?: string
    tool?: string
    status?: string
    error?: string
    output?: Record<string, unknown>
    artifacts?: string[]
    description?: string
    tool_input?: Record<string, unknown>
    attempt?: number
    reason?: string
    duration?: number
  }
}

export interface Health {
  status: string
  app: string
  environment: string
  llm_provider: string
  llm_available: boolean
  auth_configured: boolean
  database: string
}
