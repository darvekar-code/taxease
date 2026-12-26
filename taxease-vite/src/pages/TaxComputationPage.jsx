import { useState } from 'react'
import { calculateSlabTax, formatRupees } from './workspace-data'
import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function TaxComputationPage({ showToast }) {
  const [inputs, setInputs] = useState({
    salary: '1250000',
    otherIncome: '12000',
    deductions: '235000',
    tds: '85000',
  })

  function updateInput(event) {
    const { name, value } = event.target
    setInputs((current) => ({ ...current, [name]: value }))
  }

  const salary = Number(inputs.salary) || 0
  const otherIncome = Number(inputs.otherIncome) || 0
  const deductions = Number(inputs.deductions) || 0
  const tds = Number(inputs.tds) || 0
  const oldTax = calculateSlabTax(
    Math.max(0, salary + otherIncome - 50000 - deductions),
    [[250000, 0], [500000, 0.05], [1000000, 0.2], [Infinity, 0.3]],
  )
  const newTax = calculateSlabTax(
    Math.max(0, salary + otherIncome - 75000),
    [
      [400000, 0],
      [800000, 0.05],
      [1200000, 0.1],
      [1600000, 0.15],
      [2000000, 0.2],
      [2400000, 0.25],
      [Infinity, 0.3],
    ],
  )
  const estimatedTax = Math.min(oldTax, newTax)

  return (
    <>
      <PageHeading
        step="STEP 05 · DETERMINISTIC TAX ENGINE"
        title="Tax computation"
        description="Illustrative old vs new regime estimate."
      >
        <StatusBadge variant="amber">Demo calculation</StatusBadge>
      </PageHeading>
      <div className="workspace-notice warn">
        Simplified estimates only. Actual slabs, rebates, deductions and exemptions
        must be verified for the assessment year. Not tax advice.
      </div>
      <div className="workspace-grid workspace-two-columns">
        <section className="workspace-card">
          <h2>Calculation inputs (₹)</h2>
          {[
            ['salary', 'Gross salary'],
            ['otherIncome', 'Other income'],
            ['deductions', 'Old-regime deductions / exemptions combined'],
            ['tds', 'TDS paid'],
          ].map(([name, label]) => (
            <div className="workspace-field" key={name}>
              <label htmlFor={`tax-${name}`}>{label}</label>
              <input
                id={`tax-${name}`}
                name={name}
                type="number"
                value={inputs[name]}
                onChange={updateInput}
              />
            </div>
          ))}
          <WorkspaceButton variant="alt" onClick={() => showToast('Estimate recalculated.')}>
            Recalculate
          </WorkspaceButton>
        </section>
        <section className="workspace-taxbox">
          <span className="workspace-muted">Lower estimated tax (before TDS)</span>
          <br />
          <strong>{formatRupees(estimatedTax)}</strong>
          <hr />
          <div className="workspace-list-row"><span>Old regime</span><b>{formatRupees(oldTax)}</b></div>
          <div className="workspace-list-row"><span>New regime</span><b>{formatRupees(newTax)}</b></div>
          <hr />
          <div className="workspace-list-row">
            <span>Balance / refund estimate</span>
            <b>
              {tds >= estimatedTax ? 'Refund estimate: ' : 'Payable estimate: '}
              {formatRupees(Math.abs(tds - estimatedTax))}
            </b>
          </div>
          <p className="workspace-small workspace-muted">
            Simplified slab calculation; statutory adjustments may not be fully represented.
          </p>
        </section>
      </div>
    </>
  )
}

export default TaxComputationPage
