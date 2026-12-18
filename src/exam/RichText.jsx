import React from 'react'
import PropTypes from 'prop-types'

// Question text can be formatted (paragraphs, bold, numbered lists, tables) or plain text from older
// questionnaires. Save as src/exam/RichText.jsx (and RichText.css beside it).
//   <RichText text={question.text} />
// Formatted text is stored as HTML that the SERVER has already sanitized (EssayHtml.cs), exactly like
// essay answers. Plain text keeps its line breaks.

export const looksLikeHtml = (s) => /<\/?[a-z][\s\S]*>/i.test(s ?? '')

export const htmlToText = (s) =>
  (s ?? '')
    .replace(/<\/(p|li|tr|td|th|h[1-6]|blockquote)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|[\u200B\u00A0]/g, ' ')
    .trim()

export const hasText = (s) => htmlToText(s).length > 0

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Plain text -> HTML for the editor, so an older question opens with its paragraphs and line breaks
// intact: blank lines separate paragraphs, a single line break stays a line break.
export const toEditorHtml = (text) => {
  if (!text || looksLikeHtml(text)) return text ?? ''
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

const RichText = ({ text, className = '', plainClassName = '' }) => {
  if (!hasText(text)) return null
  return looksLikeHtml(text) ? (
    <div className={`rich-text ${className}`} dangerouslySetInnerHTML={{ __html: text }} />
  ) : (
    <div className={`${plainClassName} ${className}`} style={{ whiteSpace: 'pre-wrap' }}>
      {text}
    </div>
  )
}

RichText.propTypes = {
  text: PropTypes.string,
  className: PropTypes.string,
  plainClassName: PropTypes.string,
}

export default RichText
