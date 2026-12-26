import { useState } from 'react'
import { formatRupees } from './workspace-data'
import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function ItrGenerationPage({ profile, showToast }) {
  const [formType, setFormType] = useState('ITR-1 (illustrative)')
  const [preview, setPreview] = useState('')

  function generatePreview() {
    const data = {
      assessment_year: profile.assessmentYear.replace('–', '-'),
      form: formType.startsWith('ITR-1') ? 'ITR-1' : 'ITR-2',
      taxpayer: {
        name: profile.fullName,
        pan: profile.pan,
        residential_status: profile.residentialStatus,
      },
      income: {
        gross_salary: Number(profile.salary) || 0,
        other_sources: Number(profile.otherIncome) || 0,
      },
      deductions: {
        hra_exemption: Number(profile.hra) || 0,
        section_80c: Number(profile.section80c) || 0,
        section_80d: Number(profile.section80d) || 0,
      },
      metadata: { prototype: true, validated: false, filing_status: 'Not filed' },
    }
    setPreview(JSON.stringify(data, null, 2))
    showToast('Mock ITR JSON generated.')
  }

  async function copyPreview() {
    if (!preview) {
      showToast('Generate the JSON preview first.')
      return
    }

    try {
      await navigator.clipboard.writeText(preview)
      showToast('JSON copied.')
    } catch {
      showToast('Clipboard unavailable in this browser.')
    }
  }

  function downloadSummary() {
    const summary = [
      'TAXEASE AI — DEMO TAX SUMMARY',
      `Assessment Year: ${profile.assessmentYear}`,
      'Sample data only. Not tax advice and not filed.',
      `Taxpayer: ${profile.fullName} (sample)`,
      `Gross salary: ${formatRupees(Number(profile.salary) || 0)}`,
      `Other income: ${formatRupees(Number(profile.otherIncome) || 0)}`,
    ].join('\n')
    const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'TaxEaseAI_Demo_Summary.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeading
        step="STEP 06 · RETURN PREPARATION"
        title="ITR generation"
        description="Preview mock ITR JSON and download a demo summary."
      >
        <StatusBadge>Not connected to e-filing</StatusBadge>
      </PageHeading>
      <div className="workspace-grid workspace-two-columns">
        <section className="workspace-card">
          <h2>Return configuration</h2>
          <div className="workspace-field">
            <label htmlFor="itr-form">Suggested form</label>
            <select
              id="itr-form"
              value={formType}
              onChange={(event) => setFormType(event.target.value)}
            >
              <option>ITR-1 (illustrative)</option>
              <option>ITR-2 (illustrative)</option>
            </select>
          </div>
          <div className="workspace-field">
            <label htmlFor="itr-year">Assessment year</label>
            <select id="itr-year" value={profile.assessmentYear} disabled>
              <option>2025–26</option>
              <option>2026–27</option>
            </select>
          </div>
          <div className="workspace-notice">
            Form selection is indicative and depends on the full income profile and applicable rules.
          </div>
          <div className="workspace-actions">
            <WorkspaceButton onClick={generatePreview}>Generate mock ITR JSON</WorkspaceButton>
            <WorkspaceButton variant="alt" onClick={downloadSummary}>
              Download summary
            </WorkspaceButton>
          </div>
        </section>
        <section className="workspace-card">
          <div className="workspace-row">
            <h2>JSON preview</h2>
            <WorkspaceButton variant="ghost" onClick={copyPreview}>Copy</WorkspaceButton>
          </div>
          <pre className="workspace-preview">
            {preview || 'Click “Generate mock ITR JSON” to create a preview.'}
          </pre>
        </section>
      </div>
      <section className="workspace-card">
        <h2>Before finalizing</h2>
        <div className="workspace-list-row">
          Extracted fields reviewed <StatusBadge variant="amber">Pending</StatusBadge>
        </div>
        <div className="workspace-list-row">
          Reconciliation resolved <StatusBadge variant="amber">Pending</StatusBadge>
        </div>
        <div className="workspace-list-row">
          Tax computation verified <StatusBadge>Demo only</StatusBadge>
        </div>
        <div className="workspace-list-row">
          ITR schema validated <StatusBadge>Not implemented</StatusBadge>
        </div>
      </section>
    </>
  )
}

export default ItrGenerationPage
