import { useMemo, useState } from 'react'
import Modal from './Modal'
import { diffWords, diffStats, htmlToText } from '../lib/diff'
import { clock } from '../lib/utils'

export default function HistoryModal({ versions, currentHtml, canRestore, onRestore, onClose }) {
  const [sel, setSel] = useState(null) // { index, against: 'previous' | 'current' }

  const parts = useMemo(() => {
    if (!sel) return null
    const v = versions[sel.index]
    const base = sel.against === 'previous' ? versions[sel.index - 1]?.html || '' : v.html
    const target = sel.against === 'previous' ? v.html : currentHtml
    return diffWords(htmlToText(base), htmlToText(target))
  }, [sel, versions, currentHtml])

  const stats = parts ? diffStats(parts) : null
  const list = versions.map((v, i) => ({ v, i })).reverse()

  return (
    <Modal title="Version history" subtitle="Saved versions of this document." onClose={onClose} wide>
      <div className="history">
        <div className="history-list">
          {list.length === 0 && <p className="muted small">No versions yet. Click “Save version” in the toolbar.</p>}
          {list.map(({ v, i }) => (
            <div key={v.id} className={'version' + (sel?.index === i ? ' active' : '')}>
              <span className="vbadge">v{i + 1}</span>
              <div className="vinfo">
                <b>{v.user}</b>
                <small>{v.label}</small>
              </div>
              <small className="muted">{clock(v.time)}</small>
              <div className="vactions">
                <button onClick={() => setSel({ index: i, against: 'previous' })}>Changes</button>
                <button onClick={() => setSel({ index: i, against: 'current' })}>vs now</button>
                {canRestore && <button onClick={() => onRestore(v, i + 1)}>Restore</button>}
              </div>
            </div>
          ))}
        </div>

        <div className="diff">
          {!parts && <p className="muted small">Pick “Changes” (vs previous version) or “vs now” to see a diff.</p>}
          {parts && (
            <>
              <div className="diff-stats">
                <span className="ins">+{stats.added} words</span> <span className="del">−{stats.removed} words</span>
                <small className="muted">
                  {' '}
                  {sel.against === 'previous' ? `v${sel.index + 1} compared with ${sel.index ? 'v' + sel.index : 'empty'}` : `v${sel.index + 1} compared with current`}
                </small>
              </div>
              <div className="diff-body">
                {parts.map((p, k) =>
                  p.v === '\n' ? (
                    <br key={k} />
                  ) : (
                    <span key={k} className={p.t === 'add' ? 'ins' : p.t === 'del' ? 'del' : ''}>
                      {p.v}{' '}
                    </span>
                  ),
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
