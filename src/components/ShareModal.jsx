import { useState } from 'react'
import Modal from './Modal'
import Avatar from './Avatar'
import { TEAM, ROLES, ROLE_LABEL } from '../lib/roles'

export default function ShareModal({ roleOf, isOwner, onChangeRole, onClose }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      window.prompt('Copy this link', window.location.href)
    }
  }

  return (
    <Modal title="Share document" subtitle="Roles are enforced in the editor, comments and version actions." onClose={onClose}>
      <div className="share-link">
        <input readOnly value={window.location.href} />
        <button className="primary small-btn" onClick={copy}>
          {copied ? 'Copied ✓' : 'Copy link'}
        </button>
      </div>

      <div className="panel-label">PEOPLE WITH ACCESS</div>
      {TEAM.map((u) => (
        <div key={u.id} className="share-row">
          <Avatar name={u.name} color={u.color} size={30} />
          <b>{u.name}</b>
          <span className="grow" />
          {isOwner && u.role !== 'owner' ? (
            <select value={roleOf(u)} onChange={(e) => onChangeRole(u, e.target.value)}>
              {ROLES.filter((r) => r !== 'owner').map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          ) : (
            <span className="chip">{ROLE_LABEL[roleOf(u)]}</span>
          )}
        </div>
      ))}
      {!isOwner && <p className="muted small">Only the owner can change roles.</p>}
    </Modal>
  )
}
