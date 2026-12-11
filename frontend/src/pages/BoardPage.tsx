import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { projectApi, taskApi, workspaceApi } from '../api/endpoints'
import type { Priority, Task } from '../api/types'
import { TaskDrawer } from '../components/TaskDrawer'
import styles from './Board.module.css'

const priorityColor: Record<Priority, string> = {
  low: 'var(--priority-low)',
  medium: 'var(--priority-medium)',
  high: 'var(--priority-high)',
  urgent: 'var(--priority-urgent)',
}

function ColumnDropZone({
  columnId,
  children,
}: {
  columnId: string
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId, data: { columnId } })
  return (
    <div
      ref={setNodeRef}
      className={styles.taskList}
      data-column-id={columnId}
      style={{ outline: isOver ? '2px solid var(--fb-teal)' : undefined, borderRadius: 8 }}
    >
      {children}
    </div>
  )
}

function TaskCard({
  task,
  projectKey,
  onOpen,
}: {
  task: Task
  projectKey: string
  onOpen: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { columnId: task.column_id },
  })
  const suppressClick = useRef(false)
  useEffect(() => {
    if (isDragging) suppressClick.current = true
  }, [isDragging])
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <button
      ref={setNodeRef}
      style={style}
      className={`${styles.task} ${isDragging ? styles.taskDragging : ''}`}
      type="button"
      onClick={() => {
        if (suppressClick.current) {
          suppressClick.current = false
          return
        }
        onOpen()
      }}
      {...attributes}
      {...listeners}
    >
      <div className={styles.taskMeta}>
        <span className={styles.number}>
          {projectKey}-{task.number}
        </span>
        <span className={styles.pip} style={{ background: priorityColor[task.priority] }} />
      </div>
      <p className={styles.taskTitle}>{task.title}</p>
      {task.labels.length > 0 && (
        <div className={styles.chips}>
          {task.labels.map((l) => (
            <span key={l.id} className={styles.chip} style={{ background: l.color }}>
              {l.name}
            </span>
          ))}
        </div>
      )}
      <div className={styles.footerRow}>
        <div className={styles.avatars}>
          {task.assignees.map((a) => (
            <span key={a.id} className={styles.avatar} title={a.name}>
              {a.name
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
          ))}
        </div>
        {task.due_date && <span className={styles.due}>{task.due_date}</span>}
      </div>
    </button>
  )
}

