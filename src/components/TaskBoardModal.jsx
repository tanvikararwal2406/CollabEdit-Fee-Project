import { useState } from 'react'
import Modal from './Modal'
import Avatar from './Avatar'
import { TEAM, userById } from '../lib/roles'
import { uid } from '../lib/utils'

const STATUSES = [
  { id: 'todo', label: 'To do' },
  { id: 'in-progress', label: 'In progress' },
  { id: 'done', label: 'Done' },
]

const todayLocal = () => {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

export default function TaskBoardModal({ tasks, api, me, canManage, log, onClose }) {
  const [title, setTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState(me.id)
  const [dueDate, setDueDate] = useState('')
  const [dropTarget, setDropTarget] = useState('')

  const completed = tasks.filter((task) => task.status === 'done').length
  const inProgress = tasks.filter((task) => task.status === 'in-progress').length
  const overdue = tasks.filter((task) => task.status !== 'done' && task.dueDate && task.dueDate < todayLocal()).length
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0

  const createTask = (event) => {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return

    const assignee = userById(assigneeId)
    if (!assignee) return

    api.push({
      id: uid(),
      title: cleanTitle,
      assigneeId: assignee.id,
      assigneeName: assignee.name,
      dueDate,
      status: 'todo',
      createdBy: me.name,
      createdAt: Date.now(),
    })
    log('task', `created task “${cleanTitle}” for ${assignee.name}`)
    setTitle('')
    setDueDate('')
  }

  const moveTask = (task, status) => {
    if (!canManage || task.status === status) return
    const label = STATUSES.find((item) => item.id === status)?.label
    if (!label) return
    api.update(task.id, { status })
    log('task', `moved “${task.title}” to ${label}`)
  }

  const handleDrop = (event, status) => {
    event.preventDefault()
    setDropTarget('')
    const task = tasks.find((item) => item.id === event.dataTransfer.getData('text/plain'))
    if (task) moveTask(task, status)
  }

  return (
    <Modal
      title="Team task board"
      subtitle="Plan work together and track every task from start to finish."
      onClose={onClose}
      wide
    >
      <div className="task-board-summary">
        <div><strong>{tasks.length}</strong><span>Total tasks</span></div>
        <div><strong>{inProgress}</strong><span>In progress</span></div>
        <div><strong>{completed}</strong><span>Completed</span></div>
        <div className={overdue ? 'overdue' : ''}><strong>{overdue}</strong><span>Overdue</span></div>
      </div>
      <div className="task-progress" aria-label={`${progress}% of tasks completed`}>
        <span style={{ width: `${progress}%` }} />
      </div>
      <p className="task-progress-label">{progress}% complete</p>

      {canManage ? (
        <form className="task-create-form" onSubmit={createTask}>
          <label className="task-title-field">
            <span>New task</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to get done?"
              maxLength={160}
              required
            />
          </label>
          <label>
            <span>Assign to</span>
            <select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
              {TEAM.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>
          <label>
            <span>Due date</span>
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </label>
          <button className="primary task-add" type="submit">＋ Add task</button>
        </form>
      ) : (
        <p className="muted small">You have view-only access to this task board.</p>
      )}

      <div className="task-board-columns">
        {STATUSES.map((status) => {
          const columnTasks = tasks.filter((task) => task.status === status.id)
          return (
            <section
              key={status.id}
              className={'task-column' + (dropTarget === status.id ? ' drop-target' : '')}
              onDragOver={(event) => {
                if (!canManage) return
                event.preventDefault()
                setDropTarget(status.id)
              }}
              onDragLeave={() => setDropTarget('')}
              onDrop={(event) => handleDrop(event, status.id)}
              aria-label={`${status.label}: ${columnTasks.length} tasks`}
            >
              <div className="task-column-heading">
                <h4>{status.label}</h4>
                <span className="task-count">{columnTasks.length}</span>
              </div>
              {columnTasks.length === 0 && <p className="task-empty">Drop a task here</p>}
              {columnTasks.map((task) => {
                const assignee = userById(task.assigneeId)
                const isOverdue = task.status !== 'done' && task.dueDate && task.dueDate < todayLocal()
                return (
                  <article
                    key={task.id}
                    className="task-card"
                    draggable={canManage}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', task.id)
                      event.dataTransfer.effectAllowed = 'move'
                    }}
                  >
                    <h5>{task.title}</h5>
                    <div className="task-card-assignee">
                      <Avatar name={assignee?.name || task.assigneeName} color={assignee?.color} size={22} />
                      <span>{assignee?.name || task.assigneeName}</span>
                    </div>
                    {task.dueDate && (
                      <small className={isOverdue ? 'task-due overdue' : 'task-due'}>
                        {isOverdue ? 'Overdue · ' : 'Due · '}
                        {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </small>
                    )}
                    <div className="task-card-footer">
                      <small>Added by {task.createdBy}</small>
                      {canManage ? (
                        <select
                          aria-label={`Change status of ${task.title}`}
                          value={task.status}
                          onChange={(event) => moveTask(task, event.target.value)}
                        >
                          {STATUSES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                        </select>
                      ) : (
                        <span className={`task-status ${task.status}`}>{status.label}</span>
                      )}
                    </div>
                  </article>
                )
              })}
            </section>
          )
        })}
      </div>
    </Modal>
  )
}
