import React, { useState } from 'react'
import {
  CAlert,
  CAvatar,
  CBadge,
  CButton,
  CButtonGroup,
  CCard,
  CCardBody,
  CCardFooter,
  CFormInput,
  CFormSelect,
  CInputGroup,
  CInputGroupText,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilMagnifyingGlass,
  cilPaperPlane,
  cilPeople,
  cilPrint,
  cilTrash,
  cilUserPlus,
} from '@coreui/icons'
import { useExam } from 'src/exam/ExamContext'
import { APPLICANT_COLOR } from 'src/exam/data'
import { usePrintSubmissions } from 'src/print/PrintSubmissions'
import ExamIncidentsReport from './ExamIncidentsReport' // keep this file next to Applicants.jsx
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUserPlus, faPrint } from '@fortawesome/free-solid-svg-icons'

const STATUSES = ['all', 'Invited', 'Registered', 'Completed']

const Applicants = () => {
  const {
    exams,
    examsLoading,
    selectedExam,
    setSelectedId,
    openAddApplicant,
    removeApplicant,
    resendInvite,
  } = useExam()
  const [status, setStatus] = useState('all')
  const [query, setQuery] = useState('')
  const [sendingId, setSendingId] = useState(null) // enrollment whose email is being sent
  const { print, printing, notice, clearNotice, printHost } = usePrintSubmissions()

  // exams now loads asynchronously from the API, so selectedExam is null
  // until the first fetch resolves (or if it fails, or the list is empty).
  // All hooks above this point run unconditionally on every render, so an
  // early return here is safe — nothing below needs another hook call.
  if (!selectedExam) {
    return (
      <CCard>
        <CCardBody className="text-center text-body-secondary py-5">
          {examsLoading ? (
            <>
              <CSpinner size="sm" className="me-2" />
              Loading exam schedules…
            </>
          ) : (
            'No exam schedules available yet.'
          )}
        </CCardBody>
      </CCard>
    )
  }

  const q = query.trim().toLowerCase()
  const rows = selectedExam.applicants
    .filter((e) => status === 'all' || e.status === status)
    .filter(
      (e) =>
        !q ||
        [e.name, e.email, e.applicantCode].some((v) =>
          (v || '').toLowerCase().includes(q),
        ),
    )

  return (
    <>
      <CCard className="mb-4">
        <CCardBody>
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-3 mb-3">
            <div className="flex-grow-1" style={{ maxWidth: 480 }}>
              <label
                className="small fw-semibold text-body-secondary text-uppercase mb-1"
                htmlFor="ex-schedule"
              >
                Select Exam Schedule Roster
              </label>
              <CFormSelect
                id="ex-schedule"
                value={selectedExam.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {exams.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.examTitle} ({e.applicants.length} Applicants)
                  </option>
                ))}
              </CFormSelect>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <CButton
                className="btn btn-info-rev-new"
                size="sm"
                disabled={printing || rows.length === 0}
                title="Print the questionnaire with each listed applicant's answers (one applicant per page)"
                onClick={() => print(selectedExam.id, rows.map((r) => r.examEnrollmentId))}
              >
                {printing ? <CSpinner size="sm" className="me-1" /> : <FontAwesomeIcon icon={faPrint}className="me-1" />}
                Print Answers ({rows.length})
              </CButton>
              <CButton className="btn btn-info-new" onClick={openAddApplicant}>
                <FontAwesomeIcon icon={faUserPlus} className="me-1" /> Add Applicants
              </CButton>
            </div>
          </div>
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 border-top pt-3">
            <CInputGroup size="sm" style={{ maxWidth: 320 }}>
              <CInputGroupText>
                <CIcon icon={cilMagnifyingGlass} size="sm" />
              </CInputGroupText>
              <CFormInput
                placeholder="Search applicant by name, email, ID..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </CInputGroup>
            <div className="d-flex align-items-center gap-2">
              <span className="small text-body-secondary">Status:</span>
              <CButtonGroup size="sm">
                {STATUSES.map((s) => (
                  <CButton
                    key={s}
                    color="primary"
                    variant={status === s ? undefined : 'outline'}
                    onClick={() => setStatus(s)}
                  >
                    {s === 'all' ? 'All' : s}
                  </CButton>
                ))}
              </CButtonGroup>
            </div>
          </div>
        </CCardBody>
      </CCard>

      {notice && (
        <CAlert color={notice.color} dismissible onClose={clearNotice}>
          {notice.text}
        </CAlert>
      )}

      <CCard>
        <CTable align="middle" hover responsive className="mb-0">
          <CTableHead color="light">
            <CTableRow>
              <CTableHeaderCell className="ps-4">Applicant Details</CTableHeaderCell>
              <CTableHeaderCell> Applicant Code</CTableHeaderCell>
              <CTableHeaderCell>Exam Status</CTableHeaderCell>
              <CTableHeaderCell>Score</CTableHeaderCell>
              <CTableHeaderCell className="text-end pe-4">Actions</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody>
            {rows.length === 0 && (
              <CTableRow>
                <CTableDataCell colSpan={6} className="text-center text-body-secondary py-5">
                  <CIcon icon={cilPeople} size="3xl" className="mb-2" />
                  <div>
                    No applicants{' '}
                    {selectedExam.applicants.length
                      ? 'match these filters'
                      : 'registered for this schedule yet'}
                    .
                  </div>
                </CTableDataCell>
              </CTableRow>
            )}
            {rows.map((e) => (
              <CTableRow key={e.id}>
                <CTableDataCell className="ps-4">
                  <div className="d-flex align-items-center gap-3">
                    <CAvatar color="secondary" size="md">
                      {e.name?.charAt(0) ?? '?'}
                    </CAvatar>
                    <div>
                      <div className="fw-bold">{e.name}</div>
                      <div className="small text-body-secondary">{e.email}</div>
                    </div>
                  </div>
                </CTableDataCell>
                <CTableDataCell className="font-monospace">
                  {e.applicantCode ?? '—'}
                </CTableDataCell>
                <CTableDataCell>
                  <CBadge color={APPLICANT_COLOR[e.status] || 'secondary'} shape="rounded-pill">
                    {e.status}
                  </CBadge>
                </CTableDataCell>
                <CTableDataCell className="fw-bold">
                  {e.score !== null ? (
                    <span
                      className={
                        e.score >= selectedExam.passingScore ? 'text-success' : 'text-danger'
                      }
                    >
                      {e.score}%
                    </span>
                  ) : (
                    <span className="text-body-secondary fw-normal">—</span>
                  )}
                </CTableDataCell>
                <CTableDataCell className="text-end pe-4">
                  <CButton
                    color="secondary"
                    variant="ghost"
                    size="sm"
                    title="Email login details (applicant code)"
                    disabled={sendingId === e.examEnrollmentId}
                    onClick={async () => {
                      setSendingId(e.examEnrollmentId)
                      try {
                        await resendInvite(e.examEnrollmentId, e.email)
                      } finally {
                        setSendingId(null)
                      }
                    }}
                  >
                    {sendingId === e.examEnrollmentId ? (
                      <CSpinner size="sm" />
                    ) : (
                      <CIcon icon={cilPaperPlane} />
                    )}
                  </CButton>
                  <CButton
                    color="secondary"
                    variant="ghost"
                    size="sm"
                    title="Print questionnaire with answers"
                    disabled={printing}
                    onClick={() => print(selectedExam.id, [e.examEnrollmentId])}
                  >
                    <CIcon icon={cilPrint} />
                  </CButton>
                  <CButton
                    color="danger"
                    variant="ghost"
                    size="sm"
                    title="Remove applicant"
                    onClick={() => removeApplicant(e.examEnrollmentId)}
                  >
                    <CIcon icon={cilTrash} />
                  </CButton>
                </CTableDataCell>
              </CTableRow>
            ))}
          </CTableBody>
        </CTable>
        <CCardFooter className="d-flex justify-content-between small text-body-secondary">
          <span>
            Showing <strong className="text-body">{rows.length}</strong> applicants assigned to this
            schedule
          </span>
          <span>Auto-saves changes</span>
        </CCardFooter>
      </CCard>

      {/* Full-screen exits and focus losses during this exam, per applicant. */}
      <ExamIncidentsReport examId={selectedExam.id} live={selectedExam.status === 'Ongoing'} />

      {printHost}
    </>
  )
}

export default Applicants
