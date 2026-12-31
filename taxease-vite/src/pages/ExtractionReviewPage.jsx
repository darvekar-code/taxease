import { useState } from 'react'
import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function ExtractionReviewPage({ fields, setFields, goToPage, showToast }) {
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const fieldsToConfirm = fields.filter((field) => !field.verified).length
  const documentId = fields[0]?.documentId
  const canSave =
    fields.length > 0 &&
    Number.isInteger(documentId) &&
    fields.every(
      (field) =>
        Number.isInteger(field.fieldId) && field.documentId === documentId,
    )

  async function saveReview() {
    if (!canSave) return

    setIsSaving(true)
    setSaveError('')
    try {
      const response = await fetch(
        `http://127.0.0.1:8000/documents/${documentId}/extracted-fields/review`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: fields.map((field) => ({
              field_id: field.fieldId,
              value: field.value,
            })),
          }),
        },
      )
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.detail ?? 'Could not save the review.')
      }

      setFields((current) =>
        current.map((field) => ({ ...field, verified: true })),
      )
      showToast('Reviewed values saved to the database.')
    } catch (error) {
      console.error('Could not save extracted-field review:', error)
      setSaveError(
        error instanceof Error ? error.message : 'Could not save the review.',
      )
    } finally {
      setIsSaving(false)
    }
  }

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
        <h2>Extracted fields · uploaded document</h2>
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
        {!canSave && fields.length > 0 && (
          <p className="workspace-notice warn" role="status">
            Upload a supported document to save these fields to the database.
          </p>
        )}
        {saveError && (
          <p className="workspace-notice warn" role="alert">
            {saveError}
          </p>
        )}
        <div className="workspace-actions">
          <WorkspaceButton
            disabled={!canSave || isSaving}
            onClick={() => void saveReview()}
          >
            {isSaving ? 'Saving…' : 'Save review'}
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
