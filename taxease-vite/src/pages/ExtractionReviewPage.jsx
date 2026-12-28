import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function ExtractionReviewPage({ fields, setFields, goToPage, showToast }) {
  const fieldsToConfirm = fields.filter((field) => !field.verified).length

  return (
    <>
      <PageHeading
        step="STEP 02 · HUMAN REVIEW"
        title="Extraction review"
        description="Edit the extracted values and save your review."
      >
        <StatusBadge variant="amber">{fieldsToConfirm} fields to confirm</StatusBadge>
      </PageHeading>
      <div className="workspace-notice warn">
        Confirm lower-confidence values against the source document before proceeding.
      </div>
      <section className="workspace-card">
        <h2>Extracted fields · uploaded Form 16</h2>
        <div className="workspace-table-wrap">
          {fields.length === 0 && (
            <p className="workspace-muted">
              No supported labeled fields were found. The extracted page text
              is saved; review the PDF and enter required values manually.
            </p>
          )}
          <table className="workspace-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Extracted value</th>
                <th>Confidence</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr key={field.id}>
                  <td>{field.label}</td>
                  <td>
                    <input
                      aria-label={`Extracted ${field.label}`}
                      value={field.value}
                      onChange={(event) =>
                        setFields((current) =>
                          current.map((item) =>
                            item.id === field.id
                              ? { ...item, value: event.target.value, verified: false }
                              : item,
                          ),
                        )
                      }
                    />
                  </td>
                  <td>{field.confidence}</td>
                  <td>
                    <StatusBadge variant={field.verified ? 'green' : 'amber'}>
                      {field.verified ? 'Verified' : 'Confirm'}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="workspace-actions">
          <WorkspaceButton
            onClick={() => {
              setFields((current) =>
                current.map((field) => ({ ...field, verified: true })),
              )
              showToast('Review saved in this demo.')
            }}
          >
            Save review
          </WorkspaceButton>
          <WorkspaceButton variant="alt" onClick={() => goToPage('profile')}>
            Continue →
          </WorkspaceButton>
        </div>
      </section>
    </>
  )
}

export default ExtractionReviewPage
