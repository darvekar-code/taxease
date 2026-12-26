import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function ReconciliationPage({
  mismatchReviewed,
  setMismatchReviewed,
  showToast,
  goToPage,
}) {
  return (
    <>
      <PageHeading
        step="STEP 04 · CROSS-DOCUMENT VALIDATION"
        title="Reconciliation centre"
        description="Compare extracted values across tax documents."
      >
        <WorkspaceButton variant="alt" onClick={() => showToast('Reconciliation refreshed.')}>
          ↻ Recheck
        </WorkspaceButton>
      </PageHeading>
      <div className="workspace-grid workspace-stats">
        <article className="workspace-card">Checks performed<div className="workspace-stat">4</div></article>
        <article className="workspace-card">Matched<div className="workspace-stat green-text">3</div></article>
        <article className="workspace-card">
          Needs attention<div className="workspace-stat amber-text">{mismatchReviewed ? 0 : 1}</div>
        </article>
        <article className="workspace-card">
          Overall status<div className="workspace-stat">{mismatchReviewed ? 'Ready' : 'Review'}</div>
        </article>
      </div>
      <section className="workspace-card">
        <h2>Document comparison</h2>
        <div className="workspace-table-wrap">
          <table className="workspace-table">
            <thead>
              <tr>
                <th>Data point</th>
                <th>Form 16</th>
                <th>26AS / AIS</th>
                <th>Result</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Employer TDS</td><td>₹85,000</td><td>₹85,000</td>
                <td><StatusBadge variant="green">Matched</StatusBadge></td><td>—</td>
              </tr>
              <tr>
                <td>Gross salary</td><td>₹12,50,000</td><td>₹12,50,000</td>
                <td><StatusBadge variant="green">Matched</StatusBadge></td><td>—</td>
              </tr>
              <tr>
                <td>Bank interest</td><td>₹12,000</td><td>₹14,500</td>
                <td>
                  <StatusBadge variant={mismatchReviewed ? 'green' : 'amber'}>
                    {mismatchReviewed ? 'Reviewed' : 'Mismatch'}
                  </StatusBadge>
                </td>
                <td>
                  {mismatchReviewed ? 'Done' : (
                    <WorkspaceButton
                      variant="alt"
                      onClick={() => {
                        setMismatchReviewed(true)
                        showToast('Issue marked reviewed.')
                      }}
                    >
                      Review
                    </WorkspaceButton>
                  )}
                </td>
              </tr>
              <tr>
                <td>PAN</td><td>ABCDE1234F</td><td>ABCDE1234F</td>
                <td><StatusBadge variant="green">Matched</StatusBadge></td><td>—</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className={`workspace-notice ${mismatchReviewed ? '' : 'warn'}`}>
          {mismatchReviewed
            ? 'Marked as reviewed in this prototype. Check source documents and confirm the correct value in a real system.'
            : 'AIS shows ₹2,500 more interest income. Check other bank accounts or deposits before confirming.'}
        </div>
        <WorkspaceButton onClick={() => goToPage('compute')}>
          Continue to tax computation →
        </WorkspaceButton>
      </section>
    </>
  )
}

export default ReconciliationPage
