// Collaboration Intelligence: rule-based analysis (no AI/LLM needed).
//  - Collaboration Radar : what needs attention right now
//  - Catch Me Up        : what changed while the user was away

const ACTION_RE = /\b(todo|to-do|need to|needs to|should|must|please|action|fix|add|update|check|review|make sure)\b/i
const NEGATION_RE = /\b(not|no|never|don't|dont|avoid|without|remove|drop|skip)\b/i
const STOP = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'will', 'use', 'using', 'into', 'have', 'our', 'are', 'was', 'not',
  'but', 'all', 'can', 'its', 'than', 'then', 'they', 'them', 'their', 'only', 'also', 'more', 'some', 'when', 'what',
])

const keywords = (text) =>
  new Set(
    (text || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !STOP.has(w)),
  )

export const mentions = (text, name) =>
  new RegExp(`@${name}\\b`, 'i').test(text || '')

export function radar({ comments, decisions, me }) {
  const unresolved = comments.filter((c) => !c.resolved)
  const myMentions = unresolved.filter((c) => mentions(c.text, me.name) && c.userId !== me.id)
  const actionItems = unresolved.filter((c) => ACTION_RE.test(c.text))
  const questions = unresolved.filter((c) => c.text.includes('?'))
  const openDecisions = decisions.filter((d) => d.status === 'proposed')

  // Potential contradictions: two live decisions about the same topic where one is negated.
  const live = decisions.filter((d) => d.status !== 'rejected')
  const contradictions = []
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i]
      const b = live[j]
      const ka = keywords(a.title + ' ' + a.rationale)
      const kb = keywords(b.title + ' ' + b.rationale)
      const shared = [...ka].filter((w) => kb.has(w))
      const negA = NEGATION_RE.test(a.title)
      const negB = NEGATION_RE.test(b.title)
      if (shared.length >= 2 && negA !== negB) contradictions.push({ a, b, shared: shared.slice(0, 4) })
    }
  }

  const score = myMentions.length * 3 + contradictions.length * 3 + openDecisions.length * 2 + unresolved.length
  const level = score >= 8 ? 'high' : score >= 3 ? 'medium' : 'low'
  return { unresolved, myMentions, actionItems, questions, openDecisions, contradictions, level }
}

export function catchMeUp({ activity, comments, decisions, versions, me, since }) {
  const others = (x) => x.userId !== me.id && x.time > since
  const newComments = comments.filter(others)
  const newDecisions = decisions.filter(others)
  const newVersions = versions.filter(others)
  const edits = activity.filter((a) => others(a) && a.type === 'edit')
  const myMentions = comments.filter((c) => !c.resolved && mentions(c.text, me.name) && c.userId !== me.id)
  const unresolved = comments.filter((c) => !c.resolved)
  const people = [...new Set(activity.filter(others).map((a) => a.user))]

  const lines = []
  if (people.length) lines.push({ icon: '👥', text: `${people.join(', ')} ${people.length > 1 ? 'were' : 'was'} active while you were away.` })
  if (edits.length) lines.push({ icon: '✏️', text: `${edits.length} editing session${edits.length > 1 ? 's' : ''} by teammates.` })
  if (newVersions.length) lines.push({ icon: '🕘', text: `${newVersions.length} new version${newVersions.length > 1 ? 's' : ''} saved (latest: “${newVersions[newVersions.length - 1].label}”).` })
  if (newComments.length) lines.push({ icon: '💬', text: `${newComments.length} new comment${newComments.length > 1 ? 's' : ''}.` })
  if (newDecisions.length) lines.push({ icon: '✅', text: `${newDecisions.length} decision${newDecisions.length > 1 ? 's' : ''} recorded: ${newDecisions.map((d) => d.title).join('; ')}.` })
  if (myMentions.length) lines.push({ icon: '@', text: `You are mentioned in ${myMentions.length} unresolved comment${myMentions.length > 1 ? 's' : ''}.` })
  if (unresolved.length) lines.push({ icon: '⚠️', text: `${unresolved.length} comment${unresolved.length > 1 ? 's are' : ' is'} still unresolved.` })

  const quiet = lines.length === 0
  return {
    quiet,
    headline: quiet ? 'You are all caught up — nothing new since your last visit.' : 'Here is what happened since your last visit:',
    lines,
  }
}
