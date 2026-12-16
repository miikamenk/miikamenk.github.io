<script setup lang="ts">
import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Compartment, EditorState } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  panels,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { syntaxHighlighting } from '@codemirror/language'
import { markdown } from '@codemirror/lang-markdown'
import { Vim, getCM, vim } from '@replit/codemirror-vim'

import AppIcon from '@/components/AppIcon.vue'
import ImageLightbox from '@/components/ImageLightbox.vue'
import { useTheme } from '@/composables/useTheme'
import { social, SITE_REPO } from '@/data/socials'
import {
  HELP_PATH,
  HELP_TEXT,
  README_PATH,
  ROOT_NAME,
  allFiles,
  buildReadme,
  findFile,
  type FileKind,
  type FsFile,
} from './fs'
import {
  linkPlugin,
  lineNumberGutter,
  markdownLines,
  modifiableGuard,
  nvimHighlight,
  nvimTheme,
  urlAt,
  selectionOverCursorLine,
} from './extensions'
import NvimTree from './NvimTree.vue'
import NvimDashboard from './NvimDashboard.vue'
import NvimPicker from './NvimPicker.vue'
import NvimWhichKey from './NvimWhichKey.vue'
import {
  isGroup,
  type DashItem,
  type LeaderGroup,
  type Notification,
  type NotifyLevel,
  type PickerItem,
} from './types'
import './nvim.css'

const t0 = performance.now()
const { t, locale } = useI18n()
const router = useRouter()
const { isDark, setTheme } = useTheme()

/* ------------------------------------------------------------------ */
/* Vim engine configuration (global, done once)                        */
/* ------------------------------------------------------------------ */

interface Host {
  ex: (name: string, arg: string, bang: boolean) => void
  gx: (url: string | null) => void
}
// Lives on globalThis so the vim callbacks (registered once) always reach the mounted editor,
// even across hot reloads.
const G = globalThis as { __nvimConfigured?: boolean; __nvimHost?: Host | null }
const host = () => G.__nvimHost ?? null

const EX_COMMANDS: [string, string][] = [
  ['write', 'w'],
  ['wall', 'wa'],
  ['wq', 'wq'],
  ['wqall', 'wqa'],
  ['xit', 'x'],
  ['xall', 'xa'],
  ['quit', 'q'],
  ['qall', 'qa'],
  ['edit', 'e'],
  ['bdelete', 'bd'],
  ['bnext', 'bn'],
  ['bprevious', 'bp'],
  ['Neotree', 'Neo'],
  ['Explore', 'Ex'],
  ['Lazy', 'Lazy'],
  ['help', 'h'],
  ['Dashboard', 'Das'],
  ['colorscheme', 'colo'],
  ['terminal', 'te'],
]

function configureVim() {
  // ex commands are re-registered on every load (idempotent, keeps hot reload working)
  for (const [name, prefix] of EX_COMMANDS) {
    Vim.defineEx(name, prefix, (_cm, params) => {
      const raw = params.argString ?? ''
      host()?.ex(name, raw.replace(/^!/, '').trim(), raw.startsWith('!'))
    })
  }
  Vim.defineAction('openLinkUnderCursor', (cm) => {
    const pos = cm.getCursor()
    host()?.gx(urlAt(cm.getLine(pos.line), pos.ch))
  })
  if (G.__nvimConfigured) return
  G.__nvimConfigured = true
  // <Space> is the leader key (handled by us + which-key), not "move right"
  Vim.unmap('<Space>', undefined as unknown as string)
  Vim.mapCommand('gx', 'action', 'openLinkUnderCursor', {}, { context: 'normal' })
}
configureVim()

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

type Mode = 'normal' | 'insert' | 'visual' | 'v-line' | 'v-block' | 'replace' | 'command'
type Area = 'editor' | 'tree' | 'dashboard'

interface Buf {
  path: string
  name: string
  kind: FileKind
  file: FsFile
  modified: boolean
}

const isTouch = window.matchMedia('(pointer: coarse)').matches
const narrow = ref(window.innerWidth < 768)

const rootEl = ref<HTMLElement | null>(null)
const editorEl = ref<HTMLElement | null>(null)
const vimPanelEl = ref<HTMLElement | null>(null)
const cmdInput = ref<HTMLInputElement | null>(null)
const treeRef = ref<InstanceType<typeof NvimTree> | null>(null)

let view: EditorView | null = null
const states = new Map<string, EditorState>()
const originals = new Map<string, string>()

const buffers = ref<Buf[]>([])
const currentPath = ref<string | null>(null)
const current = computed(() => buffers.value.find((b) => b.path === currentPath.value) ?? null)
const area = ref<Area>('dashboard')
const explorerOpen = ref(!narrow.value)
const mode = ref<Mode>('normal')
const pos = reactive({ line: 1, col: 1, total: 1 })
const settings = reactive({ numbers: 'relative' as 'relative' | 'absolute' | 'off', wrap: true })

