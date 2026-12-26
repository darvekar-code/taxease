import { classifyDocument } from './workspace-data'
import { PageHeading, StatusBadge, WorkspaceButton } from './workspace-ui'

function UploadDocumentsPage({ documents, setDocuments, goToPage, showToast }) {
  function addFiles(files) {
    const selectedFiles = Array.from(files ?? [])
    const timestamp = Date.now()
    const newDocuments = selectedFiles.map((file, index) => ({
      id: `upload-${timestamp}-${index}`,
      name: file.name,
      type: classifyDocument(file.name),
      status: 'Added · not processed',
    }))

    if (newDocuments.length > 0) {
      setDocuments((current) => [...current, ...newDocuments])
      showToast('Files added locally to this demo.')
    }
  }

  function handleFileChange(event) {
    addFiles(event.target.files)
    event.target.value = ''
  }

  function processDocuments() {
    setDocuments((current) =>
      current.map((document) => ({
        ...document,
        status: 'Processed · simulated',
      })),
    )
    showToast('Simulated classification and extraction complete.')
  }

  return (
    <>
      <PageHeading
        step="STEP 01 · INTAKE"
        title="Upload your documents"
        description="Add tax documents. Classification and extraction are simulated."
      />
      <section className="workspace-card">
        <div
          className="workspace-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            addFiles(event.dataTransfer.files)
          }}
        >
          <h2 aria-hidden="true">⇧</h2>
          <h3>Drag and drop files here</h3>
          <p className="workspace-muted">PDF, JPG or PNG · files remain in your browser</p>
          <label className="workspace-button primary" htmlFor="workspace-files">
            Browse files
          </label>
          <input
            id="workspace-files"
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={handleFileChange}
          />
        </div>
        <div className="workspace-notice">
          No file is sent to a server in this prototype.
        </div>
        <h2>Uploaded files</h2>
        <div className="workspace-table-wrap">
          <table className="workspace-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Detected type</th>
                <th>Status</th>
                <th aria-label="Actions" />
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
                  <td>
                    <WorkspaceButton
                      variant="ghost"
                      onClick={() =>
                        setDocuments((current) =>
                          current.filter((item) => item.id !== document.id),
                        )
                      }
                    >
                      Remove
                    </WorkspaceButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="workspace-actions">
          <WorkspaceButton onClick={processDocuments}>
            Run AI classification &amp; extraction
          </WorkspaceButton>
          <WorkspaceButton variant="alt" onClick={() => goToPage('review')}>
            Go to review →
          </WorkspaceButton>
        </div>
      </section>
    </>
  )
}

export default UploadDocumentsPage
