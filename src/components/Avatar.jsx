export default function Avatar({ name, color = '#6366f1', size = 28, online }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: color + '22', color, fontSize: size * 0.42 }}
      title={name}
    >
      {name?.[0]?.toUpperCase()}
      {online !== undefined && <i className={'dot ' + (online ? 'on' : 'off')} />}
    </span>
  )
}
