import React, { useEffect, useMemo, useRef } from 'react'
import PropTypes from 'prop-types'
import { CKEditor } from '@ckeditor/ckeditor5-react'
import {
  Bold,
  ClassicEditor,
  Essentials,
  Italic,
  List,
  Paragraph,
  PasteFromOffice,
  Strikethrough,
  Table,
  TableToolbar,
  TableProperties,
  TableCellProperties,
  TableColumnResize,
  Underline,
} from 'ckeditor5'
import 'ckeditor5/ckeditor5.css'
import '../scss/EssayEditor.css'

// CKEditor 5 version of the essay editor. Same props as the TipTap version it replaces, so
// ApplicantExamTaking.jsx needs no change:
//
//   <EssayEditor value={html} onChange={(html) => …} ariaLabel="Answer to question 3" />
//
// Install:   npm i ckeditor5 @ckeditor/ckeditor5-react
//            npm remove @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-table
//
// LICENSE: 'GPL' below is CKEditor 5's free open-source license key. It is only valid for
// software that is itself released under the GPL (or compatible). If MinDA's system is not
// open source, get a commercial licence key from ckeditor.com and put it here instead.
const LICENSE_KEY = 'GPL'

// Only what an essay answer needs, and only formats the server's sanitizer keeps (EssayHtml.cs):
// bold, italic, underline, strikethrough, lists and tables. No links, images, headings or fonts.
const EDITOR_PLUGINS = [
  Essentials,
  Paragraph,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  Table,
  TableToolbar,
  TableProperties,
  TableCellProperties,
  TableColumnResize,
  PasteFromOffice, // cleans up text pasted from Word
]

const htmlToText = (s) =>
  (s ?? '')
    .replace(/<\/(p|li|tr|td|th|h[1-6]|blockquote)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|[\u200B\u00A0]/g, ' ')
    .trim()

/**
 * value    – the saved HTML ('' when empty). Only read as the INITIAL content: the editor owns its
 *            state while mounted (pushing the value back in on every keystroke would move the cursor).
 * onChange – called with the HTML, or '' when there is no real text. An empty answer must stay ''
 *            so a question with only blank paragraphs or an empty table doesn't count as answered.
 */
const EssayEditor = ({ value, onChange, ariaLabel, blockPaste, height, autoFocus }) => {
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const initialData = useRef(value || '')

  // Built once: CKEditor ignores config changes after it has started.
  const config = useMemo(
    () => ({
      licenseKey: LICENSE_KEY,
      plugins: EDITOR_PLUGINS,
      toolbar: {
        items: [
          'bold',
          'italic',
          'underline',
          'strikethrough',
          '|',
          'bulletedList',
          'numberedList',
          '|',
          'insertTable',
          '|',
          'undo',
          'redo',
        ],
        shouldNotGroupWhenFull: true,
      },
      // appears when the cursor is inside a table
      table: {
      contentToolbar: [
        'tableColumn',
        'tableRow',
        'mergeTableCells',
        'tableProperties',
        'tableCellProperties',
      ],
    },
      label: ariaLabel ?? 'Essay answer',
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  return (
    <div className="essay-editor-ck" style={height ? { '--essay-editor-height': `${height}px` } : undefined}>
      <CKEditor
        editor={ClassicEditor}
        config={config}
        data={initialData.current}
        onReady={(editor) => {
          if (autoFocus) editor.editing.view.focus()
          // Optional anti-cheating: no pasting or dropping text from outside the editor.
          // Turn on with <EssayEditor blockPaste …/>
          if (blockPaste) {
            editor.editing.view.document.on('clipboardInput', (event) => event.stop(), {
              priority: 'highest',
            })
          }
        }}
        onChange={(_event, editor) => {
          const html = editor.getData()
          onChangeRef.current(htmlToText(html) ? html : '')
        }}
      />
    </div>
  )
}

EssayEditor.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string,
  blockPaste: PropTypes.bool,
  height: PropTypes.number, // starting height of the writing area in px (default 240)
  autoFocus: PropTypes.bool,
}

export default EssayEditor
