import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { projectApi } from '../api/endpoints'
import styles from './Workspace.module.css'

export function ProjectSettingsPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const qc = useQueryClient()
  const { data: project } = useQuery({
    queryKey: ['project', workspaceId, projectId],
    queryFn: () => projectApi.get(workspaceId, projectId),
    enabled: !!workspaceId && !!projectId,
  })
  const { data: labels = [] } = useQuery({
    queryKey: ['labels', workspaceId, projectId],
    queryFn: () => projectApi.labels(workspaceId, projectId),
    enabled: !!workspaceId && !!projectId,
  })

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [labelName, setLabelName] = useState('')
  const [labelColor, setLabelColor] = useState('#0F766E')

  useEffect(() => {
    if (project) {
      setName(project.name)
      setDescription(project.description ?? '')
    }
  }, [project])

  const save = useMutation({
    mutationFn: () =>
      projectApi.update(workspaceId, projectId, {
        name: name.trim(),
        description: description.trim() || null,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', workspaceId, projectId] }),
  })

  const createLabel = useMutation({
    mutationFn: () =>
      projectApi.createLabel(workspaceId, projectId, {
        name: labelName.trim(),
        color: labelColor,
      }),
    onSuccess: async () => {
      setLabelName('')
      await qc.invalidateQueries({ queryKey: ['labels', workspaceId, projectId] })
    },
  })

  const deleteLabel = useMutation({
    mutationFn: (labelId: string) => projectApi.deleteLabel(workspaceId, projectId, labelId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['labels', workspaceId, projectId] }),
  })

  function onSave(e: FormEvent) {
    e.preventDefault()
    save.mutate()
  }

  function onLabel(e: FormEvent) {
    e.preventDefault()
    if (labelName.trim()) createLabel.mutate()
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Project settings</h1>
          <p>
            <Link to={`/w/${workspaceId}/projects/${projectId}`}>← Back to board</Link>
          </p>
        </div>
      </div>

      <div className={styles.panel} style={{ marginBottom: '1rem' }}>
        <form
          className={styles.createForm}
          onSubmit={onSave}
          style={{ flexDirection: 'column', alignItems: 'stretch' }}
        >
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Key
            <input value={project?.key ?? ''} disabled />
          </label>
          <label>
            Description
            <input value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <button type="submit" disabled={save.isPending}>
            Save project
          </button>
        </form>
      </div>

      <div className={styles.panel}>
        <h2 style={{ marginTop: 0 }}>Labels</h2>
        <form className={styles.inlineForm} onSubmit={onLabel}>
          <input
            placeholder="Label name"
            value={labelName}
            onChange={(e) => setLabelName(e.target.value)}
            required
          />
          <input
            type="color"
            value={labelColor}
            onChange={(e) => setLabelColor(e.target.value)}
            aria-label="Label color"
          />
          <button type="submit">Add label</button>
        </form>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Color</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {labels.map((l) => (
              <tr key={l.id}>
                <td>{l.name}</td>
                <td>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      background: l.color,
                      verticalAlign: 'middle',
                      marginRight: 8,
                    }}
                  />
                  {l.color}
                </td>
                <td>
                  <button
                    type="button"
                    className={styles.ghost}
                    onClick={() => deleteLabel.mutate(l.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
