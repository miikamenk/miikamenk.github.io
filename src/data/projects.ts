import { marked } from 'marked'
import DOMPurify from 'dompurify'

export interface Project {
  /** file name, e.g. `vim-setup.md` */
  file: string
  slug: string
  title: string
  thumbnail: string
  date: string
  /** raw markdown including frontmatter (what the editor shows) */
  raw: string
  /** sanitized html of the body (what the project page shows) */
  html: string
}

export interface ImageFile {
  name: string
  url: string
}

const rawFiles = import.meta.glob('../projects/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

const imageModules = import.meta.glob('../projects/images/*', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const basename = (path: string) => path.split('/').pop() ?? path

/** Minimal `key: value` frontmatter parser, enough for these project files. */
function parseFrontmatter(raw: string): { data: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw)
  if (!match) return { data: {}, body: raw }
  const data: Record<string, string> = {}
  for (const line of match[1]!.split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx === -1) continue
    const key = line.slice(0, idx).trim()
    const value = line
      .slice(idx + 1)
      .trim()
      .replace(/^['"]|['"]$/g, '')
    if (key) data[key] = value
  }
  return { data, body: raw.slice(match[0].length) }
}

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')

export const images: ImageFile[] = Object.entries(imageModules)
  .map(([path, url]) => ({ name: basename(path), url }))
  .sort((a, b) => a.name.localeCompare(b.name))

const imageUrl = (name: string) => images.find((img) => img.name === basename(name))?.url ?? ''

export const projects: Project[] = Object.entries(rawFiles)
  .map(([path, raw]) => {
    const { data, body } = parseFrontmatter(raw)
    const title = data.title ?? data.name ?? 'Untitled'
    return {
      file: basename(path),
      slug: slugify(title),
      title,
      thumbnail: data.thumbnail ? imageUrl(data.thumbnail) : '',
      date: data.uploadDate ?? data.date ?? '',
      raw,
      html: DOMPurify.sanitize(marked.parse(body, { async: false }) as string),
    }
  })
  .sort((a, b) => a.file.localeCompare(b.file))

export const findProject = (slug: string) => projects.find((p) => p.slug === slug)

export const projectTime = (p: Project) => new Date(p.date).getTime() || 0