export function BoardPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const qc = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [addingColumn, setAddingColumn] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<Priority | ''>('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [labelFilter, setLabelFilter] = useState('')

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const { data: project } = useQuery({
    queryKey: ['project', workspaceId, projectId],
    queryFn: () => projectApi.get(workspaceId, projectId),
    enabled: !!workspaceId && !!projectId,
  })
  const { data: board } = useQuery({
    queryKey: ['board', workspaceId, projectId],
    queryFn: () => projectApi.board(workspaceId, projectId),
    enabled: !!workspaceId && !!projectId,
  })
  const { data: labels = [] } = useQuery({
    queryKey: ['labels', workspaceId, projectId],
    queryFn: () => projectApi.labels(workspaceId, projectId),
    enabled: !!workspaceId && !!projectId,
  })
  const { data: members = [] } = useQuery({
    queryKey: ['members', workspaceId],
    queryFn: () => workspaceApi.members(workspaceId),
    enabled: !!workspaceId,
  })
  const { data: tasks = [] } = useQuery({
    queryKey: [
      'tasks',
      workspaceId,
      projectId,
      priorityFilter,
      assigneeFilter,
      labelFilter,
    ],
    queryFn: () =>
      taskApi.list(workspaceId, projectId, {
        priority: priorityFilter || undefined,
        assignee_id: assigneeFilter || undefined,
        label_id: labelFilter || undefined,
      }),
    enabled: !!workspaceId && !!projectId,
  })

  const columns = useMemo(
    () => [...(board?.columns ?? [])].sort((a, b) => a.position - b.position),
    [board],
  )

  const tasksByColumn = useMemo(() => {
    const map: Record<string, Task[]> = {}
    for (const col of columns) map[col.id] = []
    for (const task of [...tasks].sort((a, b) => a.position - b.position)) {
      if (!map[task.column_id]) map[task.column_id] = []
      map[task.column_id].push(task)
    }
    return map
  }, [columns, tasks])

  const { data: selectedTask } = useQuery({
    queryKey: ['task', workspaceId, projectId, selectedId],
    queryFn: () => taskApi.get(workspaceId, projectId, selectedId!),
    enabled: !!workspaceId && !!projectId && !!selectedId,
  })
  const selected =
    selectedTask ?? tasks.find((t) => t.id === selectedId) ?? null
  const activeTask = tasks.find((t) => t.id === activeId) ?? null

  const createTask = useMutation({
    mutationFn: ({ columnId, title }: { columnId: string; title: string }) =>
      taskApi.create(workspaceId, projectId, { title, column_id: columnId }),
    onSuccess: async () => {
      setDraft('')
      setAddingColumn(null)
      await qc.invalidateQueries({ queryKey: ['tasks', workspaceId, projectId] })
    },
  })

  const moveTask = useMutation({
    mutationFn: ({
      taskId,
      columnId,
      position,
    }: {
      taskId: string
      columnId: string
      position: number
    }) => taskApi.move(workspaceId, projectId, taskId, { column_id: columnId, position }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks', workspaceId, projectId] }),
  })

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event
    if (!over) return
    const taskId = String(active.id)
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const overId = String(over.id)
    let targetColumnId = overId
    let position = 0

    const overTask = tasks.find((t) => t.id === overId)
    if (overTask) {
      targetColumnId = overTask.column_id
      const list = tasksByColumn[targetColumnId] ?? []
      position = list.findIndex((t) => t.id === overId)
      if (position < 0) position = list.length
    } else if (columns.some((c) => c.id === overId)) {
      targetColumnId = overId
      position = (tasksByColumn[targetColumnId] ?? []).length
    } else {
      return
    }

    if (task.column_id === targetColumnId && task.position === position) return
    moveTask.mutate({ taskId, columnId: targetColumnId, position })
  }

  function onQuickAdd(e: FormEvent, columnId: string) {
    e.preventDefault()
    if (!draft.trim()) return
    createTask.mutate({ columnId, title: draft.trim() })
  }

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <h1>
          <span className={styles.key}>{project?.key}</span>
          {project?.name ?? 'Board'}
        </h1>
        <Link className={styles.linkBtn} to={`/w/${workspaceId}/projects/${projectId}/settings`}>
          Settings
        </Link>
        <div className={styles.filters}>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as Priority | '')}
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
            <option value="">All assignees</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
          <select value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)}>
            <option value="">All labels</option>
            {labels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div className={styles.board}>
          {columns.map((col) => {
            const colTasks = tasksByColumn[col.id] ?? []
            return (
              <section key={col.id} className={styles.column} id={col.id}>
                <div className={styles.columnHeader}>
                  <h2>{col.name}</h2>
                  <span className={styles.count}>{colTasks.length}</span>
                </div>
                <SortableContext
                  id={col.id}
                  items={colTasks.map((t) => t.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <ColumnDropZone columnId={col.id}>
                    {colTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        projectKey={project?.key ?? 'PRJ'}
                        onOpen={() => setSelectedId(task.id)}
                      />
                    ))}
                  </ColumnDropZone>
                </SortableContext>
                {addingColumn === col.id ? (
                  <form className={styles.quickAdd} onSubmit={(e) => onQuickAdd(e, col.id)}>
                    <input
                      autoFocus
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Task title"
                    />
                    <button type="submit">Add task</button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className={styles.addBtn}
                    onClick={() => {
                      setAddingColumn(col.id)
                      setDraft('')
                    }}
                  >
                    Add task
                  </button>
                )}
              </section>
            )
          })}
        </div>
        <DragOverlay>
          {activeTask ? (
            <div className={`${styles.task} ${styles.taskDragging}`}>
              <p className={styles.taskTitle}>{activeTask.title}</p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {selected && project && (
        <TaskDrawer
          workspaceId={workspaceId}
          projectId={projectId}
          projectKey={project.key}
          task={selected}
          labels={labels}
          members={members}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}