const leader = ref<string | null>(null)
const whichKeyShown = ref(false)
let whichKeyTimer = 0

const picker = reactive({ open: false, title: 'Files', query: '', buffersOnly: false })
const lazyOpen = ref(false)
const cmdline = reactive({ active: false, text: '' })
const exited = ref(false)
const lightboxSrc = ref<string | null>(null)
const notes = ref<Notification[]>([])
const startup = ref('0.00')
const clock = ref('')

const numbersComp = new Compartment()
const wrapComp = new Compartment()
const inputModeComp = new Compartment()

/* ------------------------------------------------------------------ */
/* Notifications (noice / nvim-notify)                                 */
/* ------------------------------------------------------------------ */

let noteId = 0
function notify(level: NotifyLevel, msg: string, title?: string) {
  const id = ++noteId
  const titles = { error: 'Error', warn: 'Warning', info: 'Info' }
  notes.value.push({ id, level, msg, title: title ?? titles[level] })
  if (notes.value.length > 4) notes.value.shift()
  window.setTimeout(() => dismiss(id), level === 'error' ? 4500 : 3000)
}
const dismiss = (id: number) => (notes.value = notes.value.filter((n) => n.id !== id))

let lastBlocked = 0
function blockedChange() {
  if (Date.now() - lastBlocked > 1500)
    notify('error', "E21: Cannot make changes, 'modifiable' is off")
  lastBlocked = Date.now()
}

/* ------------------------------------------------------------------ */
/* Buffers                                                             */
/* ------------------------------------------------------------------ */

function docFor(file: FsFile): string {
  if (file.kind === 'readme') return buildReadme(t)
  if (file.kind === 'project') return file.project!.raw
  if (file.kind === 'help') return HELP_TEXT
  return ''
}

const filetype = (kind: FileKind) =>
  kind === 'help' ? 'help' : kind === 'image' ? 'image' : 'markdown'

function createState(buf: Buf, doc: string): EditorState {
  return EditorState.create({
    doc,
    extensions: [
      vim({ status: false }),
      numbersComp.of(lineNumberGutter(settings.numbers)),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      drawSelection(),
      selectionOverCursorLine,
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      buf.kind === 'help' ? [] : markdown(),
      syntaxHighlighting(nvimHighlight),
      buf.kind === 'help' ? [] : markdownLines,
      wrapComp.of(settings.wrap ? EditorView.lineWrapping : []),
      inputModeComp.of(EditorView.contentAttributes.of({ inputmode: isTouch ? 'none' : 'text' })),
      EditorView.contentAttributes.of({
        autocapitalize: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
      }),
      nvimTheme,
      linkPlugin(openUrl, () => isTouch && mode.value === 'normal'),
      modifiableGuard({
        modifiable: buf.kind === 'readme',
        onBlocked: blockedChange,
        onFirstChange: () => notify('warn', 'W10: Warning: Changing a readonly file'),
      }),
      panels({ bottomContainer: vimPanelEl.value! }),
      // Text that arrives as raw input (mobile keyboards, IMEs, autofill) is fed to
      // vim as keystrokes unless we're in insert/replace mode, like a real terminal.
      EditorView.inputHandler.of((v, _from, _to, text) => {
        const vs = vimState()
        if (!vs || vs.insertMode) return false
        const cm = getCM(v)
        if (!cm) return false
        for (const ch of text) {
          if (leader.value !== null) leaderKey(ch)
          else if (ch === ' ' && vimIdle()) startLeader(isTouch)
          else Vim.handleKey(cm, ch === ' ' ? '<Space>' : ch, 'user')
        }
        return true
      }),
      EditorState.tabSize.of(buf.kind === 'help' ? 8 : 2),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) buf.modified = u.state.doc.toString() !== originals.get(buf.path)
        if (u.docChanged || u.selectionSet) updatePos(u.state)
        if (u.focusChanged && u.view.hasFocus) area.value = 'editor'
      }),
    ],
  })
}

function updatePos(state: EditorState) {
  const head = state.selection.main.head
  const line = state.doc.lineAt(head)
  pos.line = line.number
  pos.col = head - line.from + 1
  pos.total = state.doc.lines
}

const progress = computed(() => {
  if (pos.total <= 1) return 'All'
  if (pos.line === 1) return 'Top'
  if (pos.line === pos.total) return 'Bot'
  return `${Math.round((pos.line / pos.total) * 100)}%`
})

function vimCm() {
  return view ? getCM(view) : null
}

/** Vim's internal state (insert/visual flags + pending keys). */
function vimState() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (vimCm() as any)?.state?.vim as
    | {
        insertMode: boolean
        visualMode: boolean
        inputState: {
          keyBuffer: string[]
          operator?: string
          motion?: string
          registerName?: string
        }
      }
    | undefined
}

function vimIdle() {
  const vs = vimState()
  if (!vs) return true
  const is = vs.inputState
  return (
    !vs.insertMode &&
    !vs.visualMode &&
    !is.keyBuffer.length &&
    !is.operator &&
    !is.motion &&
    !is.registerName
  )
}

