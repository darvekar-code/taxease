import { useEffect, useState } from 'react'
import DashboardPage from '../pages/DashboardPage'
import ExtractionReviewPage from '../pages/ExtractionReviewPage'
import ItrGenerationPage from '../pages/ItrGenerationPage'
import ReconciliationPage from '../pages/ReconciliationPage'
import TaxComputationPage from '../pages/TaxComputationPage'
import TaxpayerProfilePage from '../pages/TaxpayerProfilePage'
import UploadDocumentsPage from '../pages/UploadDocumentsPage'
import {
  initialExtractedFields,
  initialProfile,
  workspacePages,
} from '../pages/workspace-data'
import './TaxEaseWorkspace.css'

function TaxEaseWorkspace({
  email,
  taxpayer,
  apiDocuments,
  apiExtractedFields,
  onSignOut,
}) {
  const [activePage, setActivePage] = useState('dashboard')
  const [documents, setDocuments] = useState(() =>
    apiDocuments.map((document, index) => ({
      id: `${index}-${document.file_name ?? 'document'}`,
      name: document.file_name ?? 'Unnamed document',
      type:
        document.document_type === 'FORM_16'
          ? 'Form 16'
          : document.document_type === 'FORM_26AS'
            ? 'Form 26AS'
          : document.document_type ?? document.type ?? 'Database document',
      status:
        document.processing_status === 'PROCESSED'
          ? 'Processed'
          : document.processing_status === 'REVIEW_REQUIRED'
            ? 'Review required'
            : document.status ?? 'In database',
    })),
  )
  const [fields, setFields] = useState(() =>
    apiExtractedFields === null
      ? initialExtractedFields
      : apiExtractedFields.map((field) => ({
          id: field.field_id,
          fieldId: field.field_id,
          documentId: field.document_id,
          label: field.field_name.replaceAll('_', ' '),
          value: field.field_value ?? '',
          confidence: 'Not assessed',
          verified: field.extraction_method === 'MANUAL',
        })),
  )
  const [profile, setProfile] = useState(initialProfile)
  const [mismatchReviewed, setMismatchReviewed] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  function goToPage(pageId) {
    setActivePage(pageId)
    window.scrollTo(0, 0)
  }

  function renderPage() {
    switch (activePage) {
      case 'upload':
        return (
          <UploadDocumentsPage
            email={email}
            documents={documents}
            setDocuments={setDocuments}
            setFields={setFields}
            goToPage={goToPage}
            showToast={setToast}
          />
        )
      case 'review':
        return (
          <ExtractionReviewPage
            fields={fields}
            setFields={setFields}
            goToPage={goToPage}
            showToast={setToast}
          />
        )
      case 'profile':
        return (
          <TaxpayerProfilePage
            profile={profile}
            setProfile={setProfile}
            goToPage={goToPage}
            showToast={setToast}
          />
        )
      case 'reconcile':
        return (
          <ReconciliationPage
            mismatchReviewed={mismatchReviewed}
            setMismatchReviewed={setMismatchReviewed}
            showToast={setToast}
            goToPage={goToPage}
          />
        )
      case 'compute':
        return <TaxComputationPage showToast={setToast} />
      case 'itr':
        return <ItrGenerationPage profile={profile} showToast={setToast} />
      default:
        return (
          <DashboardPage
            email={email}
            taxpayer={taxpayer}
            documents={documents}
            goToPage={goToPage}
          />
        )
    }
  }

  const currentPage =
    workspacePages.find((page) => page.id === activePage) ?? workspacePages[0]

  return (
    <div className="tax-workspace">
      <aside className="workspace-sidebar">
        <div className="workspace-brand">TaxEase <span>AI</span></div>
        <nav aria-label="TaxEase workspace pages">
          {workspacePages.map((page) => (
            <button
              className={page.id === activePage ? 'active' : ''}
              key={page.id}
              type="button"
              aria-current={page.id === activePage ? 'page' : undefined}
              onClick={() => goToPage(page.id)}
            >
              <span aria-hidden="true">{page.icon}</span> {page.label}
            </button>
          ))}
        </nav>
        <p className="workspace-sidebar-note">
          Demo environment · AY 2025–26<br />
          Sample data only. No real filing.
        </p>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <span>Workspace / <b>{currentPage.label}</b></span>
          <div className="workspace-user">
            <span>{email}</span>
            <button type="button" onClick={onSignOut}>Sign out</button>
          </div>
        </header>
        <div className="workspace-content">{renderPage()}</div>
      </main>

      {toast && <div className="workspace-toast" role="status">{toast}</div>}
    </div>
  )
}

export default TaxEaseWorkspace
