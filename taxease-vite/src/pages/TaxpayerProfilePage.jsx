import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function TaxpayerProfilePage({ profile, setProfile, goToPage, showToast }) {
  function updateField(event) {
    const { name, value } = event.target
    setProfile((current) => ({ ...current, [name]: value }))
  }

  return (
    <>
      <PageHeading
        step="STEP 03 · CANONICAL PROFILE"
        title="Taxpayer profile"
        description="Consolidated information used by the tax engine."
      >
        <WorkspaceButton variant="alt" onClick={() => showToast('Profile saved locally.')}>
          Save profile
        </WorkspaceButton>
      </PageHeading>
      <div className="workspace-grid workspace-two-columns">
        <section className="workspace-card">
          <h2>Personal information</h2>
          <div className="workspace-form-grid">
            <div className="workspace-field">
              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                name="fullName"
                value={profile.fullName}
                onChange={updateField}
              />
            </div>
            <div className="workspace-field">
              <label htmlFor="profile-pan">PAN (sample)</label>
              <input id="profile-pan" name="pan" value={profile.pan} onChange={updateField} />
            </div>
            <div className="workspace-field">
              <label htmlFor="profile-year">Assessment year</label>
              <select
                id="profile-year"
                name="assessmentYear"
                value={profile.assessmentYear}
                onChange={updateField}
              >
                <option>2025–26</option>
                <option>2026–27</option>
              </select>
            </div>
            <div className="workspace-field">
              <label htmlFor="profile-residency">Residential status</label>
              <select
                id="profile-residency"
                name="residentialStatus"
                value={profile.residentialStatus}
                onChange={updateField}
              >
                <option>Resident</option>
                <option>Non-resident</option>
              </select>
            </div>
          </div>
          <hr />
          <h2>Income details (₹)</h2>
          {[
            ['salary', 'Gross salary'],
            ['otherIncome', 'Other income'],
            ['hra', 'HRA exemption'],
            ['section80c', 'Section 80C'],
            ['section80d', 'Section 80D'],
          ].map(([name, label]) => (
            <div className="workspace-field" key={name}>
              <label htmlFor={`profile-${name}`}>{label}</label>
              <input
                id={`profile-${name}`}
                name={name}
                type="number"
                value={profile[name]}
                onChange={updateField}
              />
            </div>
          ))}
        </section>
        <section className="workspace-card">
          <h2>Linked source documents</h2>
          <div className="workspace-list-row">
            <span>Form 16</span><StatusBadge variant="green">Linked</StatusBadge>
          </div>
          <div className="workspace-list-row">
            <span>Form 26AS</span><StatusBadge variant="green">Linked</StatusBadge>
          </div>
          <div className="workspace-list-row">
            <span>Bank statement</span><StatusBadge variant="amber">Check</StatusBadge>
          </div>
          <div className="workspace-notice">
            Store source document, page, bounding box, confidence and user-verification
            status for each extracted value.
          </div>
          <WorkspaceButton onClick={() => goToPage('reconcile')}>
            Continue to reconciliation →
          </WorkspaceButton>
        </section>
      </div>
    </>
  )
}

export default TaxpayerProfilePage
