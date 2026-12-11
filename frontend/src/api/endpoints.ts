import { api } from './client'
import type {
  Board,
  Comment,
  Label,
  Member,
  Priority,
  Project,
  Task,
  TokenResponse,
  User,
  Workspace,
  WorkspaceRole,
} from './types'

export const authApi = {
  register: (body: { email: string; name: string; password: string }) =>
    api<TokenResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    api<TokenResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => api<User>('/auth/me'),
}

export const workspaceApi = {
  list: () => api<Workspace[]>('/workspaces'),
  create: (name: string) =>
    api<Workspace>('/workspaces', { method: 'POST', body: JSON.stringify({ name }) }),
  get: (id: string) => api<Workspace>(`/workspaces/${id}`),
  update: (id: string, name: string) =>
    api<Workspace>(`/workspaces/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  members: (id: string) => api<Member[]>(`/workspaces/${id}/members`),
  invite: (id: string, email: string, role: WorkspaceRole = 'member') =>
    api<Member>(`/workspaces/${id}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  updateMember: (workspaceId: string, memberId: string, role: WorkspaceRole) =>
    api<Member>(`/workspaces/${workspaceId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (workspaceId: string, memberId: string) =>
    api<{ message: string }>(`/workspaces/${workspaceId}/members/${memberId}`, {
      method: 'DELETE',
    }),
}

export const projectApi = {
  list: (workspaceId: string) =>
    api<Project[]>(`/workspaces/${workspaceId}/projects`),
  create: (
    workspaceId: string,
    body: { name: string; key: string; description?: string },
  ) =>
    api<Project>(`/workspaces/${workspaceId}/projects`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  get: (workspaceId: string, projectId: string) =>
    api<Project>(`/workspaces/${workspaceId}/projects/${projectId}`),
  update: (
    workspaceId: string,
    projectId: string,
    body: { name?: string; description?: string | null },
  ) =>
    api<Project>(`/workspaces/${workspaceId}/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  board: (workspaceId: string, projectId: string) =>
    api<Board>(`/workspaces/${workspaceId}/projects/${projectId}/board`),
  labels: (workspaceId: string, projectId: string) =>
    api<Label[]>(`/workspaces/${workspaceId}/projects/${projectId}/labels`),
  createLabel: (
    workspaceId: string,
    projectId: string,
    body: { name: string; color: string },
  ) =>
    api<Label>(`/workspaces/${workspaceId}/projects/${projectId}/labels`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteLabel: (workspaceId: string, projectId: string, labelId: string) =>
    api<{ message: string }>(
      `/workspaces/${workspaceId}/projects/${projectId}/labels/${labelId}`,
      { method: 'DELETE' },
    ),
}

export const taskApi = {
  list: (
    workspaceId: string,
    projectId: string,
    params?: {
      column_id?: string
      priority?: Priority
      assignee_id?: string
      label_id?: string
    },
  ) => {
    const qs = new URLSearchParams()
    if (params?.column_id) qs.set('column_id', params.column_id)
    if (params?.priority) qs.set('priority', params.priority)
    if (params?.assignee_id) qs.set('assignee_id', params.assignee_id)
    if (params?.label_id) qs.set('label_id', params.label_id)
    const q = qs.toString()
    return api<Task[]>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks${q ? `?${q}` : ''}`,
    )
  },
  create: (
    workspaceId: string,
    projectId: string,
    body: {
      title: string
      column_id: string
      description?: string
      priority?: Priority
      due_date?: string | null
      parent_id?: string | null
      assignee_ids?: string[]
      label_ids?: string[]
    },
  ) =>
    api<Task>(`/workspaces/${workspaceId}/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  get: (workspaceId: string, projectId: string, taskId: string) =>
    api<Task>(`/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`),
  update: (
    workspaceId: string,
    projectId: string,
    taskId: string,
    body: Record<string, unknown>,
  ) =>
    api<Task>(`/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  move: (
    workspaceId: string,
    projectId: string,
    taskId: string,
    body: { column_id: string; position: number },
  ) =>
    api<Task>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/move`,
      { method: 'PATCH', body: JSON.stringify(body) },
    ),
  remove: (workspaceId: string, projectId: string, taskId: string) =>
    api<{ message: string }>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`,
      { method: 'DELETE' },
    ),
  comments: (workspaceId: string, projectId: string, taskId: string) =>
    api<Comment[]>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`,
    ),
  addComment: (
    workspaceId: string,
    projectId: string,
    taskId: string,
    body: string,
  ) =>
    api<Comment>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`,
      { method: 'POST', body: JSON.stringify({ body }) },
    ),
  subtasks: (workspaceId: string, projectId: string, taskId: string) =>
    api<Task[]>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/subtasks`,
    ),
}
