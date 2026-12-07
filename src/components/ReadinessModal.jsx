import { useState } from 'react'
import Modal from './Modal'
import { download } from '../lib/utils'

export default function ReadinessModal({ title, checks, onClose }) {
  const [feedback, setFeedback] = useState('')
  const score = Math.round((checks.filter((check) => check.complete).length / checks.length) * 100)
  const report = [
    'CollabSpace document readiness report',
    `Document: ${title}`,
    `Readiness score: ${score}%`,
    `Generated: ${new Date().toLocaleString()}`,
    '',
    ...checks.map((check) => `${check.complete ? '[READY]' : '[NEEDS ATTENTION]'} ${check.label} — ${check.detail}`),
  ].join('\n')

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report)
      setFeedback('Report copied to clipboard.')
    } catch {
      setFeedback('Clipboard access is unavailable in this browser.')
    }
  }

  return (
    <Modal
      title="Document readiness"
      subtitle="A transparent, rule-based review of the document and its collaboration follow-ups."
      onClose={onClose}
      wide
    >
      <div className="readiness-score">
        <div>
          <strong>{score}%</strong>
          <span>readiness score</span>
        </div>
        <div
          className="readiness-progress"
          role="progressbar"
          aria-label="Document readiness"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={score}
        >
          <span style={{ width: `${score}%` }} />
        </div>
      </div>

      <ul className="readiness-checks">
        {checks.map((check) => (
          <li key={check.label} className={check.complete ? 'complete' : 'needs-attention'}>
            <span className="readiness-icon" aria-hidden="true">{check.complete ? '✓' : '!'}</span>
            <div>
              <strong>{check.label}</strong>
              <p>{check.detail}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="readiness-actions">
        <button className="btn" onClick={copyReport}>Copy report</button>
        <button className="btn primary" onClick={() => download('collabspace-readiness-report.txt', report)}>
          Download report
        </button>
      </div>
      {feedback && <p className="readiness-feedback" role="status">{feedback}</p>}
      <p className="muted small">This score is a checklist, not an AI assessment. Review the items against your team’s requirements.</p>
    </Modal>
  )
}
