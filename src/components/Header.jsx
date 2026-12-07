import Avatar from './Avatar'
import { ROLE_LABEL } from '../lib/roles'

export default function Header({
  title,
  onTitle,
  canEdit,
  online,
  onToggleOnline,
  presence,
  me,
  role,
  theme,
  onTheme,
  onCatchUp,
  onHistory,
  onTasks,
  onReadiness,
  onShare,
  onExportMd,
  onExportPdf,
  onPrint,
  onLogout,
  catchBadge,
  taskBadge,
  autoSaveState,
}) {
  return (
    <header className="header">
      <div className="brand">
        <span className="logo">📄</span>
        <div>
          <b>CollabSpace</b>
          <small>Collaborative workspace</small>
        </div>
      </div>

      <div className="doc-title">
        <input
          value={title}
          readOnly={!canEdit}
          onChange={(e) => onTitle(e.target.value)}
          aria-label="Document title"
        />
        <small className={online ? 'ok' : 'warn'}>
          {autoSaveState === 'saving'
            ? '● Saving changes…'
            : autoSaveState === 'saved'
              ? '● All changes saved'
              : online
                ? '● Saved on this device · Live sync on'
                : '● Offline · edits saved locally, will merge on reconnect'}
        </small>
      </div>

      <div className="grow" />

      <div className="avatars" aria-label="People online">
        {presence.map((p) => (
          <Avatar key={p.id} name={p.name} color={p.color} size={30} />
        ))}
      </div>

      <button className="btn" onClick={onToggleOnline} title="Simulate losing / regaining the network">
        {online ? '📶 Go offline' : '🔌 Reconnect'}
      </button>
      <button className="btn" onClick={onCatchUp}>
        ✨ Catch me up {catchBadge > 0 && <span className="badge">{catchBadge}</span>}
      </button>
      <button className="btn task-board-button" onClick={onTasks}>
        🗂 Team board {taskBadge > 0 && <span className="badge">{taskBadge}</span>}
      </button>
      <button className="btn" onClick={onReadiness}>✓ Readiness</button>
      <button className="btn" onClick={onHistory}>🕘 History</button>
      <div className="menu">
        <button className="btn">⬇ Export</button>
        <div className="menu-items">
          <button onClick={onExportMd}>Markdown (.md)</button>
          <button onClick={onExportPdf}>PDF (.pdf)</button>
          <button onClick={onPrint}>Print / Save as PDF</button>
        </div>
      </div>
      <button className="btn primary" onClick={onShare}>↗ Share</button>
      <button className="btn icon" onClick={onTheme} title="Toggle dark mode">{theme === 'dark' ? '☀️' : '🌙'}</button>

      <div className="me">
        <Avatar name={me.name} color={me.color} size={28} />
        <span>
          <b>{me.name}</b>
          <small>{ROLE_LABEL[role]}</small>
        </span>
        <button className="link" onClick={onLogout}>Sign out</button>
      </div>
    </header>
  )
}
