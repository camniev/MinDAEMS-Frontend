// Parts / sections of a questionnaire ("Part I: Multiple Choice", "Part II: Essay", …).
// Save as src/exam/sections.js. Pure helpers shared by ExamContext, the Builder and every screen
// that lists questions.
//
// Data shape (same on every screen):
//   exam.sections  = [{ id, title, description }]   in the order the parts appear
//   question.sectionId = the part the question belongs to
// A question's position in the exam is its part first, then its place inside the part, so the
// question numbers run continuously across parts (1, 2, 3 … never restarting at each part).

export const DEFAULT_SECTION_TITLE = 'Part I: General Questions'

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
export const toRoman = (n) => ROMAN[n - 1] ?? String(n)

// An exam always has at least one part, and every question sits in one. Exams saved before parts
// existed arrive with no sections: they get a single default part, created locally, which becomes a
// real one the next time the questionnaire is saved.
export const withDefaultSection = (exam) => {
  const questions = exam.questions ?? []
  const sections = exam.sections?.length
    ? exam.sections
    : [{ id: `sec-${exam.examId ?? exam.id ?? 'default'}-1`, title: DEFAULT_SECTION_TITLE, description: 'Choose only one (1) answer per question.' }]
  const known = new Set(sections.map((s) => s.id))
  const fallback = sections[0].id
  return {
    ...exam,
    sections,
    questions: questions.map((q) => (known.has(q.sectionId) ? q : { ...q, sectionId: fallback })),
  }
}

// The questions in display order: part by part, each part's questions in their current order.
export const orderedQuestions = (exam) =>
  exam.sections.flatMap((s) => exam.questions.filter((q) => q.sectionId === s.id))

// For screens that print/list questions in order and show a header where a new part starts:
//   const sectionById = indexSections(sections)
//   questions.map((q, i) => ({ q, header: headerBefore(questions, i, sectionById) }))
// returns the section to show above question i, or null when it continues the previous part.
export const indexSections = (sections) => Object.fromEntries((sections ?? []).map((s) => [s.id, s]))

export const headerBefore = (questions, index, sectionById) => {
  const q = questions[index]
  if (!q?.sectionId || !sectionById[q.sectionId]) return null
  return index === 0 || questions[index - 1].sectionId !== q.sectionId ? sectionById[q.sectionId] : null
}

// Move a question into another part, to the END of that part.
export const moveQuestion = (questions, questionId, sectionId) => {
  const q = questions.find((x) => x.id === questionId)
  if (!q || q.sectionId === sectionId) return questions
  const rest = questions.filter((x) => x.id !== questionId)
  let at = -1
  rest.forEach((x, i) => {
    if (x.sectionId === sectionId) at = i
  })
  const moved = { ...q, sectionId }
  if (at === -1) return [...rest, moved]
  return [...rest.slice(0, at + 1), moved, ...rest.slice(at + 1)]
}

// Move a question one place up (-1) or down (+1) WITHIN its own part. The two questions swap places in the
// list, so every other part is left exactly where it was. At the top or bottom of a part nothing happens
// (use "Assign to Part" to move a question into a different part).
export const shiftQuestion = (questions, questionId, direction) => {
  const from = questions.findIndex((q) => q.id === questionId)
  if (from < 0) return questions
  const sectionId = questions[from].sectionId
  let to = from + direction
  while (to >= 0 && to < questions.length && questions[to].sectionId !== sectionId) to += direction
  if (to < 0 || to >= questions.length) return questions
  const next = [...questions]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}