import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useToast } from 'src/context/ToastContext'
import { AuthContext } from 'src/context/AuthContext'
import { ROLES } from 'src/constants/roles'
import { moveQuestion, orderedQuestions, shiftQuestion, toRoman, withDefaultSection } from './sections'

const ExamContext = createContext(null)
export const useExam = () => useContext(ExamContext)

const uid = (p) => `${p}-${Date.now()}${Math.random().toString(36).slice(2, 5)}`

// Same base-URL convention as ExamModals.jsx — set VITE_API_BASE_URL in .env;
// this fallback just matches the endpoint you've been testing against.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5026/api'
const GET_EXAM_SCHEDULES_ENDPOINT = `${API_BASE_URL}/Exam/GetExamSchedules`
const updateExamEndpoint = (examId) => `${API_BASE_URL}/Exam/${examId}`
const saveExamQuestionsEndpoint = (examId) => `${API_BASE_URL}/Question/${examId}/SaveQuestions`
const enrollApplicantsEndpoint = (examId) => `${API_BASE_URL}/Applicant/${examId}/EnrollApplicants`
// Emails (and, if needed, creates/updates the login for) one enrollment's applicant.
const resendInviteEndpoint = (examEnrollmentId) =>
  `${API_BASE_URL}/Auth/ResendApplicantInvite/${examEnrollmentId}`
const removeEnrollmentEndpoint = (examId, examEnrollmentId) =>
  `${API_BASE_URL}/Applicant/${examId}/Enrollments/${examEnrollmentId}`
const archiveExamEndpoint = (examId) => `${API_BASE_URL}/Exam/${examId}/Archive`
const restoreExamEndpoint = (examId) => `${API_BASE_URL}/Exam/${examId}/Restore`
const openExamEndpoint = (examId) => `${API_BASE_URL}/Exam/${examId}/Open`
const closeExamEndpoint = (examId) => `${API_BASE_URL}/Exam/${examId}/Close`
// Reference PDFs belong to the exam (one upload can be linked from several questions).
const attachmentsEndpoint = (examId) => `${API_BASE_URL}/Exam/${examId}/Attachments`
const attachmentEndpoint = (examId, attachmentId) =>
  `${API_BASE_URL}/Exam/${examId}/Attachments/${attachmentId}`
// Used by the Builder for its "View" link.
export const getAttachmentUrl = attachmentEndpoint
const MAX_ATTACHMENT_MB = 10 // keep in step with the server limit

// Canonical status strings, matching what GetExamSchedules now computes.
// Upcoming/Ongoing/Closed are derived server-side from date/time; Archived
// is a manual, persisted override. Kept here so other files (data.js's
// STATUS_COLOR, any status filter UI) have one place to import from instead
// of re-typing these strings.
export const EXAM_STATUSES = ['Upcoming', 'Ongoing', 'Closed', 'Completed', 'Archived']

// Duplicated from ExamModals.jsx rather than imported — there's no shared
// api-utils module yet. Worth extracting once a third place needs it.
const extractErrorMessage = async (response, fallback) => {
  try {
    const data = await response.json()
    if (typeof data === 'string' && data.trim()) return data
    const firstFieldError = Object.values(data?.errors ?? {})[0]
    if (Array.isArray(firstFieldError) && firstFieldError.length) return firstFieldError[0]
    return data?.title || data?.message || fallback
  } catch {
    return fallback
  }
}

// The API returns the exam's key as `examId`, but the rest of this app
// (selectedId, question/applicant lookups, route state, etc.) was written
// against a plain `id` field. Rather than rename `id` -> `examId` across
// every view, alias it once here so the rest of the app doesn't need to
// change. `questions` and `applicants` are passed through exactly as the
// API returns them — I haven't seen their real field names beyond what you
// pasted (both arrays were empty in your sample), so if Examinees.jsx /
// Builder.jsx expect something other than what the API actually sends
// (e.g. an `applicantId` vs `applicantCode` mismatch), that'll need a matching
// fix once there's a non-empty response to check against.
// Every exam gets at least one part (see sections.js), so the Builder always has somewhere to put a
// question; exams saved before parts existed get a default one locally.
const normalizeExam = (apiExam) => withDefaultSection({
  ...apiExam,
  id: apiExam.examId,
})

