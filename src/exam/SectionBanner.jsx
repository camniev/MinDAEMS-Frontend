import React from 'react'
import PropTypes from 'prop-types'
import { CCard, CCardBody } from '@coreui/react'

// The header shown above the first question of each part (applicant exam page, the applicant
// preview, and the checking screen). Save as src/exam/SectionBanner.jsx.
//   variant "exam"    – the larger dark card applicants see
//   variant "checker" – the compact bar on the checking screen
const SectionBanner = ({ section, variant = 'exam' }) => {
  if (variant === 'checker') {
    return (
      <div className="bg-dark text-white rounded-3 px-3 py-2 mb-3 d-flex align-items-center justify-content-between gap-3">
        <div>
          <div className="small fw-bold">{section.title}</div>
          {section.description && <div className="small text-white-50">{section.description}</div>}
        </div>
        <span className="text-uppercase fw-bold flex-shrink-0" style={{ fontSize: 10, letterSpacing: '.05em', color: 'rgba(var(--cui-primary-rgb), 1)' }}>
          Section
        </span>
      </div>
    )
  }

  return (
    <CCard className="bg-dark text-white border-0 border-start border-4 border-success mb-3">
      <CCardBody className="py-3">
        <div className="text-uppercase fw-bold text-white-50" style={{ fontSize: 10, letterSpacing: '.1em' }}>
          Section
        </div>
        <h5 className="fw-bolder mb-0 mt-1">{section.title}</h5>
        {section.description && <div className="small text-white-50 mt-1" style={{ whiteSpace: 'pre-wrap' }}>{section.description}</div>}
      </CCardBody>
    </CCard>
  )
}

SectionBanner.propTypes = {
  section: PropTypes.shape({ title: PropTypes.string, description: PropTypes.string }).isRequired,
  variant: PropTypes.oneOf(['exam', 'checker']),
}

export default SectionBanner
