import Avatar from './Avatar'
import { TEAM, ROLE_LABEL } from '../lib/roles'

export default function PeopleList({ presence, roleOf }) {
  const onlineIds = new Set(presence.map((p) => p.id))
  return (
    <div className="people">
      <div className="panel-label">PEOPLE IN THIS DOCUMENT</div>
      {TEAM.map((u) => {
        const online = onlineIds.has(u.id)
        return (
          <div key={u.id} className="person">
            <Avatar name={u.name} color={u.color} size={28} online={online} />
            <span>
              <b>{u.name}</b>
              <small>{ROLE_LABEL[roleOf(u)]}</small>
            </span>
            <span className={'chip ' + (online ? 'green' : '')}>{online ? 'Online' : 'Offline'}</span>
          </div>
        )
      })}
    </div>
  )
}