export const ExamProvider = ({ children }) => {
  const { user, getAccessToken } = useContext(AuthContext)
  const [exams, setExams] = useState([])
  const [examsLoading, setExamsLoading] = useState(true)
  const [examsError, setExamsError] = useState(null)
  const [includeArchived, setIncludeArchived] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editingId, setEditingId] = useState(null) // the exam schedule being edited in the schedule modal
  const [addApplicantOpen, setAddApplicantOpen] = useState(false)
  const [previewId, setPreviewId] = useState(null)
  const isMounted = useRef(true)
  const notify = useToast() ?? (() => {})
  useEffect(() => () => { isMounted.current = false }, [])

  // Keep `toast` the same function forever. If its identity changed whenever the toast
  // provider re-rendered (which happens every time a toast is shown), fetchExams below
  // would change too and its effect would refetch the whole exam list — wiping any local
  // changes (an attachment just uploaded, unsaved question edits) right after the toast.
  const notifyRef = useRef(notify)
  useEffect(() => {
    notifyRef.current = notify
  })
  const toast = useCallback((message, type = 'info') => {
    notifyRef.current(message, type)
  }, [])

  const fetchExams = useCallback(async () => {
    setExamsLoading(true)
    setExamsError(null)
    try {
      const url = includeArchived
        ? `${GET_EXAM_SCHEDULES_ENDPOINT}?includeArchived=true`
        : GET_EXAM_SCHEDULES_ENDPOINT
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Failed to load exam schedules (status ${response.status}).`)
      const payload = await response.json()
      if (!isMounted.current) return
      setExams(payload.map(normalizeExam))
    } catch (error) {
      console.error('Failed to fetch exam schedules:', error)
      if (!isMounted.current) return
      setExamsError(error.message || 'Failed to load exam schedules.')
      toast(error.message || 'Failed to load exam schedules.', 'error')
    } finally {
      if (isMounted.current) setExamsLoading(false)
    }
  }, [includeArchived, toast])

  useEffect(() => {
    if (user?.role === ROLES.APPLICANT) {
      setExamsLoading(false)
      return
    }

    fetchExams()
  }, [fetchExams, user?.role])

  // Default to the first loaded exam once data arrives; stays put afterwards
  // so switching exams elsewhere in the app doesn't get reset by a refetch.
  useEffect(() => {
    if (!selectedId && exams.length) setSelectedId(exams[0].id)
  }, [exams, selectedId])

  const selectedExam = exams.find((e) => e.id === selectedId) || exams[0] || null

  const patchExam = (id, fn) => setExams((xs) => xs.map((e) => (e.id === id ? fn(e) : e)))
  const patchSelected = (fn) => {
    if (!selectedExam) return
    patchExam(selectedExam.id, fn)
  }
  const patchQuestion = (qid, fn) =>
    patchSelected((e) => ({ ...e, questions: e.questions.map((q) => (q.id === qid ? fn(q) : q)) }))

  const actions = {
    // Schedules
    // ExamModals already POSTs the new exam to the real API before calling
    // this — GetExamSchedules is now the source of truth, so instead of
    // fabricating a local record with a client-side id (which would never
    // match the database's real examId), just refetch the authoritative
    // list. `data` is accepted but unused, kept so existing callers don't
    // need to change.
    addExam: async (_data) => {
      await fetchExams()
      toast('Exam Schedule successfully created!', 'success')
    },
    refetchExams: fetchExams,
    // Edit an existing schedule. `data` is the same shape the schedule modal sends when creating:
    // { examTitle, examCode, examDate, startTime, durationMinutes, passingScore, instructions,
    //   accessType }. The server decides what can still change for the exam's status.
    // Resolves true on success so the modal knows it can close.
    updateExam: async (examId, data) => {
      try {
        const token = await getAccessToken()
        const response = await fetch(updateExamEndpoint(examId), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(data),
        })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to update the exam schedule.'))
        }
        await fetchExams()
        toast('Exam schedule updated.', 'success')
        return true
      } catch (error) {
        console.error('Failed to update exam schedule:', error)
        toast(error.message || 'Failed to update the exam schedule.', 'error')
        return false
      }
    },
    // "Delete" is soft — this is the Archived status, not a hard DELETE.
    // Archived exams drop out of the default fetch (includeArchived above),
    // so this is also what makes an exam disappear from the main schedules
    // list; restoreExam brings it back.
    archiveExam: async (id, userId) => {
      try {
        const response = await fetch(archiveExamEndpoint(id), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: userId ?? null }),
        })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to archive exam schedule.'))
        }
        await fetchExams()
        toast('Exam schedule archived.', 'success')
      } catch (error) {
        console.error('Failed to archive exam schedule:', error)
        toast(error.message || 'Failed to archive exam schedule.', 'error')
      }
    },
    restoreExam: async (id) => {
      try {
        const response = await fetch(restoreExamEndpoint(id), { method: 'PATCH' })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to restore exam schedule.'))
        }
        await fetchExams()
        toast('Exam schedule restored.', 'success')
      } catch (error) {
        console.error('Failed to restore exam schedule:', error)
        toast(error.message || 'Failed to restore exam schedule.', 'error')
      }
    },
    // Upcoming -> Ongoing is now a deliberate action, not something that
    // happens on its own when the clock reaches the scheduled start time.
    openExam: async (id) => {
      try {
        const response = await fetch(openExamEndpoint(id), { method: 'PATCH' })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to open exam schedule.'))
        }
        await fetchExams()
        toast('Exam schedule opened.', 'success')
      } catch (error) {
        console.error('Failed to open exam schedule:', error)
        toast(error.message || 'Failed to open exam schedule.', 'error')
      }
    },
    // Ending an exam early. Note this is NOT the only way an exam reaches
    // Closed — the server also auto-closes an Ongoing exam once its
    // scheduled window has passed, with no action needed here for that case.
    closeExam: async (id) => {
      try {
        const response = await fetch(closeExamEndpoint(id), { method: 'PATCH' })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to close exam schedule.'))
        }
        await fetchExams()
        toast('Exam schedule closed.', 'success')
      } catch (error) {
        console.error('Failed to close exam schedule:', error)
        toast(error.message || 'Failed to close exam schedule.', 'error')
      }
    },
    // NOTE: saveQuestionnaire (title/instructions only — saveQuestions
    // itself is real) and every question/option action below it still only
    // mutate local React state — no backing endpoint for those yet.
    // Builder
    // Title/instructions still has no backing endpoint — still local-only.
    saveQuestionnaire: (examTitle, instructions) => {
      patchSelected((e) => ({ ...e, examTitle, instructions }))
      //toast('Questionnaire details saved locally (not yet persisted to the server).', 'success')
    },
    // Questions, on the other hand, now have a real endpoint. This sends
    // the exam's *entire current question list* — the server replaces
    // whatever it has for this exam with exactly this set (see the
    // endpoint's replace-all design). The in-memory `id`s on each question
    // (from the local `uid()` helper) are intentionally not sent — they're
    // not real GUIDs, and the server assigns fresh ones on every save.
    // After a successful save, refetch so the questions you see carry the
    // server's real ids instead of the local placeholder ones.
    saveQuestions: async () => {
      if (!selectedExam) return
      const payload = {
        // Parts in order. Their ids here are only labels that the questions below point at (a local
        // placeholder for new ones); the server creates the real ids, like it does for questions.
        sections: selectedExam.sections.map((s) => ({
          id: s.id,
          title: (s.title || '').trim() || 'Untitled Part',
          description: s.description ?? '',
        })),
        // Sent part by part, so the order saved is the order shown.
        questions: orderedQuestions(selectedExam).map((q) => ({
          sectionId: q.sectionId,
          type: q.type,
          text: q.text,
          points: q.points,
          required: q.required,
          // Questions get fresh ids on every save, but attachments have their own
          // stable ids, so the link survives a re-save.
          attachmentId: q.attachmentId ?? null,
          options: (q.options || []).map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
        })),
      }
      try {
        const response = await fetch(saveExamQuestionsEndpoint(selectedExam.id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to save exam questions.'))
        }
        await fetchExams()
        toast('Exam questions saved successfully.', 'success')
      } catch (error) {
        console.error('Failed to save exam questions:', error)
        toast(error.message || 'Failed to save exam questions.', 'error')
      }
    },
    // Reference PDFs. Uploaded straight away (not with "Save Questionnaire"): the
    // file is stored on the server and added to the exam locally, so unsaved question
    // edits are not lost to a refetch. LINKING a PDF to a question (q.attachmentId)
    // is saved with the questionnaire like any other question field.
    uploadAttachment: async (file) => {
      if (!selectedExam || !file) return null
      const examId = selectedExam.id
      if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
        toast('Only PDF files can be attached.', 'error')
        return null
      }
      if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
        toast(`That PDF is larger than ${MAX_ATTACHMENT_MB} MB.`, 'error')
        return null
      }
      try {
        const form = new FormData()
        form.append('file', file) // no Content-Type header: the browser adds the boundary
        const response = await fetch(attachmentsEndpoint(examId), { method: 'POST', body: form })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to upload the PDF.'))
        }
        const saved = await response.json() // { id, fileName, sizeBytes }
        patchExam(examId, (e) => ({ ...e, attachments: [...(e.attachments ?? []), saved] }))
        toast('PDF attached.', 'success')
        return saved
      } catch (error) {
        console.error('Failed to upload attachment:', error)
        toast(error.message || 'Failed to upload the PDF.', 'error')
        return null
      }
    },
    deleteAttachment: async (attachmentId) => {
      if (!selectedExam) return false
      const examId = selectedExam.id
      try {
        const response = await fetch(attachmentEndpoint(examId, attachmentId), { method: 'DELETE' })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to remove the PDF.'))
        }
        patchExam(examId, (e) => ({
          ...e,
          attachments: (e.attachments ?? []).filter((a) => a.id !== attachmentId),
          // the server clears the links too; mirror that so the Builder doesn't resave them
          questions: e.questions.map((q) =>
            q.attachmentId === attachmentId ? { ...q, attachmentId: null } : q,
          ),
        }))
        toast('PDF removed.', 'success')
        return true
      } catch (error) {
        console.error('Failed to delete attachment:', error)
        toast(error.message || 'Failed to remove the PDF.', 'error')
        return false
      }
    },
    // Parts / sections. They are local edits until "Save Questionnaire", like the questions.
    addSection: () => {
      patchSelected((e) => {
        const section = {
          id: uid('s'),
          title: `Part ${toRoman(e.sections.length + 1)}: New Section`,
          description: '',
        }
        return { ...e, sections: [...e.sections, section] }
      })
      toast('New part added.', 'success')
    },
    updateSection: (sid, patch) =>
      patchSelected((e) => ({
        ...e,
        sections: e.sections.map((s) => (s.id === sid ? { ...s, ...patch } : s)),
      })),
    moveSection: (sid, direction) =>
      patchSelected((e) => {
        const i = e.sections.findIndex((s) => s.id === sid)
        const j = i + direction
        if (i < 0 || j < 0 || j >= e.sections.length) return e
        const sections = [...e.sections]
        ;[sections[i], sections[j]] = [sections[j], sections[i]]
        return { ...e, sections }
      }),
    // A part can't be left empty-handed: its questions move to the part above it (or below, for the first).
    deleteSection: (sid) => {
      if (!selectedExam || selectedExam.sections.length <= 1) {
        return toast('At least one part must remain.', 'error')
      }
      const i = selectedExam.sections.findIndex((s) => s.id === sid)
      const target = selectedExam.sections[i > 0 ? i - 1 : 1]
      const moved = selectedExam.questions.filter((q) => q.sectionId === sid).length
      patchSelected((e) => ({
        ...e,
        sections: e.sections.filter((s) => s.id !== sid),
        questions: e.questions.map((q) => (q.sectionId === sid ? { ...q, sectionId: target.id } : q)),
      }))
      toast(moved > 0 ? `Part removed. Its ${moved} question(s) moved to "${target.title}".` : 'Part removed.', 'success')
    },
    // Reorder: one place up (-1) or down (+1) inside the question's own part.
    moveQuestionOrder: (qid, direction) =>
      patchSelected((e) => ({ ...e, questions: shiftQuestion(e.questions, qid, direction) })),
    moveQuestionToSection: (qid, sid) => {
      patchSelected((e) => ({ ...e, questions: moveQuestion(e.questions, qid, sid) }))
      toast('Question moved to the selected part.', 'success')
    },
    // sectionId: the part to add it to (the last part when omitted).
    addQuestion: (type, sectionId) => {
      const opts = {
        mcq: [
          { text: 'Option 1', isCorrect: true },
          { text: 'Option 2', isCorrect: false },
        ],
        checkbox: [
          { text: 'Choice A', isCorrect: true },
          { text: 'Choice B', isCorrect: false },
        ],
        truefalse: [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false },
        ],
        essay: [],
      }[type]
      patchSelected((e) => {
        const target = sectionId ?? e.sections[e.sections.length - 1].id
        const q = {
          id: uid('q'),
          sectionId: target,
          type,
          text: 'New Question Prompt',
          points: 5,
          required: true,
          attachmentId: null,
          options: opts,
        }
        // after the last question of that part, so it lands inside the part and not at the very end
        return { ...e, questions: moveQuestion([...e.questions, { ...q, sectionId: '__new__' }], q.id, target) }
      })
      toast('New question block added!', 'success')
    },
    duplicateQuestion: (qid) => {
      patchSelected((e) => {
        const i = e.questions.findIndex((q) => q.id === qid)
        if (i < 0) return e
        const clone = { ...structuredClone(e.questions[i]), id: uid('q') }
        // formatted text ends with </p>: put the suffix inside the last paragraph so the HTML stays tidy
        clone.text = /<\/p>\s*$/i.test(clone.text) ? clone.text.replace(/<\/p>\s*$/i, ' (Copy)</p>') : `${clone.text} (Copy)`
        const questions = [...e.questions]
        questions.splice(i + 1, 0, clone)
        return { ...e, questions }
      })
      toast('Question duplicated.', 'success')
    },
    deleteQuestion: (qid) => {
      patchSelected((e) => ({ ...e, questions: e.questions.filter((q) => q.id !== qid) }))
      toast('Question deleted.', 'success')
    },
    updateQuestion: (qid, patch) => patchQuestion(qid, (q) => ({ ...q, ...patch })),
    addOption: (qid) =>
      patchQuestion(qid, (q) => ({
        ...q,
        options: [...q.options, { text: `Option ${q.options.length + 1}`, isCorrect: false }],
      })),
    deleteOption: (qid, idx) => {
      if (!selectedExam) return
      const q = selectedExam.questions.find((x) => x.id === qid)
      if (!q || q.options.length <= 1)
        return toast('A question must have at least one choice option.', 'error')
      patchQuestion(qid, (x) => ({ ...x, options: x.options.filter((_, i) => i !== idx) }))
    },
    updateOptionText: (qid, idx, text) =>
      patchQuestion(qid, (q) => ({
        ...q,
        options: q.options.map((o, i) => (i === idx ? { ...o, text } : o)),
      })),
    setCorrect: (qid, idx) =>
      patchQuestion(qid, (q) => ({
        ...q,
        options: q.options.map((o, i) =>
          q.type === 'checkbox'
            ? i === idx
              ? { ...o, isCorrect: !o.isCorrect }
              : o
            : { ...o, isCorrect: i === idx },
        ),
      })),
    // Applicants — now backed by a real endpoint (EnrollApplicants), same
    // "POST, then refetch" pattern as addExam/saveQuestions, for the same
    // reason: a locally-fabricated roster row would carry a uid('applicant')
    // placeholder id, not the server's real ExamEnrollmentId.
    //
    // `message` is kept as a fallback for callers (ExamModals.jsx) that
    // build their own success text, but the server's own message — which
    // reflects real enrolled/skipped-as-duplicate counts — is preferred
    // when present.
    //
    // Applicant codes are generated by the server now, so callers only need to
    // supply `name` and `email` for each applicant.
    addApplicants: async (list, message) => {
      if (!selectedExam) return
      // Only name and email are sent. The server generates each applicant code
      // (<ExamCode>_00001, _00002, …), saves it on the enrollment, creates the applicant's
      // login with that code as the password, and emails them their login details.
      const payload = {
        applicants: list.map((p) => ({
          name: p.name,
          email: p.email,
        })),
      }
      try {
        const response = await fetch(enrollApplicantsEndpoint(selectedExam.id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to enroll applicants.'))
        }
        const result = await response.json().catch(() => null)
        await fetchExams()
        const emailNote = result?.emailsQueued
          ? ` Login details are being emailed to ${result.emailsQueued} applicant${
              result.emailsQueued === 1 ? '' : 's'
            }.`
          : ''
        const conflictNote = result?.accountConflicts?.length
          ? ` No login was created for ${result.accountConflicts.join(', ')}: that email belongs to a staff account.`
          : ''
        toast(`${result?.message ?? message}${emailNote}${conflictNote}`, 'success')
      } catch (error) {
        console.error('Failed to enroll applicants:', error)
        toast(error.message || 'Failed to enroll applicants.', 'error')
      }
    },
    // `id` here must be a real ExamEnrollmentId — true for anything
    // currently in selectedExam.applicants, since addApplicants above always
    // refetches before a new entry is shown.
    removeApplicant: async (id) => {
      if (!selectedExam) return
      try {
        const response = await fetch(removeEnrollmentEndpoint(selectedExam.id, id), {
          method: 'DELETE',
        })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to remove applicant from roster.'))
        }
        await fetchExams()
        toast('Applicant removed from roster.', 'success')
      } catch (error) {
        console.error('Failed to remove applicant:', error)
        toast(error.message || 'Failed to remove applicant from roster.', 'error')
      }
    },
    // Still local-only — no email-sending endpoint exists yet.
    // Sends the applicant their login details for this enrollment. Resolves true/false so the
    // button can show a spinner while the server sends the email.
    resendInvite: async (examEnrollmentId, email) => {
      try {
        const response = await fetch(resendInviteEndpoint(examEnrollmentId), { method: 'POST' })
        if (!response.ok) {
          throw new Error(await extractErrorMessage(response, 'Failed to send the login details.'))
        }
        toast(`Login details sent to ${email}.`, 'success')
        return true
      } catch (error) {
        console.error('Failed to resend invite:', error)
        toast(error.message || 'Failed to send the login details.', 'error')
        return false
      }
    },
  }

  const value = useMemo(
    () => ({
      exams,
      examsLoading,
      examsError,
      includeArchived,
      setIncludeArchived,
      selectedExam,
      setSelectedId,
      search,
      setSearch,
      toast,
      ...actions,
      createOpen,
      openCreate: () => setCreateOpen(true),
      closeCreate: () => setCreateOpen(false),
      // Edit mode of the same schedule modal: null when not editing.
      editingExam: exams.find((e) => e.id === editingId) || null,
      openEdit: (id) => setEditingId(id || selectedExam?.id || null),
      closeEdit: () => setEditingId(null),
      addApplicantOpen,
      openAddApplicant: () => setAddApplicantOpen(true),
      closeAddApplicant: () => setAddApplicantOpen(false),
      previewExam: exams.find((e) => e.id === previewId) || null,
      openPreview: (id) => setPreviewId(id || selectedExam?.id || null),
      closePreview: () => setPreviewId(null),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      exams,
      examsLoading,
      examsError,
      includeArchived,
      selectedId,
      search,
      createOpen,
      editingId,
      addApplicantOpen,
      previewId,
      toast,
    ],
  )

  return <ExamContext.Provider value={value}>{children}</ExamContext.Provider>
}

ExamProvider.propTypes = { children: PropTypes.node }
