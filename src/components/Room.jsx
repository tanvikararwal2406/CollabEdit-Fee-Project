import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'

import { useOnline, usePresence, useYArray, useYMap } from '../hooks/useCollab'
import { can } from '../lib/roles'
import { catchMeUp } from '../lib/intelligence'
import { htmlToMarkdown } from '../lib/markdown'
import { download, uid, wordCount } from '../lib/utils'

import Header from './Header'
import Toolbar from './Toolbar'
import CommentsPanel from './CommentsPanel'
import ActivityPanel from './ActivityPanel'
import RadarPanel from './RadarPanel'
import DecisionsPanel from './DecisionsPanel'
import PeopleList from './PeopleList'
import HistoryModal from './HistoryModal'
import ShareModal from './ShareModal'
import CatchUpModal from './CatchUpModal'
import TaskBoardModal from './TaskBoardModal'
import ReadinessModal from './ReadinessModal'

const WELCOME = `
<h1>Welcome to CollabSpace</h1>
<p>This document is <strong>shared live</strong>. Open the app in a second tab, sign in as another person and type here — changes merge instantly with no overwriting.</p>
<h2>Project goals</h2>
<ul>
  <li>Simple and clean rich-text editing</li>
  <li>Real multi-user editing with live cursors</li>
  <li>Comments, decisions and version history for the whole team</li>
</ul>
`

const PERMS = ['edit', 'comment', 'resolve', 'version', 'restore', 'decide', 'task', 'share']

function getDocumentHeadings(editor) {
  if (!editor) return []

  const headings = []
  editor.state.doc.descendants((node, position) => {
    if (node.type.name === 'heading') {
      headings.push({
        level: node.attrs.level,
        position: position + 1,
        text: node.textContent.trim() || '(Untitled heading)',
      })
    }
  })
  return headings
}

