import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../app/AuthContext'
import { workspaceApi } from '../api/endpoints'
import styles from './Shell.module.css'

export function Shell() {
  const { user, logout } = useAuth()
  const { workspaceId } = useParams()
  const navigate = useNavigate()
  const { data: workspaces = [] } = useQuery({
    queryKey: ['workspaces'],
    queryFn: workspaceApi.list,
  })

  const activeId = workspaceId ?? workspaces[0]?.id

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <NavLink to="/" className={styles.brand}>
          <span className={styles.mark}>Fb</span>
          Flowboard
        </NavLink>
        {workspaces.length > 0 && (
          <select
            className={styles.workspaceSelect}
            value={activeId ?? ''}
            onChange={(e) => navigate(`/w/${e.target.value}`)}
            aria-label="Workspace"
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        )}
        <div className={styles.spacer} />
        <div className={styles.userMenu}>
          <span>{user?.name}</span>
          <button type="button" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <div className={styles.body}>
        {activeId && (
          <nav className={styles.nav}>
            <NavLink
              to={`/w/${activeId}`}
              end
              className={({ isActive }) => (isActive ? styles.navActive : undefined)}
            >
              Projects
            </NavLink>
            <NavLink
              to={`/w/${activeId}/members`}
              className={({ isActive }) => (isActive ? styles.navActive : undefined)}
            >
              Members
            </NavLink>
          </nav>
        )}
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
