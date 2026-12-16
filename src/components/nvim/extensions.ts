import { EditorState, RangeSetBuilder, type Extension } from '@codemirror/state'
import {
  Decoration,
  EditorView,
  GutterMarker,
  MatchDecorator,
  ViewPlugin,
  gutter,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view'
import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'

/* ------------------------------------------------------------------ */
/* Syntax highlighting: classes only, colors come from tokyonight CSS  */
/* ------------------------------------------------------------------ */

export const nvimHighlight = HighlightStyle.define([
  { tag: tags.heading1, class: 'tok-h1' },
  { tag: tags.heading2, class: 'tok-h2' },
  { tag: tags.heading3, class: 'tok-h3' },
  { tag: [tags.heading4, tags.heading5, tags.heading6], class: 'tok-h4' },
  { tag: tags.strong, class: 'tok-strong' },
  { tag: tags.emphasis, class: 'tok-em' },
  { tag: tags.strikethrough, class: 'tok-strike' },
  { tag: tags.link, class: 'tok-link' },
  { tag: tags.url, class: 'tok-url' },
  { tag: tags.monospace, class: 'tok-code' },
  { tag: tags.quote, class: 'tok-quote' },
  { tag: [tags.processingInstruction, tags.contentSeparator], class: 'tok-mark' },
  { tag: [tags.comment, tags.blockComment], class: 'tok-comment' },
  { tag: [tags.angleBracket, tags.tagName], class: 'tok-tag' },
  { tag: tags.labelName, class: 'tok-label' },
])

/* ------------------------------------------------------------------ */
/* Relative line numbers (LazyVim: number + relativenumber)            */
/* ------------------------------------------------------------------ */

class LineNumber extends GutterMarker {
  constructor(
    readonly text: string,
    readonly current: boolean,
  ) {
    super()
  }
  override eq(other: LineNumber) {
    return other.text === this.text && other.current === this.current
  }
  override toDOM() {
    const el = document.createElement('span')
    el.textContent = this.text
    if (this.current) el.className = 'cm-current-nr'
    return el
  }
}

export function lineNumberGutter(mode: 'relative' | 'absolute' | 'off'): Extension {
  if (mode === 'off') return []
  return gutter({
    class: 'cm-lineNumbers cm-nvim-numbers',
    lineMarker(view, line) {
      const doc = view.state.doc
      const n = doc.lineAt(line.from).number
      const cur = doc.lineAt(view.state.selection.main.head).number
      if (mode === 'absolute') return new LineNumber(String(n), n === cur)
      return new LineNumber(String(n === cur ? n : Math.abs(n - cur)), n === cur)
    },
    lineMarkerChange: (u) => u.selectionSet || u.docChanged || u.viewportChanged,
    initialSpacer: (view) => new LineNumber(String(Math.max(99, view.state.doc.lines)), false),
  })
}

/* ------------------------------------------------------------------ */
/* Clickable links (gx in normal mode, ctrl/cmd-click, tap on touch)   */
/* ------------------------------------------------------------------ */

export const URL_RE = /(?:https?:\/\/|mailto:)[^\s)>\]"'`]+/g

export function urlAt(line: string, ch: number): string | null {
  URL_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = URL_RE.exec(line))) {
    if (ch >= m.index && ch <= m.index + m[0].length) return m[0]
  }
  // markdown link text: [handle](url) with the cursor on "handle"
  const md = /\[([^\]]*)\]\(([^)\s]+)\)/g
  while ((m = md.exec(line))) {
    if (ch >= m.index && ch <= m.index + m[0].length) return m[2]!
  }
  return null
}

const urlDecorator = new MatchDecorator({
  regexp: URL_RE,
  decoration: (m) =>
    Decoration.mark({
      class: 'cm-url',
      attributes: { 'data-url': m[0], title: `${m[0]}  —  gx / Ctrl+Click` },
    }),
})

export function linkPlugin(open: (url: string) => void, canTapOpen: () => boolean): Extension {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = urlDecorator.createDeco(view)
      }
      update(u: ViewUpdate) {
        this.decorations = urlDecorator.updateDeco(u, this.decorations)
      }
    },
    { decorations: (v) => v.decorations },
  )
  const clicks = EditorView.domEventHandlers({
    click(e) {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.cm-url')
      if (!el) return false
      if (e.ctrlKey || e.metaKey || canTapOpen()) {
        e.preventDefault()
        open(el.dataset.url!)
        return true
      }
      return false
    },
  })
  return [plugin, clicks]
}

/* ------------------------------------------------------------------ */
/* render-markdown-ish heading bands + frontmatter coloring            */
/* ------------------------------------------------------------------ */

