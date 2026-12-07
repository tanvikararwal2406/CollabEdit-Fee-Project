import { useState } from 'react'
import Avatar from './Avatar'
import { TEAM, userById } from '../lib/roles'
import { relTime, uid } from '../lib/utils'

function renderText(text) {
  // Highlight @mentions of known team members.
  const names = TEAM.map((u) => u.name).join('|')
  const parts = text.split(new RegExp(`(@(?:${names})\\b)`, 'gi'))
  return parts.map((p, i) => (/^@/.test(p) ? <span key={i} className="mention">{p}</span> : p))
}

export default function CommentsPanel({ comments, api, me, perms, getSelection, onDecision, log }) {
  const [text, setText] = useState('')
  const [quote, setQuote] = useState('')
  const [filter, setFilter] = useState('all')

  const filteredComments = [...comments].filter((c) => {
    if (filter === 'open') return !c.resolved
    if (filter === 'resolved') return c.resolved
    return true
  }).reverse()

  const submit = () => {
    if (!text.trim()) return
    api.push({
      id: uid(),
      userId: me.id,
      user: me.name,
      text: text.trim(),
      quote: quote || '',
      time: Date.now(),
      resolved: false,
    })
    log('comment', `commented: “${text.trim().slice(0, 50)}${text.length > 50 ? '…' : ''}”`)
    setText('')
    setQuote('')
  }

  const attachSelection = () => setQuote(getSelection())
  const addMention = (name) => setText((t) => (t + (t && !t.endsWith(' ') ? ' ' : '') + '@' + name + ' '))

  const toggleResolved = (c) => {
    api.update(c.id, { resolved: !c.resolved, resolvedBy: me.name })
    log('resolve', `${c.resolved ? 'reopened' : 'resolved'} a comment by ${c.user}`)
  }

  return (
    <div className="panel-body">
      <div className="panel-label">DISCUSSION</div>
      <div className="filter-row">
        {['all', 'open', 'resolved'].map((option) => (
          <button
            key={option}
            className={'chip filter-chip' + (filter === option ? ' active' : '')}
            onClick={() => setFilter(option)}
          >
            {option === 'all' ? 'All' : option === 'open' ? 'Open' : 'Resolved'}
            <span className="filter-count">{option === 'all' ? comments.length : comments.filter((c) => (option === 'open' ? !c.resolved : c.resolved)).length}</span>
          </button>
        ))}
      </div>
      {filteredComments.length === 0 && <p className="muted small">No comments match this filter.</p>}
      {filteredComments.map((c) => (
        <div key={c.id} className={'card' + (c.resolved ? ' resolved' : '')}>
          <div className="card-head">
            <Avatar name={c.user} color={userById(c.userId)?.color} size={24} />
            <b>{c.user}</b>
            <small>{relTime(c.time)}</small>
            {c.resolved && <span className="chip green">Resolved</span>}
          </div>
          {c.quote && <blockquote className="quote">“{c.quote}”</blockquote>}
          <p>{renderText(c.text)}</p>
          <div className="card-actions">
            {perms.resolve && <button onClick={() => toggleResolved(c)}>{c.resolved ? 'Reopen' : 'Resolve'}</button>}
            {perms.decide && <button onClick={() => onDecision(c)}>Make decision</button>}
          </div>
        </div>
      ))}

      {perms.comment ? (
        <div className="composer">
          {quote && (
            <div className="quote small">
              “{quote.slice(0, 80)}” <button className="link" onClick={() => setQuote('')}>remove</button>
            </div>
          )}
          <textarea
            value={text}
            placeholder="Write a comment… use @ to mention"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
            }}
          />
          <div className="composer-row">
            <div className="mention-chips">
              {TEAM.filter((u) => u.id !== me.id).map((u) => (
                <button key={u.id} className="chip" onClick={() => addMention(u.name)}>@{u.name}</button>
              ))}
              <button className="chip" onClick={attachSelection} title="Attach the text you selected in the editor">
                📎 selection
              </button>
            </div>
            <button className="send" onClick={submit} title="Send (Ctrl+Enter)">➤</button>
          </div>
        </div>
      ) : (
        <p className="muted small">Viewers can read but not comment.</p>
      )}
    </div>
  )
}
