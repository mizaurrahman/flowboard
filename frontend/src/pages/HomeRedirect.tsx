import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { workspaceApi } from '../api/endpoints'
import styles from './Workspace.module.css'

export function HomeRedirect() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: workspaces, isLoading } = useQuery({
    queryKey: ['workspaces'],
    queryFn: workspaceApi.list,
  })
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  if (isLoading) return <div className="fb-loading">Loading workspaces…</div>
  if (workspaces && workspaces.length > 0) {
    return <Navigate to={`/w/${workspaces[0].id}`} replace />
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const ws = await workspaceApi.create(name.trim())
      await qc.invalidateQueries({ queryKey: ['workspaces'] })
      navigate(`/w/${ws.id}`, { replace: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.heroEmpty}>
        <h1>Welcome to Flowboard</h1>
        <p>Create your first workspace to organize projects and boards.</p>
        <form className={styles.createForm} onSubmit={onCreate}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workspace name"
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create workspace'}
          </button>
        </form>
      </div>
    </div>
  )
}
