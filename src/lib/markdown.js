// Minimal HTML -> Markdown converter for the "Export as Markdown" feature.

function walk(node, ctx = {}) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE) return ''

  const inner = () => Array.from(node.childNodes).map((c) => walk(c, ctx)).join('')
  switch (node.tagName.toLowerCase()) {
    case 'h1': return `# ${inner()}\n\n`
    case 'h2': return `## ${inner()}\n\n`
    case 'h3': return `### ${inner()}\n\n`
    case 'p': return `${inner()}\n\n`
    case 'strong':
    case 'b': return `**${inner()}**`
    case 'em':
    case 'i': return `*${inner()}*`
    case 'u': return `<u>${inner()}</u>`
    case 'code': return `\`${inner()}\``
    case 'pre': return `\`\`\`\n${node.textContent}\n\`\`\`\n\n`
    case 'a': return `[${inner()}](${node.getAttribute('href') || ''})`
    case 'blockquote': return inner().trim().split('\n').map((l) => `> ${l}`).join('\n') + '\n\n'
    case 'br': return '\n'
    case 'ul':
      return Array.from(node.children).map((li) => `- ${walk(li, ctx).trim()}`).join('\n') + '\n\n'
    case 'ol':
      return Array.from(node.children).map((li, i) => `${i + 1}. ${walk(li, ctx).trim()}`).join('\n') + '\n\n'
    default: return inner()
  }
}

export function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html')
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim() + '\n'
}
