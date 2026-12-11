import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { projectApi, workspaceApi } from '../api/endpoints'
import styles from './Workspace.module.css'

export function WorkspaceHomePage() {
  const { workspaceId = '' } = useParams()
  const qc = useQueryClient()
  const { data: workspace } = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: () => workspaceApi.get(workspaceId),
    enabled: !!workspaceId,
  })
  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', workspaceId],
    queryFn: () => projectApi.list(workspaceId),
    enabled: !!workspaceId,
  })

  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [open, setOpen] = useState(false)

  const create = useMutation({
    mutationFn: () =>
      projectApi.create(workspaceId, {
        name: name.trim(),
        key: key.trim().toUpperCase(),
      }),
    onSuccess: async () => {
      setName('')
      setKey('')
      setOpen(false)
      await qc.invalidateQueries({ queryKey: ['projects', workspaceId] })
    },
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    create.mutate()
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>{workspace?.name ?? 'Workspace'}</h1>
          <p>Projects and boards for your team.</p>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)}>
          {open ? 'Cancel' : 'New project'}
        </button>
      </div>

      {open && (
        <form className={styles.createForm} onSubmit={onSubmit} style={{ marginBottom: '1.25rem' }}>
          <input
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            placeholder="KEY"
            value={key}
            onChange={(e) => setKey(e.target.value.toUpperCase())}
            pattern="[A-Z][A-Z0-9]*"
            minLength={2}
            maxLength={12}
            required
            style={{ width: 100 }}
          />
          <button type="submit" disabled={create.isPending}>
            Create
          </button>
        </form>
      )}

      {isLoading ? (
        <p>Loading projects…</p>
      ) : projects.length === 0 ? (
        <div className={styles.heroEmpty}>
          <h1>No projects yet</h1>
          <p>Create a project to get a kanban board with default columns.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {projects.map((p) => (
            <Link
              key={p.id}
              to={`/w/${workspaceId}/projects/${p.id}`}
              className={styles.projectLink}
            >
              <span className={styles.projectKey}>{p.key}</span>
              <h2>{p.name}</h2>
              {p.description && <p>{p.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
