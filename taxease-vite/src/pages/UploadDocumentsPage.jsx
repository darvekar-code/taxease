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
  const [documentType, setDocumentType] = useState('form16')
  const documentName = documentType === 'form26as' ? 'Form 26AS' : 'Form 16'

  async function uploadFile(file) {
    if (!file) return
    setUploadError('')

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError(`Choose a ${documentName} PDF file.`)
      return
    }

    const formData = new FormData()
    formData.append('file', file)
    const query = new URLSearchParams({ email })

    setIsUploading(true)
    try {
      const response = await fetch(
        `http://127.0.0.1:8000/documents/${documentType}?${query}`,
        { method: 'POST', body: formData },
      )
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.detail ?? `The ${documentName} upload failed.`)
      }

      setDocuments((current) => [
        ...current,
        {
          id: String(result.document_id),
          name: result.file_name,
          type: result.document_type === 'FORM_26AS' ? 'Form 26AS' : 'Form 16',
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
        `${documentName} saved. ${result.extracted_fields.length} field(s) extracted.`,
      )
    } catch (error) {
      console.error(`Could not upload ${documentName}:`, error)
      setUploadError(
        error instanceof Error ? error.message : `The ${documentName} upload failed.`,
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
        description="Upload a text-based Form 16 or Form 26AS PDF to save it and its extracted data to your tax return."
      />
      <section className="workspace-card">
        <label htmlFor="document-type">Document type</label>
        <select
          id="document-type"
          value={documentType}
          disabled={isUploading}
          onChange={(event) => setDocumentType(event.target.value)}
        >
          <option value="form16">Form 16</option>
          <option value="form26as">Form 26AS</option>
        </select>
        <div
          className="workspace-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            if (event.dataTransfer.files.length !== 1) {
              setUploadError(`Upload one ${documentName} PDF at a time.`)
              return
            }
            void uploadFile(event.dataTransfer.files[0])
          }}
        >
          <h2 aria-hidden="true">⇧</h2>
          <h3>Choose or drop a {documentName} PDF</h3>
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
          this account. Form 26AS extraction includes header details and each
          deductor's summary row only.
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
