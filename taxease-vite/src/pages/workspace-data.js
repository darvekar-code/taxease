export const workspacePages = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦' },
  { id: 'upload', label: 'Upload documents', icon: '⇧' },
  { id: 'review', label: 'Extraction review', icon: '▤' },
  { id: 'profile', label: 'Taxpayer profile', icon: '◎' },
  { id: 'reconcile', label: 'Reconciliation', icon: '⇄' },
  { id: 'compute', label: 'Tax computation', icon: '₹' },
  { id: 'itr', label: 'ITR generation', icon: '▣' },
]

export const initialDocuments = [
  { id: 'doc-1', name: 'Form16_FY25.pdf', type: 'Form 16', status: 'Processed' },
  { id: 'doc-2', name: 'Form26AS.pdf', type: 'Form 26AS', status: 'Processed' },
  { id: 'doc-3', name: 'Salary_Slips.pdf', type: 'Salary slips', status: 'Processed' },
  { id: 'doc-4', name: 'Bank_Statement.pdf', type: 'Bank statement', status: 'Review' },
  { id: 'doc-5', name: 'Investment_Proofs.pdf', type: 'Investment proofs', status: 'Processed' },
]

export const initialExtractedFields = [
  { id: 'name', label: 'Taxpayer name', value: 'Jay Darvekar', confidence: '99%', verified: true },
  { id: 'pan', label: 'PAN', value: 'ABCDE1234F', confidence: '98%', verified: true },
  { id: 'salary', label: 'Gross salary', value: '1250000', confidence: '96%', verified: true },
  { id: 'hra', label: 'HRA exemption', value: '120000', confidence: '78%', verified: false },
  { id: 'section80c', label: 'Section 80C', value: '100000', confidence: '83%', verified: false },
  { id: 'tds', label: 'TDS deducted', value: '85000', confidence: '97%', verified: true },
]

export const initialProfile = {
  fullName: 'Jay Darvekar',
  pan: 'ABCDE1234F',
  assessmentYear: '2025–26',
  residentialStatus: 'Resident',
  salary: '1250000',
  otherIncome: '12000',
  hra: '120000',
  section80c: '100000',
  section80d: '15000',
}

export function classifyDocument(filename) {
  const name = filename.toLowerCase()
  if (name.includes('26as')) return 'Form 26AS'
  if (name.includes('16')) return 'Form 16'
  if (name.includes('bank')) return 'Bank statement'
  if (name.includes('salary')) return 'Salary slips'
  if (name.includes('invest')) return 'Investment proofs'
  return 'Unclassified'
}

export function calculateSlabTax(income, slabs) {
  let tax = 0
  let previousLimit = 0

  for (const [limit, rate] of slabs) {
    tax += Math.max(0, Math.min(income, limit) - previousLimit) * rate
    previousLimit = limit
    if (income <= limit) break
  }

  return Math.max(0, tax) * 1.04
}

export function formatRupees(amount) {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}
