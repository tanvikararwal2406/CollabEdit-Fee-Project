import Avatar from './Avatar'
import { userById } from '../lib/roles'
import { relTime } from '../lib/utils'

const ICON = { edit: '✏️', comment: '💬', resolve: '✔️', version: '🕘', restore: '↩️', decision: '✅', role: '🔑', join: '👋' }

export default function ActivityPanel({ activity }) {
  return (
    <div className="panel-body">
      <div className="panel-label">RECENT ACTIVITY</div>
      {activity.length === 0 && <p className="muted small">Nothing yet.</p>}
      {[...activity].reverse().slice(0, 60).map((a) => (
        <div key={a.id} className="activity-row">
          <Avatar name={a.user} color={userById(a.userId)?.color} size={22} />
          <div>
            <span>
              <b>{a.user}</b> {a.text}
            </span>
            <small>
              {ICON[a.type] || '•'} {relTime(a.time)}
            </small>
          </div>
        </div>
      ))}
    </div>
  )
}
