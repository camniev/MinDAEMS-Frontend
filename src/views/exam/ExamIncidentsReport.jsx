import React, { useCallback, useEffect, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import {
  CAlert,
  CAvatar,
  CBadge,
  CButton,
  CCard,
  CCollapse,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilCheckCircle,
  cilChevronBottom,
  cilChevronTop,
  cilFullscreenExit,
  cilReload,
  cilShieldAlt,
  cilWindowRestore,
} from '@coreui/icons'
import { API_BASE_URL, extractErrorMessage } from 'src/assets/api/Api'
import { useAuthedFetch } from 'src/context/useAuthedFetch'

// "Exam Incidents & Proctoring Report" for the Applicants screen: every time an applicant left full
// screen or the exam page lost focus during this exam. Under the roster:
//   <ExamIncidentsReport examId={selectedExam.id} live={selectedExam.status === 'Ongoing'} />
//
// Built from the events the exam page reports (EXAM_INCIDENTS): FullscreenExited / FullscreenRestored
// and FocusLost / FocusRestored. A "leave" event and the "return" that follows it are shown as ONE
// incident with its away duration. Left out because the data doesn't exist: risk levels, the
// question the applicant was on, and a "reviewed" flag.

const incidentsEndpoint = (examId) => `${API_BASE_URL}/Monitoring/Exams/${examId}/Incidents`

const POLL_MS = 30_000 // refresh interval while the exam is ongoing

const KINDS = {
  fullscreen: {
    label: 'Full Screen Exit',
    leave: 'FullscreenExited',
    back: 'FullscreenRestored',
    icon: cilFullscreenExit,
    iconClass: 'text-danger',
    description: 'Exited full-screen mode during the exam.',
  },
  focus: {
    label: 'Lost Focus',
    leave: 'FocusLost',
    back: 'FocusRestored',
    icon: cilWindowRestore,
    iconClass: 'text-warning',
    description:
      'The exam page lost focus: the applicant switched to another tab or window, or minimized the browser.',
  },
}

const FILTERS = [
  ['all', 'All Events'],
  ['fullscreen', 'Full Screen Exit'],
  ['focus', 'Lost Focus / Tab Switch'],
]

const kindOf = (type) => (type.startsWith('Fullscreen') ? 'fullscreen' : 'focus')

const formatAway = (s) => {
  if (s == null) return null
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return `${m}m ${s % 60}s`
}

const secondsBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000))

// Events (oldest first) -> incidents, newest first. For each applicant, a "leave" opens an incident and
// the next matching "return" closes it. A second "leave" without a return in between means the first
// one never came back on record (for example the page was closed). A "return" with nothing open
// (its "leave" report was lost) is ignored.
export const buildIncidents = (events) => {
  const open = new Map()
  const incidents = []

  for (const e of events) {
    const kind = kindOf(e.type)
    const key = `${e.examEnrollmentId}:${kind}`

    if (e.type === KINDS[kind].leave) {
      const incident = {
        id: e.incidentId,
        enrollmentId: e.examEnrollmentId,
        name: e.applicantName,
        code: e.applicantCode,
        kind,
        startedAt: e.occurredAt,
        returnedAt: null,
        awaySeconds: null,
      }
      open.set(key, incident)
      incidents.push(incident)
    } else if (open.has(key)) {
      const incident = open.get(key)
      incident.returnedAt = e.occurredAt
      incident.awaySeconds = e.awaySeconds ?? secondsBetween(incident.startedAt, e.occurredAt)
      open.delete(key)
    }
  }

  return incidents.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
}

