import type { FsFile } from './fs'

export interface LeaderAction {
  desc: string
  run: () => void
}
export interface LeaderGroup {
  desc: string
  keys: Record<string, LeaderNode>
}
export type LeaderNode = LeaderAction | LeaderGroup

export const isGroup = (n: LeaderNode | undefined): n is LeaderGroup => !!n && 'keys' in n

export interface DashItem {
  key: string
  icon: string
  label: string
  run: () => void
}

export interface PickerItem {
  file: FsFile
  label: string
  preview: string
}

export type NotifyLevel = 'error' | 'warn' | 'info'

export interface Notification {
  id: number
  level: NotifyLevel
  title: string
  msg: string
}