function setTouchKeyboard(on: boolean) {
  if (!isTouch || !view) return
  view.dispatch({
    effects: inputModeComp.reconfigure(
      EditorView.contentAttributes.of({ inputmode: on ? 'text' : 'none' }),
    ),
  })
  if (on) {
    view.contentDOM.blur()
    view.focus()
  }
}

function attachVim() {
  const cm = vimCm()
  if (!cm) return
  cm.on('vim-mode-change', (e: { mode: string; subMode?: string }) => {
    if (e.mode === 'visual') {
      mode.value =
        e.subMode === 'linewise' ? 'v-line' : e.subMode === 'blockwise' ? 'v-block' : 'visual'
    } else mode.value = (e.mode as Mode) ?? 'normal'
    setTouchKeyboard(e.mode === 'insert' || e.mode === 'replace')
  })
}

function applySettings() {
  view?.dispatch({
    effects: [
      numbersComp.reconfigure(lineNumberGutter(settings.numbers)),
      wrapComp.reconfigure(settings.wrap ? EditorView.lineWrapping : []),
    ],
  })
}

function stash() {
  if (view && currentPath.value && states.has(currentPath.value))
    states.set(currentPath.value, view.state)
}

function show(path: string | null) {
  stash()
  currentPath.value = path
  const buf = current.value
  mode.value = 'normal'
  if (!buf || buf.kind === 'image') {
    area.value = buf ? 'editor' : 'dashboard'
    nextTick(focusRoot)
    return
  }
  view!.setState(states.get(buf.path)!)
  attachVim()
  applySettings()
  updatePos(view!.state)
  area.value = 'editor'
  nextTick(() => view?.focus())
}

function open(file: FsFile) {
  let buf = buffers.value.find((b) => b.path === file.path)
  if (!buf) {
    buf = reactive<Buf>({
      path: file.path,
      name: file.name,
      kind: file.kind,
      file: markRaw(file),
      modified: false,
    })
    buffers.value.push(buf)
    if (file.kind !== 'image') {
      const doc = docFor(file)
      originals.set(file.path, doc)
      states.set(file.path, createState(buf, doc))
    }
  }
  show(buf.path)
  if (narrow.value) explorerOpen.value = false
}

function openPath(path: string) {
  const f = findFile(path)
  if (f) open(f)
}

function closeBuffer(path = currentPath.value, force = false): boolean {
  const buf = buffers.value.find((b) => b.path === path)
  if (!buf) return false
  if (buf.modified && !force) {
    notify('error', `E37: No write since last change (add ! to override)`)
    return false
  }
  const idx = buffers.value.indexOf(buf)
  if (currentPath.value === buf.path) {
    stash()
    currentPath.value = null
  }
  buffers.value.splice(idx, 1)
  states.delete(buf.path)
  originals.delete(buf.path)
  if (!currentPath.value) {
    const next = buffers.value[Math.min(idx, buffers.value.length - 1)]
    show(next?.path ?? null)
  }
  return true
}

function closeOthers() {
  for (const b of [...buffers.value]) if (b.path !== currentPath.value) closeBuffer(b.path)
}

function cycle(dir: number) {
  const list = buffers.value
  if (list.length < 2) return
  const idx = list.findIndex((b) => b.path === currentPath.value)
  show(list[(idx + dir + list.length) % list.length]!.path)
}

/* ------------------------------------------------------------------ */
/* Focus                                                               */
/* ------------------------------------------------------------------ */

function focusRoot() {
  rootEl.value?.focus({ preventScroll: true })
}

function focusEditor() {
  if (current.value && current.value.kind !== 'image') {
    area.value = 'editor'
    view?.focus()
  } else {
    area.value = current.value ? 'editor' : 'dashboard'
    focusRoot()
  }
  if (narrow.value) explorerOpen.value = false
}

function focusTree() {
  explorerOpen.value = true
  area.value = 'tree'
  nextTick(focusRoot)
}

function toggleExplorer() {
  if (explorerOpen.value && area.value === 'tree') {
    explorerOpen.value = false
    focusEditor()
  } else focusTree()
}

const refocus = () => nextTick(() => (area.value === 'tree' ? focusTree() : focusEditor()))

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

function openUrl(url: string) {
  notify('info', url, 'Opening')
  if (url.startsWith('mailto:')) window.location.href = url
  else window.open(url, '_blank', 'noopener')
}

function writeFail() {
  const buf = current.value
  if (!buf) return notify('error', 'E32: No file name')
  if (buf.kind === 'image')
    return notify('error', `"${buf.name}" E212: Can't open file for writing: Permission denied`)
  notify('error', `"${buf.name}" E212: Can't open file for writing: Permission denied`, 'Write')
}

