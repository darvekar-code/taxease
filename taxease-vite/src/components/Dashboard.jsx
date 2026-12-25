import './Dashboard.css'

const checklistItems = [
  'Confirm your personal details',
  'Add income information',
  'Review deductions and credits',
]

function Dashboard({ email, onSignOut }) {
  const initials = email.slice(0, 1).toUpperCase()

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <a className="dashboard-brand" href="/" aria-label="TaxEase home">
          <span className="dashboard-brand-mark" aria-hidden="true">
            T
          </span>
          <span>TaxEase AI</span>
        </a>

        <div className="dashboard-account">
          <span className="dashboard-avatar" aria-hidden="true">
            {initials}
          </span>
          <span className="dashboard-email">{email}</span>
          <button className="dashboard-signout" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <div className="dashboard-content">
        <section className="dashboard-welcome" aria-labelledby="dashboard-title">
          <div>
            <p className="dashboard-eyebrow">YOUR TAX WORKSPACE</p>
            <h1 id="dashboard-title">Welcome back</h1>
            <p>Let’s take the next step toward getting your tax return ready.</p>
          </div>
          <a className="dashboard-primary" href="#filing-checklist">
            View your checklist <span aria-hidden="true">→</span>
          </a>
        </section>

        <section className="dashboard-overview" aria-label="Filing overview">
          <article className="overview-card">
            <span className="overview-label">CURRENT FILING</span>
            <strong>2025 tax return</strong>
            <span className="overview-detail">
              <span className="overview-status-dot" /> Not started
            </span>
          </article>
          <article className="overview-card">
            <span className="overview-label">YOUR PROGRESS</span>
            <strong>0%</strong>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Tax return progress"
              aria-valuenow="0"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span />
            </div>
            <span className="overview-detail">Just getting started</span>
          </article>
          <article className="overview-card">
            <span className="overview-label">TAX DOCUMENTS</span>
            <strong>0 uploaded</strong>
            <span className="overview-detail">Your documents will appear here</span>
          </article>
        </section>

        <section className="dashboard-lower">
          <article
            className="dashboard-card checklist-card"
            id="filing-checklist"
            aria-labelledby="checklist-title"
          >
            <div className="dashboard-card-heading">
              <div>
                <p className="dashboard-eyebrow">A SIMPLE PLACE TO START</p>
                <h2 id="checklist-title">Your filing checklist</h2>
              </div>
              <span className="checklist-count">0 of 3 complete</span>
            </div>
            <p className="checklist-intro">
              Work through these steps at your own pace. Your progress will be
              saved here as you go.
            </p>
            <ol className="checklist-items">
              {checklistItems.map((item, index) => (
                <li key={item}>
                  <span className="checklist-number">{index + 1}</span>
                  <span>{item}</span>
                  <span className="checklist-state">Not started</span>
                </li>
              ))}
            </ol>
          </article>

          <aside className="dashboard-card next-step-card">
            <div className="next-step-icon" aria-hidden="true">
              ✓
            </div>
            <p className="dashboard-eyebrow">READY WHEN YOU ARE</p>
            <h2>Start with the basics</h2>
            <p>
              Gather your personal details and tax documents. You can come back
              and continue whenever you’re ready.
            </p>
            <span className="next-step-note">Your dashboard is a demo preview.</span>
          </aside>
        </section>

        <footer className="dashboard-footer">
          <span>© 2026 TaxEase AI</span>
          <span>Demo dashboard · Your progress is not saved</span>
        </footer>
      </div>
    </main>
  )
}

export default Dashboard