const ExamIncidentsReport = ({ examId, live }) => {
  const { authedFetch } = useAuthedFetch()
  const [events, setEvents] = useState([])
  const [state, setState] = useState('loading') // loading | ready | error
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(true)
  const [filter, setFilter] = useState('all')

  const load = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setState('loading')
      try {
        const response = await authedFetch(incidentsEndpoint(examId))
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to load the incident report.'))
        }
        setEvents(await response.json())
        setError(null)
        setState('ready')
      } catch (err) {
        console.error('Failed to load exam incidents:', err)
        // a failed background refresh keeps showing the last good data
        if (!quiet) {
          setError(err.message)
          setState('error')
        }
      }
    },
    [authedFetch, examId],
  )

  useEffect(() => {
    setEvents([])
    load()
  }, [load])

  // While the exam is running, keep the report current.
  useEffect(() => {
    if (!live || !open) return undefined
    const timer = setInterval(() => load({ quiet: true }), POLL_MS)
    return () => clearInterval(timer)
  }, [live, open, load])

  const incidents = useMemo(() => buildIncidents(events), [events])
  const flaggedExaminees = useMemo(() => new Set(incidents.map((i) => i.enrollmentId)).size, [incidents])
  const visible = filter === 'all' ? incidents : incidents.filter((i) => i.kind === filter)

  return (
    <CCard className="mt-4 overflow-hidden">
      {/* Accordion header */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        className="d-flex align-items-center justify-content-between gap-3 px-4 py-3"
        style={{ cursor: 'pointer' }}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen((v) => !v))}
      >
        <div className="d-flex align-items-center gap-3">
          <div
            className="d-flex align-items-center justify-content-center rounded-3 bg-danger-subtle text-danger flex-shrink-0"
            style={{ width: 40, height: 40 }}
          >
            <CIcon icon={cilShieldAlt} size="lg" />
          </div>
          <div>
            <div className="d-flex align-items-center flex-wrap gap-2">
              <h6 className="fw-bold mb-0">Exam Incidents &amp; Proctoring Report</h6>
              <CBadge color="danger" shape="rounded-pill">
                {incidents.length} {incidents.length === 1 ? 'Incident' : 'Incidents'}
              </CBadge>
              <CBadge color="warning" shape="rounded-pill">
                {flaggedExaminees} Flagged {flaggedExaminees === 1 ? 'Applicant' : 'Applicants'}
              </CBadge>
            </div>
            <div className="small text-body-secondary mt-1">
              Logs of full-screen exits, minimized windows, tab or app switches, and browser focus loss
              during exam sessions.
            </div>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2 text-body-secondary flex-shrink-0">
          <span className="d-none d-sm-inline small fw-semibold">{open ? 'Collapse' : 'Expand'}</span>
          <span className="d-inline-flex align-items-center justify-content-center rounded-2 bg-body-tertiary" style={{ width: 32, height: 32 }}>
            <CIcon icon={open ? cilChevronTop : cilChevronBottom} size="sm" />
          </span>
        </div>
      </div>

      <CCollapse visible={open}>
        {/* Filter strip */}
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 px-4 py-3 bg-body-tertiary border-top border-bottom">
          <div className="d-flex align-items-center flex-wrap gap-2">
            <span className="small fw-semibold text-body-secondary">Filter Type:</span>
            {FILTERS.map(([key, label]) => (
              <CButton
                key={key}
                size="sm"
                color={filter === key ? 'danger' : 'secondary'}
                variant="outline"
                active={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </CButton>
            ))}
          </div>
          <div className="d-flex align-items-center gap-2">
            <span className="small text-body-secondary">
              {live ? 'Updates every 30 seconds while the exam is ongoing' : 'Monitored while applicants are on the exam page'}
            </span>
            <CButton size="sm" color="secondary" variant="ghost" title="Refresh" onClick={() => load()}>
              <CIcon icon={cilReload} size="sm" />
            </CButton>
          </div>
        </div>

        {state === 'loading' && (
          <div className="text-center text-body-secondary py-4">
            <CSpinner size="sm" className="me-2" />
            Loading incidents…
          </div>
        )}

        {state === 'error' && (
          <CAlert color="danger" className="m-3 d-flex justify-content-between align-items-center">
            <span>{error}</span>
            <CButton size="sm" color="danger" variant="outline" onClick={() => load()}>
              Retry
            </CButton>
          </CAlert>
        )}

        {state === 'ready' && (
          <CTable align="middle" hover responsive className="mb-0">
            <CTableHead color="light">
              <CTableRow>
                <CTableHeaderCell className="ps-4">Applicant</CTableHeaderCell>
                <CTableHeaderCell>Incident Type</CTableHeaderCell>
                <CTableHeaderCell>Activity Details</CTableHeaderCell>
                <CTableHeaderCell>Time</CTableHeaderCell>
                <CTableHeaderCell>Away Duration</CTableHeaderCell>
                <CTableHeaderCell className="text-end pe-4">Status</CTableHeaderCell>
              </CTableRow>
            </CTableHead>
            <CTableBody>
              {visible.length === 0 && (
                <CTableRow>
                  <CTableDataCell colSpan={6} className="text-center text-body-secondary py-5">
                    <CIcon icon={cilCheckCircle} size="3xl" className="text-success mb-2" />
                    <div className="fw-semibold">No exit or focus-loss incidents recorded for this filter.</div>
                    <div className="small">All applicants stayed on the exam page.</div>
                  </CTableDataCell>
                </CTableRow>
              )}
              {visible.map((i) => {
                const kind = KINDS[i.kind]
                const when = new Date(i.startedAt)
                return (
                  <CTableRow key={i.id}>
                    <CTableDataCell className="ps-4">
                      <div className="d-flex align-items-center gap-2">
                        <CAvatar color="danger" textColor="white" size="sm">
                          {i.name?.charAt(0) ?? '?'}
                        </CAvatar>
                        <div>
                          <div className="fw-bold">{i.name}</div>
                          <div className="small font-monospace text-body-secondary">{i.code}</div>
                        </div>
                      </div>
                    </CTableDataCell>
                    <CTableDataCell>
                      <div className="d-flex align-items-center gap-2 fw-bold">
                        <CIcon icon={kind.icon} className={kind.iconClass} />
                        {kind.label}
                      </div>
                    </CTableDataCell>
                    <CTableDataCell className="small text-body-secondary" style={{ maxWidth: 320 }}>
                      {kind.description}
                    </CTableDataCell>
                    <CTableDataCell>
                      <div className="font-monospace fw-semibold">
                        {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </div>
                      <div className="small text-body-secondary">
                        {when.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </div>
                    </CTableDataCell>
                    <CTableDataCell>
                      {i.awaySeconds != null ? (
                        <span className="font-monospace fw-bold text-danger bg-danger-subtle border border-danger-subtle rounded-2 px-2 py-1">
                          {formatAway(i.awaySeconds)}
                        </span>
                      ) : (
                        <span className="text-body-secondary">—</span>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="text-end pe-4">
                      {i.returnedAt ? (
                        <CBadge color="success" shape="rounded-pill">
                          Returned
                        </CBadge>
                      ) : (
                        <CBadge color="warning" shape="rounded-pill" title="No return was reported: the applicant may still have been away, or closed the page">
                          No return recorded
                        </CBadge>
                      )}
                    </CTableDataCell>
                  </CTableRow>
                )
              })}
            </CTableBody>
          </CTable>
        )}
      </CCollapse>
    </CCard>
  )
}

ExamIncidentsReport.propTypes = {
  examId: PropTypes.string.isRequired,
  live: PropTypes.bool,
}

export default ExamIncidentsReport