export default function Room({ ctx, user, onLogout, theme, onTheme }) {
  const { doc, provider } = ctx
  const [focusMode, setFocusMode] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [copiedSummary, setCopiedSummary] = useState(false)
  const [headings, setHeadings] = useState([])

  // ---- shared state (all stored inside the Yjs document, so it syncs + works offline) ----
  const [roles, rolesMap] = useYMap(doc, 'roles')
  const [meta, metaMap] = useYMap(doc, 'meta')
  const [comments, commentApi] = useYArray(doc, 'comments')
  const [versions, versionApi] = useYArray(doc, 'versions')
  const [activity, activityApi] = useYArray(doc, 'activity')
  const [decisions, decisionApi] = useYArray(doc, 'decisions')
  const [tasks, taskApi] = useYArray(doc, 'tasks')

  const roleOf = useCallback((u) => roles[u.id] ?? u.role, [roles])
  const role = roleOf(user)
  const perms = useMemo(() => Object.fromEntries(PERMS.map((p) => [p, can(role, p)])), [role])

  const presence = usePresence(provider.awareness)
  const online = useOnline(provider)

  // ---- UI state ----
  const [tab, setTab] = useState('comments')
  const [modal, setModal] = useState(null) // 'history' | 'share' | 'catchup' | 'tasks' | 'readiness'
  const [html, setHtml] = useState('')
  const [words, setWords] = useState(0)
  const [decisionDraft, setDecisionDraft] = useState(null)
  const [toast, setToast] = useState('')
  const [autoSaveState, setAutoSaveState] = useState('saved')
  const [summary, setSummary] = useState('')

  const lastSeenKey = `cs_lastseen_${user.id}`
  const sinceRef = useRef(Number(localStorage.getItem(lastSeenKey)) || 0)
  const dirty = useRef(false)
  const lastEditLog = useRef(0)
  const joined = useRef(false)
  const versionsRef = useRef(versions)
  versionsRef.current = versions
  const dataRef = useRef({})
  dataRef.current = { activity, comments, decisions, versions, me: user }

  const flash = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2200)
  }

  const log = useCallback(
    (type, text) =>
      activityApi.push({ id: uid(), type, text, user: user.name, userId: user.id, time: Date.now() }),
    [activityApi, user.id, user.name],
  )

  // ---- editor (TipTap + Yjs binding; remote cursors come from Yjs awareness) ----
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ history: false }), // Yjs provides undo/redo
        Underline,
        Link.configure({ openOnClick: false }),
        Placeholder.configure({ placeholder: 'Start writing…' }),
        Collaboration.configure({ document: doc, field: 'content' }),
        CollaborationCursor.configure({ provider, user: { name: user.name, color: user.color } }),
      ],
      editable: perms.edit,
      editorProps: { attributes: { class: 'doc-content' } },
    },
    [doc, provider],
  )

  useEffect(() => {
    editor?.setEditable(perms.edit)
  }, [editor, perms.edit])

  // keep awareness (presence) in sync with the current role
  useEffect(() => {
    provider.awareness.setLocalStateField('member', { id: user.id, name: user.name, color: user.color, role })
  }, [provider, user, role])

  // track document changes (local vs remote)
  useEffect(() => {
    if (!editor) return undefined
    setHtml(editor.getHTML())
    setWords(wordCount(editor.getText()))
    setHeadings(getDocumentHeadings(editor))
    const onUpdate = ({ transaction }) => {
      setHtml(editor.getHTML())
      setWords(wordCount(editor.getText()))
      setHeadings(getDocumentHeadings(editor))
      const sync = transaction.getMeta('y-sync$')
      if (sync && sync.isChangeOrigin) return // change came from another user
      dirty.current = true
      if (Date.now() - lastEditLog.current > 30000) {
        lastEditLog.current = Date.now()
        log('edit', 'edited the document')
      }
    }
    editor.on('update', onUpdate)
    return () => editor.off('update', onUpdate)
  }, [editor, log])

  // ---- versions ----
  const saveVersion = useCallback(
    (label, auto = false) => {
      if (!editor) return
      const current = editor.getHTML()
      const last = versionsRef.current[versionsRef.current.length - 1]
      if (last && last.html === current) {
        setAutoSaveState('saved')
        if (!auto) flash('No changes since the last version')
        return
      }
      setAutoSaveState('saving')
      versionApi.push({ id: uid(), label, user: user.name, userId: user.id, time: Date.now(), html: current })
      log('version', `saved version v${versionsRef.current.length + 1} (${label})`)
      dirty.current = false
      setAutoSaveState('saved')
      if (!auto) flash('Version saved')
    },
    [editor, user.id, user.name, versionApi, log],
  )

  const restoreVersion = (v, number) => {
    if (!editor) return
    saveVersion('Before restore', true)
    editor.commands.setContent(v.html, true)
    log('restore', `restored version v${number}`)
    setModal(null)
    flash(`Restored v${number}`)
  }

  // first person with edit rights seeds the welcome text + v1 (only if the doc is truly empty)
  useEffect(() => {
    if (!editor || !perms.edit) return undefined
    const t = setTimeout(() => {
      if (!metaMap.get('seeded') && doc.getXmlFragment('content').length === 0) {
        metaMap.set('seeded', true)
        editor.commands.setContent(WELCOME, true)
        versionApi.push({ id: uid(), label: 'Created the document', user: user.name, userId: user.id, time: Date.now(), html: editor.getHTML() })
      }
    }, 700)
    return () => clearTimeout(t)
  }, [editor, perms.edit, doc, metaMap, versionApi, user])

  // auto-save a version once a minute if there are local changes
  useEffect(() => {
    if (!editor || !perms.version) return undefined
    const id = setInterval(() => {
      if (dirty.current) saveVersion('Auto-saved', true)
    }, 60000)
    return () => clearInterval(id)
  }, [editor, perms.version, saveVersion])

  // ---- join log + "last seen" heartbeat (powers Catch Me Up) ----
  useEffect(() => {
    if (!joined.current) {
      joined.current = true
      log('join', 'joined the document')
    }
    const beat = () => localStorage.setItem(lastSeenKey, String(Date.now()))
    beat()
    const id = setInterval(beat, 10000)
    window.addEventListener('beforeunload', beat)
    return () => {
      clearInterval(id)
      beat()
      window.removeEventListener('beforeunload', beat)
    }
  }, [lastSeenKey, log])

  // auto-open Catch Me Up when returning to a document that changed
  useEffect(() => {
    if (!sinceRef.current) return undefined
    const t = setTimeout(() => {
      if (!catchMeUp({ ...dataRef.current, since: sinceRef.current }).quiet) setModal('catchup')
    }, 1200)
    return () => clearTimeout(t)
  }, [])

  const closeCatchUp = () => {
    sinceRef.current = Date.now()
    setModal(null)
  }

  const catchBadge = activity.filter((a) => a.userId !== user.id && a.time > sinceRef.current && sinceRef.current > 0).length

  // ---- actions ----
  const addDecision = (title, rationale) => {
    decisionApi.push({ id: uid(), title, rationale, status: 'proposed', user: user.name, userId: user.id, time: Date.now() })
    log('decision', `proposed a decision: “${title}”`)
  }

  const makeDecisionFromComment = (c) => {
    setDecisionDraft({ title: c.text.slice(0, 90), rationale: `From ${c.user}'s comment.` })
    setTab('decisions')
  }

  const changeRole = (u, newRole) => {
    rolesMap.set(u.id, newRole)
    log('role', `changed ${u.name}'s role to ${newRole}`)
  }

  const getSelection = () => {
    if (!editor) return ''
    const { from, to } = editor.state.selection
    return editor.state.doc.textBetween(from, to, ' ')
  }

  const title = meta.title ?? 'My Collaborative Document'
  const unresolved = comments.filter((c) => !c.resolved).length
  const activeDecisions = decisions.filter((d) => d.status === 'proposed').length
  const openTasks = tasks.filter((task) => task.status !== 'done').length
  const chars = editor ? editor.getText().length : 0
  const readMinutes = Math.max(1, Math.ceil(words / 200))
  const summaryText = `${title}\nWords: ${words}\nCharacters: ${chars}\nComments: ${comments.length}\nDecisions: ${activeDecisions}\nRead time: ${readMinutes} min`
  const searchMatch = searchTerm.trim() ? editor?.getText().toLowerCase().includes(searchTerm.trim().toLowerCase()) : false
  const readinessChecks = [
    {
      label: 'Document title',
      complete: title.trim().length > 0 && title !== 'My Collaborative Document',
      detail: title === 'My Collaborative Document' ? 'Replace the default title with a descriptive project name.' : 'A descriptive title has been set.',
    },
    {
      label: 'Content length',
      complete: words >= 50,
      detail: words >= 50 ? `${words} words provide a substantive starting point.` : `${words} words so far; add at least 50 words for a useful review.`,
    },
    {
      label: 'Document structure',
      complete: headings.length > 0,
      detail: headings.length ? `${headings.length} heading${headings.length === 1 ? '' : 's'} make the document easier to navigate.` : 'Add a heading to organize the document and enable the outline.',
    },
    {
      label: 'Comments reviewed',
      complete: unresolved === 0,
      detail: unresolved === 0 ? 'No unresolved comments remain.' : `${unresolved} unresolved comment${unresolved === 1 ? '' : 's'} need review.`,
    },
    {
      label: 'Decisions confirmed',
      complete: activeDecisions === 0,
      detail: activeDecisions === 0 ? 'No decisions are waiting for confirmation.' : `${activeDecisions} proposed decision${activeDecisions === 1 ? '' : 's'} still need confirmation.`,
    },
    {
      label: 'Team tasks completed',
      complete: openTasks === 0,
      detail: openTasks === 0 ? 'No open team tasks remain.' : `${openTasks} open team task${openTasks === 1 ? '' : 's'} remain.`,
    },
  ]

  const generateSummary = () => {
    if (!editor) return
    const text = editor.getText().replace(/\s+/g, ' ').trim()
    if (!text) {
      flash('Add some text before generating a summary')
      return
    }

    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean)
    const topWords = [...new Set(text.toLowerCase().match(/\b[a-z]{4,}\b/g) || [])]
      .sort((a, b) => text.toLowerCase().split(b).length - text.toLowerCase().split(a).length)
      .slice(0, 4)

    const overview = sentences.slice(0, 2).join(' ').slice(0, 220)
    const nextSummary = `${title}: ${overview}${overview.endsWith('.') ? '' : '.'} Key themes include ${topWords.join(', ') || 'the current project priorities'}.`
    setSummary(nextSummary)
    flash('AI-style summary generated')
  }

  const copySummary = async () => {
    const content = summary || summaryText
    try {
      await navigator.clipboard.writeText(content)
      setCopiedSummary(true)
      flash('Summary copied to clipboard')
      setTimeout(() => setCopiedSummary(false), 1800)
    } catch {
      flash('Copy is unavailable in this browser')
    }
  }

  const addAgendaTemplate = () => {
    if (!editor) return
    editor.chain().focus().insertContent(`
      <h2>Team agenda</h2>
      <ul>
        <li>Review current progress</li>
        <li>Call out blockers and risks</li>
        <li>Confirm owners and deadlines</li>
      </ul>
      <p><strong>Notes:</strong> Add key decisions or action items here.</p>
    `).run()
    flash('Agenda template inserted')
  }

  return (
    <div className={'app' + (focusMode ? ' focus-mode' : '')}>
      <Header
        title={title}
        onTitle={(t) => metaMap.set('title', t)}
        canEdit={perms.edit}
        online={online}
        onToggleOnline={() => provider.setOnline(!online)}
        presence={presence}
        me={user}
        role={role}
        theme={theme}
        onTheme={onTheme}
        onCatchUp={() => setModal('catchup')}
        onHistory={() => setModal('history')}
        onTasks={() => setModal('tasks')}
        onReadiness={() => setModal('readiness')}
        onShare={() => setModal('share')}
        onExportMd={() => editor && download(`${title}.md`, htmlToMarkdown(editor.getHTML()), 'text/markdown')}
        onExportPdf={() => window.print()}
        onPrint={() => window.print()}
        onLogout={onLogout}
        catchBadge={catchBadge}
        taskBadge={openTasks}
        autoSaveState={autoSaveState}
      />

      <div className="main">
        <section className="editor-col">
          <Toolbar editor={editor} canEdit={perms.edit} canSaveVersion={perms.version} onSaveVersion={saveVersion} />
          {!perms.edit && (
            <div className="banner">
              You have <b>{role}</b> access — editing is disabled{perms.comment ? ', but you can comment.' : '.'}
            </div>
          )}
          <div className="page-wrap">
            <div className="page">
              <EditorContent editor={editor} />
            </div>
          </div>
          <footer className="statusbar">
            <span>{words} words</span>
            <span>
              {presence.length} online · {online ? 'live sync' : 'offline (local only)'} · IndexedDB persistence on
            </span>
          </footer>
        </section>

        <aside className="side">
          <div className="insights">
            <div className="panel-label">Document insights</div>
            <div className="stats-grid">
              <div className="mini-stat">
                <span>Words</span>
                <strong>{words}</strong>
              </div>
              <div className="mini-stat">
                <span>Chars</span>
                <strong>{chars}</strong>
              </div>
              <div className="mini-stat">
                <span>Read</span>
                <strong>{readMinutes} min</strong>
              </div>
              <div className="mini-stat">
                <span>Comments</span>
                <strong>{comments.length}</strong>
              </div>
            </div>

            <div className="insight-actions">
              <button className="btn" onClick={generateSummary}>Generate summary</button>
              <button className="btn" onClick={copySummary}>{copiedSummary ? 'Copied' : 'Copy summary'}</button>
              <button className="btn primary" onClick={() => setFocusMode((v) => !v)}>
                {focusMode ? 'Exit focus' : 'Focus mode'}
              </button>
            </div>

            {summary && (
              <div className="summary-box">
                <div className="panel-label">AI SUMMARY</div>
                <p>{summary}</p>
              </div>
            )}

            <div className="search-box">
              <label htmlFor="doc-search">Quick search</label>
              <input
                id="doc-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search the document"
              />
              <small className={searchTerm.trim() ? (searchMatch ? 'ok' : 'warn') : ''}>
                {searchTerm.trim()
                  ? searchMatch
                    ? 'Match found in current document'
                    : 'No match found'
                  : 'Search by keyword or phrase'}
              </small>
            </div>

            <div className="outline-box">
              <div className="panel-label">Document outline</div>
              {headings.length ? (
                <nav aria-label="Document outline">
                  {headings.map((heading) => (
                    <button
                      key={`${heading.position}-${heading.text}`}
                      type="button"
                      className="outline-item"
                      style={{ '--heading-level': heading.level }}
                      onClick={() => editor?.chain().focus().setTextSelection(heading.position).scrollIntoView().run()}
                      title={`Jump to ${heading.text}`}
                    >
                      {heading.text}
                    </button>
                  ))}
                </nav>
              ) : (
                <small>Add a heading to create document navigation.</small>
              )}
            </div>

            <div className="template-box">
              <button className="btn" onClick={addAgendaTemplate}>Insert agenda</button>
            </div>
          </div>

          <div className="tabs">
            {[
              ['comments', '💬 Comments', unresolved],
              ['activity', 'Activity'],
              ['radar', 'Radar'],
              ['decisions', 'Decisions', activeDecisions],
            ].map(([id, label, n]) => (
              <button key={id} className={'tab' + (tab === id ? ' active' : '')} onClick={() => setTab(id)}>
                {label} {n > 0 && <span className="badge">{n}</span>}
              </button>
            ))}
          </div>

          {tab === 'comments' && (
            <CommentsPanel
              comments={comments}
              api={commentApi}
              me={user}
              perms={perms}
              getSelection={getSelection}
              onDecision={makeDecisionFromComment}
              log={log}
            />
          )}
          {tab === 'activity' && <ActivityPanel activity={activity} />}
          {tab === 'radar' && <RadarPanel comments={comments} decisions={decisions} me={user} />}
          {tab === 'decisions' && (
            <DecisionsPanel
              decisions={decisions}
              api={decisionApi}
              perms={perms}
              draft={decisionDraft}
              clearDraft={() => setDecisionDraft(null)}
              addDecision={addDecision}
              log={log}
            />
          )}

          <PeopleList presence={presence} roleOf={roleOf} />
        </aside>
      </div>

      {modal === 'history' && (
        <HistoryModal
          versions={versions}
          currentHtml={html}
          canRestore={perms.restore}
          onRestore={restoreVersion}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'share' && (
        <ShareModal roleOf={roleOf} isOwner={perms.share} onChangeRole={changeRole} onClose={() => setModal(null)} />
      )}
      {modal === 'catchup' && (
        <CatchUpModal data={dataRef.current} since={sinceRef.current} onClose={closeCatchUp} />
      )}
      {modal === 'tasks' && (
        <TaskBoardModal
          tasks={tasks}
          api={taskApi}
          me={user}
          canManage={perms.task}
          log={log}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'readiness' && (
        <ReadinessModal title={title} checks={readinessChecks} onClose={() => setModal(null)} />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
