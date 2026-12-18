import React, { useRef, useState } from 'react'
import {
  CAlert,
  CBadge,
  CButton,
  CCard,
  CCardBody,
  CFormCheck,
  CFormInput,
  CFormSelect,
  CFormTextarea,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilAlignLeft,
  cilArrowBottom,
  cilArrowTop,
  cilLayers,
  cilPencil,
  cilCloudUpload,
  cilCopy,
  cilDescription,
  cilExternalLink,
  cilSave,
  cilMediaPlay,
  cilPlus,
  cilTrash,
  cilX,
} from '@coreui/icons'
import { getAttachmentUrl, useExam } from 'src/exam/ExamContext'
import RichText, { hasText, toEditorHtml } from 'src/exam/RichText'
import EssayEditor from 'src/applicant/EssayEditor'
import { QUESTION_TYPES } from 'src/exam/data'

const formatSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round((bytes || 0) / 1024))} KB`

// Exam-level library of reference PDFs. Questions link to these below.
const AttachmentsCard = () => {
  const { selectedExam, uploadAttachment, deleteAttachment } = useExam()
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef(null)
  const attachments = selectedExam.attachments ?? []

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again later
    if (!file) return
    setUploading(true)
    try {
      await uploadAttachment(file)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (a) => {
    const used = selectedExam.questions.filter((q) => q.attachmentId === a.id).length
    const text = used
      ? `"${a.fileName}" is used by ${used} question${used === 1 ? '' : 's'}. Remove it anyway? Those questions will lose their reference.`
      : `Remove "${a.fileName}"?`
    if (window.confirm(text)) await deleteAttachment(a.id)
  }

  return (
    <CCard className="mb-3">
      <CCardBody>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
          <div>
            <div className="fw-semibold">
              <CIcon icon={cilDescription} className="me-2" />
              Reference PDFs
            </div>
            <div className="small text-body-secondary">
              Optional. Upload a PDF once, then link it to any question below. Applicants open it
              while answering.
            </div>
          </div>
          <div>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={handleFile}
            />
            <CButton
              color="primary"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <CSpinner size="sm" className="me-1" />
              ) : (
                <CIcon icon={cilCloudUpload} className="me-1" />
              )}
              Upload PDF
            </CButton>
          </div>
        </div>

        {attachments.length === 0 ? (
          <div className="small fst-italic text-body-secondary border border-dashed rounded p-3 bg-body-tertiary">
            No PDFs uploaded for this exam.
          </div>
        ) : (
          <div className="d-grid gap-2">
            {attachments.map((a) => {
              const used = selectedExam.questions.filter((q) => q.attachmentId === a.id).length
              return (
                <div
                  key={a.id}
                  className="d-flex align-items-center gap-2 border rounded p-2 bg-body-tertiary"
                >
                  <CIcon icon={cilDescription} className="text-danger" />
                  <div className="flex-grow-1 text-truncate">
                    <span className="fw-semibold">{a.fileName}</span>
                    <span className="small text-body-secondary ms-2">
                      {formatSize(a.sizeBytes)} · used by {used} question{used === 1 ? '' : 's'}
                    </span>
                  </div>
                  <a
                    className="btn btn-ghost-secondary btn-sm"
                    href={getAttachmentUrl(selectedExam.id, a.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <CIcon icon={cilExternalLink} className="me-1" /> View
                  </a>
                  <CButton
                    color="danger"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(a)}
                    aria-label={`Remove ${a.fileName}`}
                  >
                    <CIcon icon={cilTrash} />
                  </CButton>
                </div>
              )
            })}
          </div>
        )}
      </CCardBody>
    </CCard>
  )
}

const Options = ({ q }) => {
  const { setCorrect, updateOptionText, deleteOption, addOption } = useExam()
  if (q.type === 'essay') {
    return (
      <div className="border border-dashed rounded p-3 small fst-italic text-body-secondary bg-body-tertiary">
        <CIcon icon={cilAlignLeft} className="me-2" />
        Applicants will enter a written text answer in a multiline box.
      </div>
    )
  }
  const single = q.type !== 'checkbox'
  return (
    <div className="d-grid gap-2">
      {q.options.map((o, i) => (
        <div
          key={i}
          className="d-flex align-items-center gap-2 border rounded p-2 bg-body-tertiary"
        >
          <CFormCheck
            type={single ? 'radio' : 'checkbox'}
            name={`correct-${q.id}`}
            checked={o.isCorrect}
            onChange={() => setCorrect(q.id, i)}
            title="Mark as correct answer"
          />
          <CFormInput
            size="sm"
            value={o.text}
            readOnly={q.type === 'truefalse'}
            onChange={(e) => updateOptionText(q.id, i, e.target.value)}
          />
          {o.isCorrect && (
            <CBadge color="success" className="text-nowrap">
              Correct Answer
            </CBadge>
          )}
          {q.type !== 'truefalse' && (
            <CButton
              color="link"
              size="sm"
              className="text-danger p-1"
              onClick={() => deleteOption(q.id, i)}
              aria-label="Delete option"
            >
              <CIcon icon={cilX} />
            </CButton>
          )}
        </div>
      ))}
      {q.type !== 'truefalse' && (
        <div>
          <CButton color="primary" variant="ghost" size="sm" onClick={() => addOption(q.id)}>
            <CIcon icon={cilPlus} size="sm" className="me-1" /> Add Option
          </CButton>
        </div>
      )}
    </div>
  )
}

// The header of one part: its title and directions, how many questions and points it holds, and the
// buttons to add a question to it, move it, or delete it (its questions move to the neighbouring part).
const SectionCard = ({ section, index, count, items, points }) => {
  const { updateSection, moveSection, deleteSection, addQuestion } = useExam()
  return (
    <CCard className="bg-dark text-white border-0 border-start border-4 border-primary mb-3">
      <CCardBody>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <CBadge color="primary">
              <CIcon icon={cilLayers} size="sm" className="me-1" />
              Section {index + 1} of {count}
            </CBadge>
            <span className="small text-white-50">
              {items} {items === 1 ? 'Item' : 'Items'} • {points} Pts
            </span>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-1">
            <CButton size="sm" color="light" variant="outline" onClick={() => addQuestion('mcq', section.id)}>
              <CIcon icon={cilPlus} size="sm" className="me-1" /> MCQ
            </CButton>
            <CButton size="sm" color="light" variant="outline" onClick={() => addQuestion('essay', section.id)}>
              <CIcon icon={cilPlus} size="sm" className="me-1" /> Essay
            </CButton>
            <CButton
              size="sm"
              color="light"
              variant="ghost"
              disabled={index === 0}
              title="Move part up"
              aria-label="Move part up"
              onClick={() => moveSection(section.id, -1)}
            >
              <CIcon icon={cilArrowTop} />
            </CButton>
            <CButton
              size="sm"
              color="light"
              variant="ghost"
              disabled={index === count - 1}
              title="Move part down"
              aria-label="Move part down"
              onClick={() => moveSection(section.id, 1)}
            >
              <CIcon icon={cilArrowBottom} />
            </CButton>
            <CButton
              size="sm"
              color="danger"
              variant="ghost"
              disabled={count <= 1}
              title={count <= 1 ? 'At least one part is required' : 'Delete part'}
              aria-label="Delete part"
              onClick={() => deleteSection(section.id)}
            >
              <CIcon icon={cilTrash} />
            </CButton>
          </div>
        </div>
        <CFormInput
          className="bg-dark text-white border-secondary fw-bold mb-2"
          placeholder="Part title (e.g. Part II: Essay)"
          aria-label="Part title"
          value={section.title}
          onChange={(e) => updateSection(section.id, { title: e.target.value })}
        />
        <CFormInput
          size="sm"
          className="bg-dark text-white border-secondary"
          placeholder="Directions for this part (optional)…"
          aria-label="Part directions"
          value={section.description ?? ''}
          onChange={(e) => updateSection(section.id, { description: e.target.value })}
        />
      </CCardBody>
    </CCard>
  )
}

// isFirst / isLast: whether this is the first or last question of its part (the move buttons stop there).
// The question statement. It is shown as it will look to applicants (formatted), and a click opens the
// rich-text editor in its place. Only the question being edited loads an editor: a questionnaire has many
// questions and an editor per question would make the page heavy.
const QuestionTextField = ({ q, locked }) => {
  const { updateQuestion } = useExam()
  const [editing, setEditing] = useState(false)

  if (editing && !locked) {
    return (
      <div className="mb-3">
        <EssayEditor
          value={toEditorHtml(q.text)}
          ariaLabel="Question text"
          height={200}
          autoFocus
          onChange={(html) => updateQuestion(q.id, { text: html })}
        />
        <div className="d-flex justify-content-between align-items-center mt-2">
          <span className="small text-body-secondary">
            Paragraphs, bold, lists and tables are kept. Longer scenario-style questions are fine.
          </span>
          <CButton size="sm" color="primary" onClick={() => setEditing(false)}>
            Done
          </CButton>
        </div>
      </div>
    )
  }

  const open = () => !locked && setEditing(true)
  return (
    <div
      role="button"
      tabIndex={locked ? -1 : 0}
      aria-label="Edit question text"
      className={`border rounded p-3 mb-3 bg-body-tertiary ${locked ? '' : 'position-relative'}`}
      style={{ cursor: locked ? 'default' : 'text' }}
      onClick={open}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open())}
    >
      {hasText(q.text) ? (
        <RichText text={q.text} plainClassName="fw-semibold" />
      ) : (
        <span className="fst-italic text-body-secondary">Click to enter the question…</span>
      )}
      {!locked && (
        <div className="small text-primary mt-2">
          <CIcon icon={cilPencil} size="sm" className="me-1" />
          Edit text
        </div>
      )}
    </div>
  )
}

const QuestionCard = ({ q, index, isFirst, isLast }) => {
  const {
    selectedExam,
    updateQuestion,
    duplicateQuestion,
    deleteQuestion,
    moveQuestionToSection,
    moveQuestionOrder,
  } = useExam()

  // The card jumps to its new place; put the keyboard focus back on the button that was used (or on
  // the other one if this one has just become disabled) and keep the card in view.
  const move = (direction) => {
    moveQuestionOrder(q.id, direction)
    requestAnimationFrame(() => {
      const preferred = document.getElementById(`${direction < 0 ? 'up' : 'down'}-${q.id}`)
      const other = document.getElementById(`${direction < 0 ? 'down' : 'up'}-${q.id}`)
      const target = preferred && !preferred.disabled ? preferred : other
      target?.focus()
      target?.scrollIntoView({ block: 'nearest' })
    })
  }
  const attachments = selectedExam.attachments ?? []
  const linkMissing = q.attachmentId && !attachments.some((a) => a.id === q.attachmentId)
  return (
    <CCard className="mb-3">
      <CCardBody>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-bottom pb-3 mb-3">
          <div className="d-flex align-items-center gap-2">
            <CBadge color="primary" shape="rounded-circle" className="px-2">
              {index + 1}
            </CBadge>
            <span className="small fw-semibold text-body-secondary text-uppercase">
              {QUESTION_TYPES[q.type]}
            </span>
            <span className="d-inline-flex">
              <CButton
                id={`up-${q.id}`}
                color="secondary"
                variant="ghost"
                size="sm"
                className="px-1"
                disabled={isFirst}
                title="Move question up"
                aria-label="Move question up"
                onClick={() => move(-1)}
              >
                <CIcon icon={cilArrowTop} size="sm" />
              </CButton>
              <CButton
                id={`down-${q.id}`}
                color="secondary"
                variant="ghost"
                size="sm"
                className="px-1"
                disabled={isLast}
                title="Move question down"
                aria-label="Move question down"
                onClick={() => move(1)}
              >
                <CIcon icon={cilArrowBottom} size="sm" />
              </CButton>
            </span>
          </div>
          <div className="d-flex align-items-center gap-3">
            <div className="d-flex align-items-center gap-2">
              <label className="small fw-semibold" htmlFor={`pts-${q.id}`}>
                Points:
              </label>
              <CFormInput
                id={`pts-${q.id}`}
                type="number"
                min={1}
                size="sm"
                style={{ width: 80 }}
                value={q.points}
                onChange={(e) => updateQuestion(q.id, { points: parseInt(e.target.value) || 0 })}
              />
            </div>
            <CFormCheck
              label="Required"
              checked={q.required}
              onChange={(e) => updateQuestion(q.id, { required: e.target.checked })}
            />
          </div>
        </div>
        <QuestionTextField q={q} locked={selectedExam.status !== 'Upcoming'} />
        {selectedExam.sections.length > 1 && (
          <div className="d-flex align-items-center gap-2 mb-3">
            <label className="small fw-semibold text-nowrap" htmlFor={`part-${q.id}`}>
              <CIcon icon={cilLayers} className="me-1" />
              Assign to Part:
            </label>
            <CFormSelect
              id={`part-${q.id}`}
              size="sm"
              value={q.sectionId}
              onChange={(e) => moveQuestionToSection(q.id, e.target.value)}
            >
              {selectedExam.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </CFormSelect>
          </div>
        )}
        <div className="d-flex align-items-center gap-2 mb-3">
          <label className="small fw-semibold text-nowrap" htmlFor={`ref-${q.id}`}>
            <CIcon icon={cilDescription} className="me-1" />
            Reference PDF:
          </label>
          <CFormSelect
            id={`ref-${q.id}`}
            size="sm"
            value={q.attachmentId ?? ''}
            disabled={attachments.length === 0 && !linkMissing}
            onChange={(e) => updateQuestion(q.id, { attachmentId: e.target.value || null })}
          >
            <option value="">
              {attachments.length === 0 ? 'No PDFs uploaded for this exam' : 'None'}
            </option>
            {attachments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.fileName}
              </option>
            ))}
            {linkMissing && <option value={q.attachmentId}>(file no longer available)</option>}
          </CFormSelect>
        </div>
        <Options q={q} />
        <div className="d-flex justify-content-end gap-2 border-top pt-3 mt-3">
          <CButton
            color="secondary"
            variant="ghost"
            size="sm"
            onClick={() => duplicateQuestion(q.id)}
          >
            <CIcon icon={cilCopy} className="me-1" /> Duplicate
          </CButton>
          <CButton color="danger" variant="ghost" size="sm" onClick={() => deleteQuestion(q.id)}>
            <CIcon icon={cilTrash} className="me-1" /> Delete
          </CButton>
        </div>
      </CCardBody>
    </CCard>
  )
}

const BuilderBody = () => {
  const {
    exams,
    selectedExam,
    setSelectedId,
    saveQuestionnaire,
    saveQuestions,
    addQuestion,
    addSection,
    openPreview,
  } = useExam()
  const [title, setTitle] = useState(selectedExam.examTitle)
  const [instructions, setInstructions] = useState(selectedExam.instructions || '')
  const [isSaving, setIsSaving] = useState(false)

  // Once an exam has been opened (Ongoing) or finished (Closed / Archived) its questionnaire is
  // read-only: applicants' answers are tied to the questions, and saving replaces every question.
  // The server refuses the save as well (QuestionController); this just stops it being attempted.
  const locked = selectedExam.status !== 'Upcoming'

  const total = selectedExam.questions.reduce((n, q) => n + (q.points || 0), 0)

  const handleSave = async () => {
    if (locked) return
    setIsSaving(true)
    try {
      // saveQuestions() ends with a refetch from the server so the question
      // list picks up real database ids — but title/instructions have no
      // backing endpoint yet, so that refetch brings back the *old*
      // title/instructions from the database. Re-applying saveQuestionnaire
      // after the refetch keeps the locally-edited title/instructions
      // visible instead of having them flash back to the stale value.
      // Remove this ordering once an exam-details endpoint exists.
      await saveQuestions()
      saveQuestionnaire(title.trim(), instructions.trim())
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <CCard className="mb-4">
        <CCardBody className="d-flex flex-column flex-md-row justify-content-between align-items-md-end gap-3">
          <div className="flex-grow-1" style={{ maxWidth: 520 }}>
            <label
              className="small fw-semibold text-body-secondary text-uppercase mb-1"
              htmlFor="builder-exam"
            >
              Target Exam Schedule
            </label>
            <CFormSelect
              id="builder-exam"
              value={selectedExam.id}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.examTitle}
                </option>
              ))}
            </CFormSelect>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-3">
            <div className="text-center border rounded px-3 py-1 bg-body-tertiary">
              <div className="small text-body-secondary text-uppercase">Total Score</div>
              <div className="fw-bold text-primary">{total} Points</div>
            </div>
            <div className="text-center border rounded px-3 py-1 bg-body-tertiary">
              <div className="small text-body-secondary text-uppercase">Question Count</div>
              <div className="fw-bold">{selectedExam.questions.length}</div>
            </div>
            <div className="btn-group-new">
              <CButton className="btn btn-approve-new me-1" onClick={() => openPreview(selectedExam.id)}>
                <CIcon icon={cilMediaPlay} className="me-1" /> Applicant Preview
              </CButton>
              <CButton
                className="btn btn-info-new"
                onClick={handleSave}
                disabled={isSaving || locked}
                title={locked ? 'The questionnaire is locked once the exam has been opened' : undefined}
              >
                {isSaving ? (
                  <CSpinner size="sm" className="me-1" />
                ) : (
                  <CIcon icon={cilSave} className="me-1" />
                )}
                Save Questionnaire
              </CButton>
            </div>
          </div>
        </CCardBody>
      </CCard>

      <div className="mx-auto" style={{ maxWidth: 900 }}>
        {locked && (
          <CAlert color="warning">
            This exam is <strong>{selectedExam.status.toLowerCase()}</strong>, so its questionnaire is
            read-only. Questions can&apos;t be changed once an exam has been opened, because
            applicants&apos; answers are tied to them. You can still use Applicant Preview.
          </CAlert>
        )}

        {/* A disabled fieldset disables every input, select, checkbox and button inside it, so the
            whole editor (including Add Question, the PDF upload and Delete / Duplicate) locks at once. */}
        <fieldset disabled={locked} className="border-0 p-0 m-0">
        <CCard className="mb-3 border-top-primary border-top-3">
          <CCardBody>
            <CFormInput
              className="fs-4 fw-bold mb-2"
              placeholder="Exam Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <CFormTextarea
              rows={2}
              placeholder="Instructions for applicants (e.g., Duration, guidelines, rules)..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </CCardBody>
        </CCard>

        <AttachmentsCard />

        {/* Parts, each with its questions. Question numbers run on across parts. */}
        {selectedExam.sections.map((section, si) => {
          const items = selectedExam.questions.filter((q) => q.sectionId === section.id)
          const before = selectedExam.sections
            .slice(0, si)
            .reduce((n, s) => n + selectedExam.questions.filter((q) => q.sectionId === s.id).length, 0)
          return (
            <div key={section.id}>
              <SectionCard
                section={section}
                index={si}
                count={selectedExam.sections.length}
                items={items.length}
                points={items.reduce((n, q) => n + (q.points || 0), 0)}
              />
              <div className="ms-md-4 ps-md-3 border-start border-2">
                {items.length === 0 && (
                  <div className="text-center small fst-italic text-body-secondary border border-dashed rounded p-4 mb-3 bg-body-tertiary">
                    This part has no questions yet. Use the buttons in its header, or assign a question
                    to it.
                  </div>
                )}
                {items.map((q, k) => (
                  <QuestionCard
                    key={q.id}
                    q={q}
                    index={before + k}
                    isFirst={k === 0}
                    isLast={k === items.length - 1}
                  />
                ))}
              </div>
            </div>
          )
        })}

        <CCard className="position-sticky shadow" style={{ bottom: '1rem', zIndex: 5 }}>
          <CCardBody className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
            <span className="small fw-semibold">
              <CIcon icon={cilPlus} className="text-primary me-1" /> Add Question Type:
            </span>
            <div className="d-flex flex-wrap gap-2">
              {Object.entries(QUESTION_TYPES).map(([type, label]) => (
                <CButton
                  key={type}
                  color="secondary"
                  variant="outline"
                  size="sm"
                  onClick={() => addQuestion(type)}
                  title="Adds the question to the last part"
                >
                  {label}
                </CButton>
              ))}
              <CButton color="primary" size="sm" onClick={addSection}>
                <CIcon icon={cilLayers} size="sm" className="me-1" /> Add Part / Section
              </CButton>
            </div>
          </CCardBody>
        </CCard>
        </fieldset>
      </div>
    </>
  )
}

const Builder = () => {
  const { selectedExam, examsLoading } = useExam()
  // exams now loads asynchronously from the API, so selectedExam is null
  // until the first fetch resolves (or if it fails, or the list is empty) —
  // guard before reaching for selectedExam.id below.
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
            'No exam schedules available yet. Create one to start building a questionnaire.'
          )}
        </CCardBody>
      </CCard>
    )
  }
  // key resets the title/instructions drafts whenever another exam is selected
  return <BuilderBody key={selectedExam.id} />
}

export default Builder
