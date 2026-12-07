import { radar } from '../lib/intelligence'

function Section({ title, items, render, empty }) {
  return (
    <div className="radar-section">
      <h4>
        {title} <span className="chip">{items.length}</span>
      </h4>
      {items.length === 0 ? <p className="muted small">{empty}</p> : items.map(render)}
    </div>
  )
}

export default function RadarPanel({ comments, decisions, me }) {
  const r = radar({ comments, decisions, me })
  return (
    <div className="panel-body">
      <div className="panel-label">COLLABORATION RADAR</div>
      <div className={'radar-level ' + r.level}>
        Attention level: <b>{r.level.toUpperCase()}</b>
      </div>

      <Section
        title="Mentions for you"
        items={r.myMentions}
        empty="No one is waiting on you."
        render={(c) => (
          <div key={c.id} className="mini">
            <b>{c.user}:</b> {c.text}
          </div>
        )}
      />
      <Section
        title="Unresolved comments"
        items={r.unresolved}
        empty="Everything is resolved."
        render={(c) => (
          <div key={c.id} className="mini">
            <b>{c.user}:</b> {c.text}
          </div>
        )}
      />
      <Section
        title="Action items"
        items={r.actionItems}
        empty="No action items detected."
        render={(c) => (
          <div key={c.id} className="mini">
            ☐ {c.text}
          </div>
        )}
      />
      <Section
        title="Open questions"
        items={r.questions}
        empty="No open questions."
        render={(c) => (
          <div key={c.id} className="mini">
            ❓ {c.text}
          </div>
        )}
      />
      <Section
        title="Decisions awaiting approval"
        items={r.openDecisions}
        empty="No pending decisions."
        render={(d) => (
          <div key={d.id} className="mini">
            {d.title}
          </div>
        )}
      />
      <Section
        title="Possible contradictions"
        items={r.contradictions}
        empty="No conflicting decisions found."
        render={(x) => (
          <div key={x.a.id + x.b.id} className="mini warn">
            ⚠️ “{x.a.title}” vs “{x.b.title}”
            <small> (shared: {x.shared.join(', ')})</small>
          </div>
        )}
      />
      <p className="muted small">Rule-based analysis of comments, mentions and decisions. No AI is used.</p>
    </div>
  )
}
