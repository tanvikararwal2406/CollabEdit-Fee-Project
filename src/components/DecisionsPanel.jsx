import { useState } from 'react'
import { clock } from '../lib/utils'

export default function DecisionsPanel({ decisions, api, perms, draft, clearDraft, addDecision, log }) {
  const [title, setTitle] = useState('')
  const [why, setWhy] = useState('')

  // A comment can be promoted to a decision ("Make decision" button) -> prefill the form.
  const t = draft ? draft.title : title
  const w = draft ? draft.rationale : why

  const submit = () => {
    if (!t.trim()) return
    addDecision(t.trim(), w.trim())
    setTitle('')
    setWhy('')
    clearDraft()
  }

  const setStatus = (d, status) => {
    api.update(d.id, { status })
    log('decision', `marked decision “${d.title}” as ${status}`)
  }

  return (
    <div className="panel-body">
      <div className="panel-label">DECISION MEMORY</div>
      {decisions.length === 0 && <p className="muted small">No decisions recorded yet.</p>}
      {[...decisions].reverse().map((d) => (
        <div key={d.id} className="card">
          <div className="card-head">
            <b>{d.title}</b>
            <span className={'chip ' + (d.status === 'accepted' ? 'green' : d.status === 'rejected' ? 'red' : 'amber')}>
              {d.status}
            </span>
          </div>
          {d.rationale && <p>{d.rationale}</p>}
          <small className="muted">
            by {d.user} at {clock(d.time)}
          </small>
          {perms.decide && d.status === 'proposed' && (
            <div className="card-actions">
              <button onClick={() => setStatus(d, 'accepted')}>Accept</button>
              <button onClick={() => setStatus(d, 'rejected')}>Reject</button>
            </div>
          )}
        </div>
      ))}

      {perms.decide ? (
        <div className="composer">
          <input
            value={t}
            placeholder="Decision (e.g. Use Yjs for sync)"
            onChange={(e) => (draft ? null : setTitle(e.target.value))}
            readOnly={!!draft}
          />
          <textarea value={w} placeholder="Why? (rationale)" onChange={(e) => (draft ? null : setWhy(e.target.value))} readOnly={!!draft} />
          <div className="composer-row">
            {draft && <button className="link" onClick={clearDraft}>cancel</button>}
            <span className="grow" />
            <button className="primary small-btn" onClick={submit}>Record decision</button>
          </div>
        </div>
      ) : (
        <p className="muted small">Only owners and editors can record decisions.</p>
      )}
    </div>
  )
}
