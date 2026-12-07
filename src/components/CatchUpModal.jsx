import Modal from './Modal'
import { catchMeUp } from '../lib/intelligence'

export default function CatchUpModal({ data, since, onClose }) {
  const r = catchMeUp({ ...data, since })
  return (
    <Modal
      title="Catch me up"
      subtitle={since ? `Changes since your last visit (${new Date(since).toLocaleTimeString()})` : 'First visit'}
      onClose={onClose}
    >
      <p>{r.headline}</p>
      <ul className="catchup">
        {r.lines.map((l, i) => (
          <li key={i}>
            <span>{l.icon}</span> {l.text}
          </li>
        ))}
      </ul>
      <p className="muted small">Generated from activity, comments, decisions and versions (rule-based).</p>
      <div className="modal-foot">
        <button className="primary" onClick={onClose}>
          Got it
        </button>
      </div>
    </Modal>
  )
}