function quitAll(force: boolean) {
  const dirty = buffers.value.find((b) => b.modified)
  if (dirty && !force) {
    notify(
      'error',
      `E37: No write since last change\nE162: No write since last change for buffer "${dirty.name}"`,
    )
    return
  }
  exited.value = true
  leader.value = null
  whichKeyShown.value = false
  nextTick(focusRoot)
}

function restart() {
  buffers.value = []
  states.clear()
  originals.clear()
  currentPath.value = null
  exited.value = false
  lazyOpen.value = false
  picker.open = false
  explorerOpen.value = !narrow.value
  area.value = 'dashboard'
  const t1 = performance.now()
  nextTick(() => {
    startup.value = (performance.now() - t1 + 8 + Math.random() * 10).toFixed(2)
    focusRoot()
  })
}

function setBackground(dark: boolean) {
  setTheme(dark ? 'dark' : 'light')
}

function ex(name: string, arg = '', bang = false) {
  const buf = current.value
  switch (name) {
    case 'write':
    case 'wall':
    case 'wq':
    case 'wqall':
      return writeFail()
    case 'xit':
    case 'xall':
      if (buf && !buffers.value.some((b) => b.modified))
        return name === 'xall' ? quitAll(false) : closeBuffer()
      return writeFail()
    case 'quit':
      if (!buf) return quitAll(bang)
      closeBuffer(undefined, bang)
      return
    case 'qall':
      return quitAll(bang)
    case 'edit': {
      if (!arg) {
        if (buf && bang && buf.kind !== 'image') {
          closeBuffer(buf.path, true)
          openPath(buf.path)
        }
        return
      }
      const f = findFile(arg)
      if (f) return open(f)
      return notify('error', `"${arg}" [Permission denied]`)
    }
    case 'bdelete':
      closeBuffer(undefined, bang)
      return
    case 'bnext':
      return cycle(1)
    case 'bprevious':
      return cycle(-1)
    case 'Neotree':
    case 'Explore':
      return toggleExplorer()
    case 'Lazy':
      lazyOpen.value = true
      return focusRoot()
    case 'help':
      return openPath(HELP_PATH)
    case 'Dashboard':
      stash()
      currentPath.value = null
      area.value = 'dashboard'
      return focusRoot()
    case 'colorscheme':
      if (!arg) return notify('info', isDark.value ? 'tokyonight-night' : 'tokyonight-day')
      if (/night|moon|storm|dark/.test(arg)) return setBackground(true)
      if (/day|light/.test(arg)) return setBackground(false)
      return notify('error', `E185: Cannot find color scheme '${arg}'`)
    case 'terminal':
      return notify('error', 'E903: No shell here, this nvim lives in your browser tab')
  }
}

const selfHost: Host = {
  ex,
  gx: (url) => (url ? openUrl(url) : notify('warn', 'No URL found under the cursor')),
}
G.__nvimHost = selfHost

/* ------------------------------------------------------------------ */
/* Our own cmdline (for when the vim engine isn't focused)              */
/* ------------------------------------------------------------------ */

function openCmdline() {
  const cm = vimCm()
  if (area.value === 'editor' && cm && current.value?.kind !== 'image') {
    view?.focus()
    Vim.handleKey(cm, ':', 'user')
    return
  }
  cmdline.active = true
  cmdline.text = ''
  nextTick(() => cmdInput.value?.focus())
}

function closeCmdline() {
  if (!cmdline.active) return
  cmdline.active = false
  refocus()
}

function runCmdline() {
  const input = cmdline.text.trim().replace(/^:+/, '')
  cmdline.active = false
  refocus()
  if (!input) return
  const m = /^([A-Za-z]+)(!?)\s*(.*)$/.exec(input)
  const name = m?.[1] ?? ''
  const match = EX_COMMANDS.find(([full, short]) => name.startsWith(short) && full.startsWith(name))
  if (!m || !match) return notify('error', `E492: Not an editor command: ${input}`)
  ex(match[0], m[3] ?? '', m[2] === '!')
}

/* ------------------------------------------------------------------ */
/* Leader / which-key                                                  */
/* ------------------------------------------------------------------ */

