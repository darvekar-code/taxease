import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'
import { useState } from 'react'

function UploadDocumentsPage({
  email,
  documents,
  setDocuments,
  setFields,
  goToPage,
  showToast,
}) {
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  async function uploadFile(file) {
    if (!file) return
    setUploadError('')

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Choose a Form 16 PDF file.')
      return
    }

    const formData = new FormData()
    formData.append('file', file)
    const query = new URLSearchParams({ email })

    setIsUploading(true)
    try {
      const response = await fetch(
        `http://127.0.0.1:8000/documents/form16?${query}`,
        { method: 'POST', body: formData },
      )
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.detail ?? 'The Form 16 upload failed.')
      }

      setDocuments((current) => [
        ...current,
        {
          id: String(result.document_id),
          name: result.file_name,
          type: 'Form 16',
          status:
            result.processing_status === 'PROCESSED'
              ? 'Processed'
              : 'Review required',
        },
      ])
      setFields(
        result.extracted_fields.map((field, index) => ({
          id: field.field_id ?? `${result.document_id}-${field.field_name}-${index}`,
          fieldId: field.field_id,
          documentId: result.document_id,
          label: field.field_name.replaceAll('_', ' '),
          value: field.value,
          confidence: 'Not assessed',
          verified: false,
        })),
      )
      showToast(
        `Form 16 saved. ${result.extracted_fields.length} field(s) extracted.`,
      )
    } catch (error) {
      console.error('Could not upload Form 16:', error)
      setUploadError(
        error instanceof Error ? error.message : 'The Form 16 upload failed.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  function handleFileChange(event) {
    void uploadFile(event.target.files?.[0])
    event.target.value = ''
  }

  return (
    <>
      <PageHeading
        step="STEP 01 · INTAKE"
        title="Upload your documents"
        description="Upload a text-based Form 16 PDF to save it and its extracted data to your tax return."
      />
      <section className="workspace-card">
        <div
          className="workspace-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            if (event.dataTransfer.files.length !== 1) {
              setUploadError('Upload one Form 16 PDF at a time.')
              return
            }
            void uploadFile(event.dataTransfer.files[0])
          }}
        >
          <h2 aria-hidden="true">⇧</h2>
          <h3>Choose or drop a Form 16 PDF</h3>
          <p className="workspace-muted">
            Text-based PDF only · maximum 20 MB · scanned PDFs are not supported yet
          </p>
          <label className="workspace-button primary" htmlFor="workspace-files">
            {isUploading ? 'Uploading…' : 'Browse files'}
          </label>
          <input
            id="workspace-files"
            type="file"
            accept=".pdf,application/pdf"
            disabled={isUploading}
            onChange={handleFileChange}
          />
        </div>
        <div className="workspace-notice">
          The PDF is stored in the backend uploads folder. Page text and detected
          fields are saved to the database for the latest tax return linked to
          this account.
        </div>
        {uploadError && (
          <p className="workspace-notice warn" role="alert">
            {uploadError}
          </p>
        )}
        <h2>Uploaded files</h2>
        <div className="workspace-table-wrap">
          <table className="workspace-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Detected type</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((document) => (
                <tr key={document.id}>
                  <td>{document.name}</td>
                  <td>{document.type}</td>
                  <td>
                    <StatusBadge variant={document.status.includes('Review') ? 'amber' : 'green'}>
                      {document.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="workspace-actions">
          <WorkspaceButton variant="alt" onClick={() => goToPage('review')}>
            Go to review →
          </WorkspaceButton>
        </div>
      </section>
    </>
  )
}

export default UploadDocumentsPage
