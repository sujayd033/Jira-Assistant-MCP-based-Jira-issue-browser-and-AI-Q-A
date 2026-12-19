import type { Task, TaskSummary, ToolInfo, DashboardStats, LogEntry, Health } from '../types'

const BASE = '/api'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body.detail ?? detail
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail))
  }
  return res.json() as Promise<T>
}

export const api = {
  health: () => request<Health>('/health'),
  stats: () => request<DashboardStats>('/tasks/stats'),
  listTasks: (status?: string) =>
    request<TaskSummary[]>(`/tasks${status ? `?status=${status}` : ''}`),
  getTask: (id: number) => request<Task>(`/tasks/${id}`),
  createTask: (instruction: string, autoExecute = true) =>
    request<Task>('/tasks/create', {
      method: 'POST',
      body: JSON.stringify({ instruction, auto_execute: autoExecute }),
    }),
  executeTask: (id: number) =>
    request<Task>(`/tasks/${id}/execute`, { method: 'POST' }),
  pauseTask: (id: number) => request<Task>(`/tasks/${id}/pause`, { method: 'POST' }),
  resumeTask: (id: number) => request<Task>(`/tasks/${id}/resume`, { method: 'POST' }),
  cancelTask: (id: number) => request<Task>(`/tasks/${id}/cancel`, { method: 'POST' }),
  approveStep: (id: number, stepId: string, approved: boolean) =>
    request<Task>(`/tasks/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ step_id: stepId, approved }),
    }),
  taskLogs: (id: number) => request<LogEntry[]>(`/tasks/${id}/logs`),
  listTools: () => request<ToolInfo[]>('/tools'),
  toggleTool: (name: string, enabled: boolean) =>
    request<{ name: string; enabled: boolean }>(`/tools/${name}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
}

export function subscribeEvents(onEvent: (e: { event: string; data: Record<string, unknown> }) => void) {
  const source = new EventSource(`${BASE}/events`)
  source.onmessage = (msg) => {
    try {
      onEvent(JSON.parse(msg.data))
    } catch {
      /* ignore malformed events */
    }
  }
  source.onerror = () => {
    // EventSource auto-reconnects
  }
  return () => source.close()
}