const leaderMap = computed<LeaderGroup>(() => ({
  desc: 'leader',
  keys: {
    ' ': { desc: 'Find Files', run: () => openPicker() },
    ',': { desc: 'Switch Buffer', run: () => openPicker('', true) },
    e: { desc: 'Explorer NeoTree', run: toggleExplorer },
    l: { desc: 'Lazy', run: () => ex('Lazy') },
    '?': { desc: 'Keymaps (help)', run: () => ex('help') },
    b: {
      desc: 'buffer',
      keys: {
        d: { desc: 'Delete Buffer', run: () => void closeBuffer() },
        o: { desc: 'Delete Other Buffers', run: closeOthers },
        n: { desc: 'Next Buffer', run: () => cycle(1) },
        p: { desc: 'Prev Buffer', run: () => cycle(-1) },
      },
    },
    f: {
      desc: 'file/find',
      keys: {
        f: { desc: 'Find Files', run: () => openPicker() },
        e: { desc: 'Explorer NeoTree', run: toggleExplorer },
        p: { desc: 'Find Projects', run: () => openPicker('projects/') },
        r: { desc: 'Open README.md', run: () => openPath(README_PATH) },
        n: {
          desc: 'New File',
          run: () => notify('error', `EACCES: permission denied, open '${ROOT_NAME}/untitled'`),
        },
      },
    },
    o: {
      desc: 'open',
      keys: {
        g: { desc: 'GitHub', run: () => openUrl(social('github').url) },
        l: { desc: 'LinkedIn', run: () => openUrl(social('linkedin').url) },
        m: { desc: 'Email', run: () => openUrl(social('email').url) },
        p: { desc: 'Project Page', run: openProjectPage },
        r: { desc: 'Site Repository', run: () => openUrl(SITE_REPO) },
      },
    },
    u: {
      desc: 'ui',
      keys: {
        b: { desc: 'Toggle Background', run: () => setBackground(!isDark.value) },
        w: {
          desc: 'Toggle Wrap',
          run: () => {
            settings.wrap = !settings.wrap
            applySettings()
          },
        },
        l: {
          desc: 'Toggle Line Numbers',
          run: () => {
            settings.numbers = settings.numbers === 'off' ? 'relative' : 'off'
            applySettings()
          },
        },
        L: {
          desc: 'Toggle Relative Number',
          run: () => {
            settings.numbers = settings.numbers === 'relative' ? 'absolute' : 'relative'
            applySettings()
          },
        },
      },
    },
    q: { desc: 'quit/session', keys: { q: { desc: 'Quit All', run: () => ex('qall') } } },
  },
}))

const leaderGroup = computed(() => {
  let node: LeaderGroup = leaderMap.value
  for (const k of leader.value ?? '') {
    const next = node.keys[k]
    if (isGroup(next)) node = next
  }
  return node
})

function startLeader(immediate = false) {
  leader.value = ''
  window.clearTimeout(whichKeyTimer)
  if (immediate) whichKeyShown.value = true
  else whichKeyTimer = window.setTimeout(() => (whichKeyShown.value = true), 300)
}

function endLeader() {
  leader.value = null
  whichKeyShown.value = false
  window.clearTimeout(whichKeyTimer)
}

function leaderKey(key: string) {
  if (key === 'Escape') return endLeader()
  if (key === 'Backspace') {
    if (!leader.value) return endLeader()
    leader.value = leader.value.slice(0, -1)
    return
  }
  if (key.length !== 1) return
  const next = leaderGroup.value.keys[key]
  if (!next) {
    endLeader()
    return
  }
  if (isGroup(next)) {
    leader.value += key
    return
  }
  endLeader()
  next.run()
}

/* ------------------------------------------------------------------ */
/* Picker                                                              */
/* ------------------------------------------------------------------ */

const pickerItems = computed<PickerItem[]>(() => {
  const files = picker.buffersOnly ? buffers.value.map((b) => b.file) : allFiles
  return files.map((file) => ({
    file,
    label: file.path,
    preview: file.kind === 'image' ? '' : docFor(file).split('\n').slice(0, 60).join('\n'),
  }))
})

function openPicker(query = '', buffersOnly = false) {
  picker.query = query
  picker.buffersOnly = buffersOnly
  picker.title = buffersOnly ? 'Buffers' : 'Files'
  picker.open = true
}

function closePicker() {
  picker.open = false
  refocus()
}

function pick(file: FsFile) {
  picker.open = false
  open(file)
}

