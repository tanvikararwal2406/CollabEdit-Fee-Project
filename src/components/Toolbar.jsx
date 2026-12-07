export default function Toolbar({ editor, canEdit, canSaveVersion, onSaveVersion }) {
  if (!editor) return null

  const btn = (label, action, active, title, disabled = !canEdit) => (
    <button
      type="button"
      className={'tb' + (active ? ' active' : '')}
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
    >
      {label}
    </button>
  )

  const setLink = () => {
    const prev = editor.getAttributes('link').href || ''
    const url = window.prompt('Link URL (leave empty to remove)', prev)
    if (url === null) return
    if (url === '') editor.chain().focus().unsetLink().run()
    else editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  const blockValue = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
      ? 'h2'
      : editor.isActive('heading', { level: 3 })
        ? 'h3'
        : 'p'

  const setBlock = (v) => {
    const c = editor.chain().focus()
    if (v === 'p') c.setParagraph().run()
    else c.toggleHeading({ level: Number(v[1]) }).run()
  }

  return (
    <div className="toolbar">
      {btn(<b>B</b>, () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'), 'Bold')}
      {btn(<i>I</i>, () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'), 'Italic')}
      {btn(<u>U</u>, () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'), 'Underline')}
      <span className="sep" />
      <select
        className="tb-select"
        value={blockValue}
        disabled={!canEdit}
        onChange={(e) => setBlock(e.target.value)}
      >
        <option value="p">Paragraph</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>
      <span className="sep" />
      {btn('• List', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'), 'Bullet list')}
      {btn('1. List', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'), 'Numbered list')}
      {btn('🔗', setLink, editor.isActive('link'), 'Link')}
      {btn('</>', () => editor.chain().focus().toggleCodeBlock().run(), editor.isActive('codeBlock'), 'Code block')}
      {btn('❝', () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote'), 'Quote')}
      <span className="grow" />
      {btn('↶', () => editor.chain().focus().undo().run(), false, 'Undo')}
      {btn('↷', () => editor.chain().focus().redo().run(), false, 'Redo')}
      <button
        type="button"
        className="tb save"
        disabled={!canSaveVersion}
        onClick={() => onSaveVersion('Manual save')}
        title="Save a named version"
      >
        💾 Save version
      </button>
    </div>
  )
}
