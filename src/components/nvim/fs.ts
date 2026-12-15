import { images, projects, type Project } from '@/data/projects'
import { socials } from '@/data/socials'

export type FileKind = 'readme' | 'project' | 'image' | 'help'

export interface FsFile {
  type: 'file'
  path: string
  name: string
  kind: FileKind
  project?: Project
  imageUrl?: string
}

export interface FsDir {
  type: 'dir'
  path: string
  name: string
  children: FsNode[]
}

export type FsNode = FsFile | FsDir

export const ROOT_NAME = '~/miikamenk'

const projectFiles: FsFile[] = projects.map((p) => ({
  type: 'file',
  path: `projects/${p.file}`,
  name: p.file,
  kind: 'project',
  project: p,
}))

const imageFiles: FsFile[] = images.map((img) => ({
  type: 'file',
  path: `projects/images/${img.name}`,
  name: img.name,
  kind: 'image',
  imageUrl: img.url,
}))

export const README_PATH = 'README.md'
export const HELP_PATH = 'help.txt'

export const tree: FsDir = {
  type: 'dir',
  path: '',
  name: ROOT_NAME,
  children: [
    {
      type: 'dir',
      path: 'projects',
      name: 'projects',
      children: [
        { type: 'dir', path: 'projects/images', name: 'images', children: imageFiles },
        ...projectFiles,
      ],
    },
    { type: 'file', path: README_PATH, name: README_PATH, kind: 'readme' },
  ],
}

const helpFile: FsFile = { type: 'file', path: HELP_PATH, name: HELP_PATH, kind: 'help' }

/** Every openable file, in explorer order (help is hidden from the tree, like :help). */
export const allFiles: FsFile[] = [...imageFiles, ...projectFiles, tree.children[1] as FsFile]

export function findFile(query: string): FsFile | undefined {
  const q = query.replace(/^~\/miikamenk\/?/, '').replace(/^\.\//, '')
  if (q === HELP_PATH) return helpFile
  return (
    allFiles.find((f) => f.path === q) ??
    allFiles.find((f) => f.name === q) ??
    allFiles.find((f) => f.path.endsWith(q))
  )
}

type T = (key: string) => string

/** README.md in the current language. Socials live here as real links (gx / tap to open). */
export function buildReadme(t: T): string {
  const skill = (key: string) => {
    const text = t(`intro.skills.${key}`)
    const idx = text.search(/[:：]/)
    if (idx === -1) return `- ${text}`
    return `- **${text.slice(0, idx).trim()}:** ${text.slice(idx + 1).trim()}`
  }
  const links = socials.map((s) => `- ${s.label.padEnd(9)} [${s.handle}](${s.url})`).join('\n')

  return `# ${t('intro.title')}

> ${t('intro.subtitle')}

${t('intro.intro')}

${t('intro.hobbiesIntro')}

${skill('hardware')}
${skill('opensource')}
${skill('tooling')}

## ${t('intro.findMe')}

${links}

<!-- ${t('intro.tipLinks')} -->
<!-- ${t('intro.tipSave')} -->
`
}

export const HELP_TEXT = `*help.txt*          miikamenk.github.io                  Last change: 2026

                      NVIM IN THE BROWSER - CHEATSHEET

This is a LazyVim-style Neovim recreation. The vim engine is real: counts,
operators, text objects, registers, marks, macros, visual mode, search and
substitute all work. The filesystem is read-only, so nothing can be saved.

==============================================================================
1. Leader keys                                                  *leader*

The leader key is <Space>. Press it and wait to see every mapping.

  <leader><space>   Find files            <leader>e     Toggle explorer
  <leader>ff        Find files            <leader>fe    Toggle explorer
  <leader>,         Switch buffer         <leader>bd    Delete buffer
  <leader>bo        Delete other buffers  <leader>l     Lazy
  <leader>og        Open GitHub           <leader>ol    Open LinkedIn
  <leader>om        Send me an email      <leader>op    Open project page
  <leader>ub        Toggle background     <leader>uw    Toggle wrap
  <leader>ul        Toggle line numbers   <leader>uL    Toggle relative nr
  <leader>qq        Quit all              <leader>?     This help

==============================================================================
2. Buffers & windows                                            *buffers*

  <S-h> / <S-l>     Previous / next buffer
  <C-h> / <C-l>     Focus explorer / editor
  gx                Open the link under the cursor
  <C-s>             Save (spoiler: permission denied)

==============================================================================
3. Explorer (neo-tree)                                          *neo-tree*

  j / k             Move                  <CR> / l / o   Open / expand
  h                 Collapse              q              Close
  a d r m c         Try it and find out

==============================================================================
4. Ex commands                                                  *ex*

  :w  :wq  :x       Write (the disk is read-only)
  :q  :q!  :qa      Close buffer / discard changes / quit everything
  :e {file}         Edit a file, e.g. :e README.md
  :bn  :bp  :bd     Next / previous / delete buffer
  :Neotree          Toggle the explorer
  :Lazy             Plugin manager
  :colorscheme      tokyonight-night or tokyonight-day
  :s/foo/bar/g      Substitute (in README.md, the only modifiable file)

 vim:tw=78:ts=8:ft=help:norl:
`