function openProjectPage() {
  const project = current.value?.file.project
  if (!project) return notify('warn', 'Not a project buffer. Open one from projects/ first')
  router.push({ name: 'project-detail', params: { slug: project.slug } })
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

const dashItems = computed<DashItem[]>(() => [
  { key: 'f', icon: 'search', label: t('nvim.dash.find'), run: () => openPicker() },
  { key: 'e', icon: 'folder', label: t('nvim.dash.explorer'), run: focusTree },
  { key: 'r', icon: 'file', label: t('nvim.dash.readme'), run: () => openPath(README_PATH) },
  {
    key: 'p',
    icon: 'folder-open',
    label: t('nvim.dash.projects'),
    run: () => openPicker('projects/'),
  },
  { key: 'g', icon: 'github', label: 'GitHub', run: () => openUrl(social('github').url) },
  { key: 'l', icon: 'linkedin', label: 'LinkedIn', run: () => openUrl(social('linkedin').url) },
  { key: 'm', icon: 'mail', label: t('nvim.dash.mail'), run: () => openUrl(social('email').url) },
  { key: '?', icon: 'help', label: t('nvim.dash.help'), run: () => ex('help') },
  { key: 'L', icon: 'zap', label: 'Lazy', run: () => ex('Lazy') },
  { key: 'q', icon: 'power', label: t('nvim.dash.quit'), run: () => ex('qall') },
])

const PLUGINS = [
  ['lazy.nvim', 1.12],
  ['LazyVim', 2.04],
  ['tokyonight.nvim', 1.37],
  ['snacks.nvim', 3.18],
  ['neo-tree.nvim', 2.71],
  ['bufferline.nvim', 1.88],
  ['lualine.nvim', 2.46],
  ['which-key.nvim', 1.21],
  ['noice.nvim', 2.93],
  ['render-markdown.nvim', 1.64],
] as const

/* ------------------------------------------------------------------ */
/* Key routing                                                         */
/* ------------------------------------------------------------------ */

const stop = (e: Event) => {
  e.preventDefault()
  e.stopPropagation()
}

function onKeydown(e: KeyboardEvent) {
  const root = rootEl.value
  if (!root || lightboxSrc.value) return
  const active = document.activeElement
  if (active && active !== document.body && !root.contains(active)) return
  if (e.isComposing) return

  if (exited.value) {
    if (!['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) {
      stop(e)
      restart()
    }
    return
  }
  if (picker.open || cmdline.active) return
  if (lazyOpen.value) {
    if (e.key === 'q' || e.key === 'Escape') {
      stop(e)
      lazyOpen.value = false
      refocus()
    } else if (/^[IUSXCLRPD]$/.test(e.key)) {
      stop(e)
      notify('error', 'Plugins are baked into this build, the filesystem is read-only', 'lazy.nvim')
    }
    return
  }
  if ((e.target as HTMLElement).closest('.nv-vimpanel')) return

  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    stop(e)
    return ex('write')
  }
  if (e.ctrlKey && e.key === 'h' && vimIdle()) {
    stop(e)
    return focusTree()
  }
  if (e.ctrlKey && e.key === 'l' && vimIdle()) {
    stop(e)
    return focusEditor()
  }
  if (leader.value !== null) {
    stop(e)
    return leaderKey(e.key)
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return

  const inEditor = area.value === 'editor' && current.value && current.value.kind !== 'image'
  if (inEditor) {
    if (!vimIdle()) return
    if (e.key === ' ') return (stop(e), startLeader())
    if (e.key === 'H') return (stop(e), cycle(-1))
    if (e.key === 'L') return (stop(e), cycle(1))
    return
  }

  // explorer, dashboard and image buffers
  if (e.key === ' ') return (stop(e), startLeader())
  if (e.key === ':') return (stop(e), openCmdline())
  if (area.value === 'tree') {
    if (treeRef.value?.handleKey(e.key)) stop(e)
    return
  }
  if (!current.value) {
    const item = dashItems.value.find((i) => i.key === e.key)
    if (item) {
      stop(e)
      item.run()
    }
    return
  }
  if (current.value.kind === 'image') {
    if (e.key === 'H') return (stop(e), cycle(-1))
    if (e.key === 'L') return (stop(e), cycle(1))
    if (e.key === 'Enter') return (stop(e), (lightboxSrc.value = current.value.file.imageUrl!))
    if (e.key === 'q') return (stop(e), closeBuffer())
    if (/^[iaoxdscrIAOR]$/.test(e.key)) return (stop(e), blockedChange())
  }
}

/* ------------------------------------------------------------------ */
/* Mobile extra-keys row (Termux style)                                */
/* ------------------------------------------------------------------ */

function mobileKey(key: string) {
  const cm = vimCm()
  const inEditor = area.value === 'editor' && current.value && current.value.kind !== 'image' && cm
  switch (key) {
    case 'files':
      return explorerOpen.value && area.value === 'tree' ? toggleExplorer() : focusTree()
    case 'leader':
      return leader.value === null ? startLeader(true) : endLeader()
    case 'esc':
      if (leader.value !== null) return endLeader()
      if (inEditor) Vim.handleKey(cm, '<Esc>', 'user')
      return
    case 'find':
      return openPicker()
    case ':':
      return openCmdline()
    default:
      if (inEditor) {
        if (key === 'i') view?.focus()
        for (const ch of key) Vim.handleKey(cm, ch, 'user')
      } else if (key === 'i' && current.value?.kind === 'image') blockedChange()
  }
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

const onResize = () => (narrow.value = window.innerWidth < 768)
const tick = () =>
  (clock.value = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }))
let clockTimer = 0

onMounted(() => {
  view = new EditorView({ parent: editorEl.value!, state: EditorState.create({ doc: '' }) })
  window.addEventListener('keydown', onKeydown, true)
  window.addEventListener('resize', onResize)
  tick()
  clockTimer = window.setInterval(tick, 15_000)
  startup.value = (performance.now() - t0).toFixed(2)
  // don't steal focus from a keyboard user tabbing through the header
  if (!isTouch) focusRoot()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('resize', onResize)
  window.clearInterval(clockTimer)
  window.clearTimeout(whichKeyTimer)
  view?.destroy()
  if (G.__nvimHost === selfHost) G.__nvimHost = null
})

// README is generated from translations: follow the language unless it was edited
watch(locale, () => {
  const buf = buffers.value.find((b) => b.path === README_PATH)
  if (!buf || buf.modified) return
  const doc = buildReadme(t)
  originals.set(buf.path, doc)
  const fresh = createState(buf, doc)
  states.set(buf.path, fresh)
  if (currentPath.value === buf.path) {
    view!.setState(fresh)
    attachVim()
    applySettings()
  }
})

watch(narrow, (n) => {
  if (n) explorerOpen.value = false
})

/* ------------------------------------------------------------------ */
/* View helpers                                                        */
/* ------------------------------------------------------------------ */

const MODE_LABEL: Record<Mode, string> = {
  normal: 'NORMAL',
  insert: 'INSERT',
  visual: 'VISUAL',
  'v-line': 'V-LINE',
  'v-block': 'V-BLOCK',
  replace: 'REPLACE',
  command: 'COMMAND',
}
const shownMode = computed<Mode>(() => (cmdline.active ? 'command' : mode.value))
const modeClass = computed(() => {
  const m = shownMode.value
  return m.startsWith('v') ? 'visual' : m
})

const title = computed(() => `nvim ${current.value ? current.value.path : ''}`.trim())

function onVimPanelFocus(inside: boolean) {
  if (inside) mode.value = 'command'
  else if (mode.value === 'command') mode.value = 'normal'
}
</script>

<template>
  <div
    ref="rootEl"
    class="nvim"
    :class="{ narrow, touch: isTouch, 'explorer-open': explorerOpen }"
    tabindex="-1"
    @mousedown.self="focusEditor"
  >
    <!-- terminal window chrome -->
    <div class="nv-titlebar">
      <span class="dots" aria-hidden="true"><i /><i /><i /></span>
      <span class="nv-title">{{ title }}</span>
      <span class="nv-title-hint">
        <kbd>space</kbd> {{ t('nvim.hintLeader') }} · <kbd>:help</kbd>
      </span>
    </div>

    <!-- bufferline (with neo-tree offset) -->
    <div class="nv-tabline">
      <div v-if="explorerOpen && !narrow" class="nv-tab-offset">File Explorer</div>
      <div class="nv-tabs" role="tablist">
        <button
          v-for="b in buffers"
          :key="b.path"
          type="button"
          role="tab"
          class="nv-tab"
          :class="{ active: b.path === currentPath, modified: b.modified }"
          :aria-selected="b.path === currentPath"
          @click="show(b.path)"
        >
          <AppIcon :name="b.kind === 'image' ? 'image' : 'file'" :size="13" class="ico" />
          <span class="name">{{ b.name }}</span>
          <span
            class="close"
            role="button"
            :aria-label="`Close ${b.name}`"
            @click.stop="closeBuffer(b.path)"
          >
            <span class="dot">●</span>
            <AppIcon name="x" :size="12" class="x" />
          </span>
        </button>
      </div>
    </div>

    <div class="nv-main">
      <Transition name="nv-drawer">
        <NvimTree
          v-if="explorerOpen"
          ref="treeRef"
          :active-path="currentPath"
          :focused="area === 'tree'"
          @open="open"
          @focus="area = 'tree'"
          @close="((explorerOpen = false), focusEditor())"
          @denied="
            (a, p) =>
              notify(
                'error',
                `EACCES: permission denied${p ? `, '${ROOT_NAME}/${p}'` : ''}`,
                'neo-tree',
              )
          "
        />
      </Transition>
      <div v-if="explorerOpen && narrow" class="nv-scrim" @click="explorerOpen = false" />

      <section
        class="nv-body"
        @mousedown="area !== 'editor' && current && current.kind !== 'image' && (area = 'editor')"
      >
        <NvimDashboard
          v-if="!current"
          :items="dashItems"
          :startup="startup"
          :plugins="PLUGINS.length"
          @mousedown="area = 'dashboard'"
        />

        <div v-show="current && current.kind !== 'image'" ref="editorEl" class="nv-editor" />

        <div v-if="current?.kind === 'image'" class="nv-image" @mousedown="area = 'editor'">
          <button type="button" class="nv-image-btn" @click="lightboxSrc = current.file.imageUrl!">
            <img :src="current.file.imageUrl" :alt="current.name" />
          </button>
          <p class="nv-image-meta">
            {{ current.path }} · <kbd>Enter</kbd> {{ t('nvim.fullscreen') }}
          </p>
        </div>

        <button
          v-if="current?.kind === 'project'"
          type="button"
          class="nv-float-action"
          @click="openProjectPage"
        >
          <AppIcon name="external" :size="13" /> {{ t('nvim.viewPage') }}
        </button>
      </section>
    </div>

    <!-- lualine -->
    <div class="nv-statusline" :class="`mode-${modeClass}`">
      <span class="sl-a">{{ MODE_LABEL[shownMode] }}</span>
      <span class="sl-b"><AppIcon name="branch" :size="12" /> main</span>
      <span class="sl-c">
        <template v-if="current">
          <span class="fname">{{ current.path }}</span>
          <span v-if="current.modified" class="flag mod">[+]</span>
          <AppIcon v-if="current.kind !== 'readme'" name="lock" :size="11" class="flag ro" />
        </template>
        <span v-else class="fname muted">{{ area === 'tree' ? 'neo-tree' : 'dashboard' }}</span>
      </span>
      <span class="sl-x">{{ current ? filetype(current.kind) : '' }}</span>
      <span class="sl-y" v-if="current && current.kind !== 'image'">{{ progress }}</span>
      <span class="sl-y loc" v-if="current && current.kind !== 'image'"
        >{{ pos.line }}:{{ pos.col }}</span
      >
      <span class="sl-z">{{ clock }}</span>
    </div>

    <!-- cmdline: vim's own ex prompt mounts into .nv-vimpanel -->
    <div class="nv-cmdline">
      <div
        ref="vimPanelEl"
        class="nv-vimpanel"
        @focusin="onVimPanelFocus(true)"
        @focusout="onVimPanelFocus(false)"
      />
      <form v-if="cmdline.active" class="nv-own-cmd" @submit.prevent="runCmdline">
        <span>:</span>
        <input
          ref="cmdInput"
          v-model="cmdline.text"
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          @keydown.esc.prevent="closeCmdline"
          @blur="closeCmdline"
        />
      </form>
    </div>

    <!-- Termux-style extra keys for touch screens -->
    <div v-if="isTouch || narrow" class="nv-extra-keys">
      <button type="button" @pointerdown.prevent @click="mobileKey('files')">
        <AppIcon name="folder" :size="15" />
      </button>
      <button type="button" @pointerdown.prevent @click="mobileKey('find')">
        <AppIcon name="search" :size="15" />
      </button>
      <button
        type="button"
        :class="{ on: leader !== null }"
        @pointerdown.prevent
        @click="mobileKey('leader')"
      >
        SPC
      </button>
      <button type="button" @pointerdown.prevent @click="mobileKey('esc')">ESC</button>
      <button type="button" @pointerdown.prevent @click="mobileKey('i')">i</button>
      <button type="button" @pointerdown.prevent @click="mobileKey('u')">u</button>
      <button type="button" @pointerdown.prevent @click="mobileKey(':')">:</button>
      <button type="button" @pointerdown.prevent @click="mobileKey('gx')">gx</button>
    </div>

    <!-- floating things -->
    <TransitionGroup name="nv-note" tag="div" class="nv-notes" aria-live="polite">
      <div v-for="n in notes" :key="n.id" class="nv-note" :class="n.level" @click="dismiss(n.id)">
        <div class="nv-note-title">{{ n.title }}</div>
        <div class="nv-note-msg">{{ n.msg }}</div>
      </div>
    </TransitionGroup>

    <Transition name="nv-pop">
      <NvimWhichKey
        v-if="whichKeyShown && leader !== null"
        :group="leaderGroup"
        :prefix="leader"
        @pick="leaderKey"
        @close="endLeader"
      />
    </Transition>

    <Transition name="nv-fade">
      <NvimPicker
        v-if="picker.open"
        :title="picker.title"
        :items="pickerItems"
        :initial-query="picker.query"
        :show-preview="!narrow"
        @pick="pick"
        @close="closePicker"
      />
    </Transition>

    <Transition name="nv-fade">
      <div
        v-if="lazyOpen"
        class="nv-float-backdrop"
        @mousedown.self="((lazyOpen = false), refocus())"
      >
        <div class="nv-lazy nv-box" role="dialog" aria-label="lazy.nvim">
          <span class="nv-box-title">lazy.nvim</span>
          <div class="nv-lazy-actions">
            <span
              v-for="a in [
                'Install (I)',
                'Update (U)',
                'Sync (S)',
                'Clean (X)',
                'Check (C)',
                'Log (L)',
                'Profile (P)',
              ]"
              :key="a"
              >{{ a }}</span
            >
          </div>
          <p class="nv-lazy-total">
            Total: <b>{{ PLUGINS.length }}</b> plugins
          </p>
          <p class="nv-lazy-head">Loaded ({{ PLUGINS.length }})</p>
          <ul>
            <li v-for="[name, ms] in PLUGINS" :key="name">
              <span class="ok">●</span> {{ name }} <span class="ms">{{ ms }}ms</span>
            </li>
          </ul>
          <button type="button" class="nv-lazy-close" @click="((lazyOpen = false), refocus())">
            <kbd>q</kbd> close
          </button>
        </div>
      </div>
    </Transition>

    <Transition name="nv-fade">
      <div v-if="exited" class="nv-exited" @click="restart">
        <p>[Process exited 0]</p>
        <p class="blink">{{ t('nvim.restart') }}</p>
      </div>
    </Transition>

    <ImageLightbox
      :src="lightboxSrc"
      :alt="current?.name ?? ''"
      @close="((lightboxSrc = null), focusRoot())"
    />
  </div>
</template>
