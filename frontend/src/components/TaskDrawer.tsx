import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { taskApi } from '../api/endpoints'
import type { Label, Member, Priority, Task } from '../api/types'
import styles from './TaskDrawer.module.css'

interface Props {
  workspaceId: string
  projectId: string
  projectKey: string
  task: Task
  labels: Label[]
  members: Member[]
  onClose: () => void
}

export function TaskDrawer({
  workspaceId,
  projectId,
  projectKey,
  task,
  labels,
  members,
  onClose,
}: Props) {
  const qc = useQueryClient()
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [dueDate, setDueDate] = useState(task.due_date ?? '')
  const [assigneeIds, setAssigneeIds] = useState(task.assignees.map((a) => a.id))
  const [labelIds, setLabelIds] = useState(task.labels.map((l) => l.id))
  const [comment, setComment] = useState('')
  const [subtaskTitle, setSubtaskTitle] = useState('')

  useEffect(() => {
    setTitle(task.title)
    setDescription(task.description ?? '')
    setPriority(task.priority)
    setDueDate(task.due_date ?? '')
    setAssigneeIds(task.assignees.map((a) => a.id))
    setLabelIds(task.labels.map((l) => l.id))
  }, [task])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', task.id],
    queryFn: () => taskApi.comments(workspaceId, projectId, task.id),
  })

  const { data: subtasks = [] } = useQuery({
    queryKey: ['subtasks', task.id],
    queryFn: () => taskApi.subtasks(workspaceId, projectId, task.id),
  })

  const [error, setError] = useState('')

  const save = useMutation({
    mutationFn: () =>
      taskApi.update(workspaceId, projectId, task.id, {
        title,
        description,
        priority,
        due_date: dueDate || null,
        assignee_ids: assigneeIds,
        label_ids: labelIds,
      }),
    onSuccess: async () => {
      setError('')
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['tasks', workspaceId, projectId] }),
        qc.invalidateQueries({ queryKey: ['task', workspaceId, projectId, task.id] }),
      ])
    },
    onError: (err: Error) => setError(err.message || 'Failed to save task'),
  })

  const addComment = useMutation({
    mutationFn: () => taskApi.addComment(workspaceId, projectId, task.id, comment.trim()),
    onSuccess: async () => {
      setComment('')
      setError('')
      await qc.invalidateQueries({ queryKey: ['comments', task.id] })
    },
    onError: (err: Error) => setError(err.message || 'Failed to post comment'),
  })

  const addSubtask = useMutation({
    mutationFn: () =>
      taskApi.create(workspaceId, projectId, {
        title: subtaskTitle.trim(),
        column_id: task.column_id,
        parent_id: task.id,
        priority: 'medium',
      }),
    onSuccess: async () => {
      setSubtaskTitle('')
      await qc.invalidateQueries({ queryKey: ['subtasks', task.id] })
    },
  })

  const remove = useMutation({
    mutationFn: () => taskApi.remove(workspaceId, projectId, task.id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['tasks', workspaceId, projectId] })
      onClose()
    },
  })

  function toggleId(list: string[], id: string, set: (v: string[]) => void) {
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  }

  function onComment(e: FormEvent) {
    e.preventDefault()
    if (comment.trim()) addComment.mutate()
  }

  function onSubtask(e: FormEvent) {
    e.preventDefault()
    if (subtaskTitle.trim()) addSubtask.mutate()
  }

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <aside className={styles.drawer} role="dialog" aria-label="Task details">
        <div className={styles.header}>
          <div>
            <div className={styles.number}>
              {projectKey}-{task.number}
            </div>
            <input
              className={styles.titleInput}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className={styles.body}>
          <div className={styles.row}>
            <div className={styles.field}>
              <label>Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div className={styles.field}>
              <label>Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label>Description</label>
            <textarea
              className={styles.area}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label>Assignees</label>
            <div className={styles.checks}>
              {members.map((m) => (
                <label key={m.user.id}>
                  <input
                    type="checkbox"
                    checked={assigneeIds.includes(m.user.id)}
                    onChange={() => toggleId(assigneeIds, m.user.id, setAssigneeIds)}
                  />
                  {m.user.name}
                </label>
              ))}
            </div>
          </div>

          <div className={styles.field}>
            <label>Labels</label>
            <div className={styles.checks}>
              {labels.map((l) => (
                <label key={l.id}>
                  <input
                    type="checkbox"
                    checked={labelIds.includes(l.id)}
                    onChange={() => toggleId(labelIds, l.id, setLabelIds)}
                  />
                  <span style={{ color: l.color }}>{l.name}</span>
                </label>
              ))}
            </div>
          </div>

          {error && <p style={{ color: 'var(--fb-danger)', margin: 0 }}>{error}</p>}
          <button type="button" className={styles.saveBtn} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>

          <div>
            <h3 className={styles.sectionTitle}>Subtasks</h3>
            {subtasks.map((s) => (
              <div key={s.id} className={styles.subtask}>
                <span>
                  {projectKey}-{s.number}
                </span>
                <span>{s.title}</span>
              </div>
            ))}
            <form className={styles.commentForm} onSubmit={onSubtask} style={{ marginTop: 8 }}>
              <input
                placeholder="Add subtask"
                value={subtaskTitle}
                onChange={(e) => setSubtaskTitle(e.target.value)}
              />
              <button type="submit">Add subtask</button>
            </form>
          </div>

          <div>
            <h3 className={styles.sectionTitle}>Comments</h3>
            <div className={styles.commentList}>
              {comments.map((c) => (
                <div key={c.id} className={styles.comment}>
                  <div className={styles.commentMeta}>
                    {c.author.name}
                    {c.created_at ? ` · ${new Date(c.created_at).toLocaleString()}` : ''}
                  </div>
                  <div>{c.body}</div>
                </div>
              ))}
            </div>
            <form className={styles.commentForm} onSubmit={onComment} style={{ marginTop: 8 }}>
              <textarea
                rows={3}
                placeholder="Write a comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <button type="submit">Post comment</button>
            </form>
          </div>

          <button type="button" className={styles.dangerBtn} onClick={() => remove.mutate()}>
            Delete task
          </button>
        </div>
      </aside>
    </>
  )
}
