export interface Social {
  id: 'github' | 'linkedin' | 'email'
  label: string
  handle: string
  url: string
}

/*
 * Scraper protection for the email address: it never appears in the source, the built
 * bundle or the initial DOM. It's stored reversed + base64 encoded and split into pieces,
 * and only decoded on demand, i.e. after a person clicks / opens something.
 */
const EMAIL_PARTS = ['bW9jLmtj', 'dWRAa25l', 'bWFraWlt']

export function email(): string {
  return [...atob(EMAIL_PARTS.join(''))].reverse().join('')
}

export const socials: Social[] = [
  {
    id: 'github',
    label: 'GitHub',
    handle: 'miikamenk',
    url: 'https://github.com/miikamenk',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'miika-ritokangas',
    url: 'https://www.linkedin.com/in/miika-ritokangas/',
  },
  {
    id: 'email',
    label: 'Email',
    // getters: decoded only when actually read
    get handle() {
      return email()
    },
    get url() {
      return `mailto:${email()}`
    },
  },
]

export const social = (id: Social['id']) => socials.find((s) => s.id === id)!

export const SITE_REPO = 'https://github.com/miikamenk/miikamenk.github.io'
