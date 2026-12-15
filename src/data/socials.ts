export interface Social {
  id: 'github' | 'linkedin' | 'email'
  label: string
  handle: string
  url: string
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
    handle: 'miikamenk@duck.com',
    url: 'mailto:miikamenk@duck.com',
  },
]

export const social = (id: Social['id']) => socials.find((s) => s.id === id)!

export const SITE_REPO = 'https://github.com/miikamenk/miikamenk.github.io'
