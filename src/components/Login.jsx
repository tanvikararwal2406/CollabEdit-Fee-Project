import Avatar from './Avatar'
import { TEAM, ROLE_LABEL } from '../lib/roles'

export default function Login({ onLogin }) {
  return (
    <div className="login">
      <div className="login-card">
        <div className="brand-big">CollabSpace</div>
        <p className="muted">Real-time collaborative document editor</p>
        <h3>Sign in as a team member</h3>
        <div className="login-list">
          {TEAM.map((u) => (
            <button key={u.id} className="login-user" onClick={() => onLogin(u)}>
              <Avatar name={u.name} color={u.color} size={36} />
              <span>
                <b>{u.name}</b>
                <small>{ROLE_LABEL[u.role]} (default role)</small>
              </span>
            </button>
          ))}
        </div>
        <p className="hint">
          Tip: open this page in <b>two browser tabs</b> and sign in as different people to see live
          editing, cursors and presence.
        </p>
      </div>
    </div>
  )
}
