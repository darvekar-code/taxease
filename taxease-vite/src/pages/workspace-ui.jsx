export function WorkspaceButton({
  children,
  variant = 'primary',
  className = '',
  ...props
}) {
  return (
    <button className={`workspace-button ${variant} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function PageHeading({ step, title, description, children }) {
  return (
    <div className="workspace-page-heading">
      <div>
        <p className="workspace-eyebrow">{step}</p>
        <h1>{title}</h1>
        <p className="workspace-muted">{description}</p>
      </div>
      {children}
    </div>
  )
}

export function StatusBadge({ children, variant = 'purple' }) {
  return <span className={`workspace-badge ${variant}`}>{children}</span>
}
