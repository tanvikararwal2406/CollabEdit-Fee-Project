// Word-level diff (longest common subsequence) used by the version "diff view".

export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html')
  doc.body.querySelectorAll('p,h1,h2,h3,li,pre,blockquote').forEach((n) => n.append('\n'))
  return doc.body.textContent || ''
}

const tokenize = (text) => text.match(/\S+|\n/g) || []

export function diffWords(oldText, newText) {
  const a = tokenize(oldText)
  const b = tokenize(newText)
  const n = a.length
  const m = b.length

  // Guard against very large documents (keeps the UI responsive).
  if (n * m > 4_000_000) {
    return [...a.map((v) => ({ t: 'del', v })), ...b.map((v) => ({ t: 'add', v }))]
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  const out = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ t: 'same', v: a[i] })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ t: 'del', v: a[i++] })
    } else {
      out.push({ t: 'add', v: b[j++] })
    }
  }
  while (i < n) out.push({ t: 'del', v: a[i++] })
  while (j < m) out.push({ t: 'add', v: b[j++] })
  return out
}

export function diffStats(parts) {
  return {
    added: parts.filter((p) => p.t === 'add' && p.v !== '\n').length,
    removed: parts.filter((p) => p.t === 'del' && p.v !== '\n').length,
  }
}