function decorateLines(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const doc = view.state.doc
  // frontmatter range (only at file start)
  let fmEnd = 0
  if (doc.lines > 1 && doc.line(1).text === '---') {
    for (let i = 2; i <= Math.min(doc.lines, 40); i++) {
      if (doc.line(i).text === '---') {
        fmEnd = i
        break
      }
    }
  }
  let inFence = false
  for (const { from, to } of view.visibleRanges) {
    let pos = from
    while (pos <= to) {
      const line = doc.lineAt(pos)
      const text = line.text
      if (/^```/.test(text)) inFence = !inFence
      if (fmEnd && line.number <= fmEnd) {
        builder.add(line.from, line.from, Decoration.line({ class: 'cm-frontmatter' }))
      } else if (!inFence) {
        const h = /^(#{1,6})\s/.exec(text)
        if (h)
          builder.add(line.from, line.from, Decoration.line({ class: `cm-md-h${h[1]!.length}` }))
        else if (/^\s*>/.test(text))
          builder.add(line.from, line.from, Decoration.line({ class: 'cm-md-quote' }))
      } else {
        builder.add(line.from, line.from, Decoration.line({ class: 'cm-md-fence' }))
      }
      pos = line.to + 1
    }
  }
  return builder.finish()
}

export const markdownLines = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = decorateLines(view)
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged) this.decorations = decorateLines(u.view)
    }
  },
  { decorations: (v) => v.decorations },
)

/* ------------------------------------------------------------------ */
/* Read-only guards                                                    */
/* ------------------------------------------------------------------ */

/**
 * `nomodifiable` buffers reject every change (E21), `readonly` buffers allow edits
 * but warn once (W10) — writing them later fails with a permission error.
 */
export function modifiableGuard(opts: {
  modifiable: boolean
  onBlocked: () => void
  onFirstChange: () => void
}): Extension {
  let warned = false
  return EditorState.transactionFilter.of((tr) => {
    if (!tr.docChanged) return tr
    if (!opts.modifiable) {
      opts.onBlocked()
      return []
    }
    if (!warned) {
      warned = true
      opts.onFirstChange()
    }
    return tr
  })
}

/* ------------------------------------------------------------------ */
/* Structural editor theme (colors via CSS variables in nvim.css)      */
/* ------------------------------------------------------------------ */

/*
 * drawSelection() paints the selection in a layer behind the text, so the
 * cursor line's background (on the line element itself) hides it on that row.
 * Repaint the selected part of each cursor line as an inline mark, which sits
 * above the line background, like Visual over CursorLine in Neovim.
 */
const visualMark = Decoration.mark({ class: 'cm-visualOnCursorLine' })

function cursorLineSelection(view: EditorView): DecorationSet {
  const { doc, selection } = view.state
  const marks: { from: number; to: number }[] = []
  const seen = new Set<number>()
  for (const r of selection.ranges) {
    const line = doc.lineAt(r.head)
    if (seen.has(line.number)) continue
    seen.add(line.number)
    for (const s of selection.ranges) {
      const from = Math.max(s.from, line.from)
      const to = Math.min(s.to, line.to)
      if (from < to) marks.push({ from, to })
    }
  }
  marks.sort((a, b) => a.from - b.from)
  const builder = new RangeSetBuilder<Decoration>()
  for (const m of marks) builder.add(m.from, m.to, visualMark)
  return builder.finish()
}

export const selectionOverCursorLine = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = cursorLineSelection(view)
    }
    update(u: ViewUpdate) {
      if (u.selectionSet || u.docChanged) this.decorations = cursorLineSelection(u.view)
    }
  },
  { decorations: (v) => v.decorations },
)

export const nvimTheme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--nv-bg)', color: 'var(--nv-fg)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'var(--nv-font)',
    fontSize: 'var(--nv-font-size)',
    lineHeight: '1.6',
    fontVariantLigatures: 'none',
    scrollbarWidth: 'thin',
    scrollbarColor: 'var(--nv-fg-gutter) transparent',
  },
  '.cm-content': { padding: '4px 0 40vh', caretColor: 'var(--nv-fg)' },
  '.cm-line': { padding: '0 1ch 0 1ch' },
  '.cm-gutters': {
    backgroundColor: 'var(--nv-bg)',
    color: 'var(--nv-fg-gutter)',
    border: 'none',
  },
  '.cm-gutterElement': { padding: '0 1ch 0 1.5ch !important', textAlign: 'right' },
  '.cm-activeLine': { backgroundColor: 'var(--nv-bg-highlight)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--nv-bg-highlight)' },
  '.cm-visualOnCursorLine': { backgroundColor: 'var(--nv-visual)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--nv-visual) !important',
  },
  '.cm-fat-cursor': {
    background: 'var(--nv-cursor) !important',
    color: 'var(--nv-bg) !important',
    outline: 'none !important',
  },
  '&:not(.cm-focused) .cm-fat-cursor': {
    background: 'transparent !important',
    outline: '1px solid var(--nv-cursor) !important',
  },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--nv-cursor)', borderLeftWidth: '2px' },
  '.cm-searchMatch': { backgroundColor: 'var(--nv-search)', outline: 'none' },
  '.cm-searchMatch-selected': { backgroundColor: 'var(--nv-search-cur)' },
  '.cm-panels': { backgroundColor: 'transparent', color: 'var(--nv-fg)', border: 'none' },
  '.cm-panels-bottom': { borderTop: 'none' },
})
