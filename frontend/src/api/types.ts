export type WorkspaceRole = 'owner' | 'admin' | 'member'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'

export interface User {
  id: string
  email: string
  name: string
}

export interface Workspace {
  id: string
  name: string
  slug: string
  role?: WorkspaceRole
  created_at?: string
  updated_at?: string
}

export interface Member {
  id: string
  role: WorkspaceRole
  user: User
}

export interface Project {
  id: string
  workspace_id: string
  name: string
  key: string
  description: string | null
  created_at?: string
  updated_at?: string
}

export interface BoardColumn {
  id: string
  name: string
  position: number
  is_done: boolean
}

export interface Board {
  id: string
  project_id: string
  name: string
  columns: BoardColumn[]
}

export interface Label {
  id: string
  project_id: string
  name: string
  color: string
}

export interface Task {
  id: string
  project_id: string
  board_id: string
  column_id: string
  parent_id: string | null
  title: string
  description: string | null
  priority: Priority
  due_date: string | null
  position: number
  number: number
  created_at?: string
  updated_at?: string
  assignees: User[]
  labels: Label[]
}

export interface Comment {
  id: string
  task_id: string
  body: string
  created_at?: string
  updated_at?: string
  author: User
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}
