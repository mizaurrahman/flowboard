import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { workspaceApi } from '../api/endpoints'
import type { WorkspaceRole } from '../api/types'
import styles from './Workspace.module.css'

export function MembersPage() {
  const { workspaceId = '' } = useParams()
  const qc = useQueryClient()
  const { data: members = [], isLoading } = useQuery({
    queryKey: ['members', workspaceId],
    queryFn: () => workspaceApi.members(workspaceId),
    enabled: !!workspaceId,
  })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<WorkspaceRole>('member')
  const [error, setError] = useState('')

  const invite = useMutation({
    mutationFn: () => workspaceApi.invite(workspaceId, email.trim(), role),
    onSuccess: async () => {
      setEmail('')
      setError('')
      await qc.invalidateQueries({ queryKey: ['members', workspaceId] })
    },
    onError: (err: Error) => setError(err.message),
  })

  const updateRole = useMutation({
    mutationFn: ({ memberId, next }: { memberId: string; next: WorkspaceRole }) =>
      workspaceApi.updateMember(workspaceId, memberId, next),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members', workspaceId] }),
  })

  const remove = useMutation({
    mutationFn: (memberId: string) => workspaceApi.removeMember(workspaceId, memberId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members', workspaceId] }),
  })

  function onInvite(e: FormEvent) {
    e.preventDefault()
    invite.mutate()
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Members</h1>
          <p>Invite registered users by email.</p>
        </div>
      </div>

      <div className={styles.panel}>
        <form className={styles.inlineForm} onSubmit={onInvite}>
          <input
            type="email"
            placeholder="user@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <select value={role} onChange={(e) => setRole(e.target.value as WorkspaceRole)}>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" disabled={invite.isPending}>
            Invite
          </button>
        </form>
        {error && <p style={{ color: 'var(--fb-danger)' }}>{error}</p>}

        {isLoading ? (
          <p>Loading…</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.user.name}</td>
                  <td>{m.user.email}</td>
                  <td>
                    <select
                      value={m.role}
                      onChange={(e) =>
                        updateRole.mutate({
                          memberId: m.id,
                          next: e.target.value as WorkspaceRole,
                        })
                      }
                    >
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.ghost}
                      onClick={() => remove.mutate(m.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
