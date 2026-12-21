import type { ActivityType, DealPriority, DealStatus, UserRole } from '../types/crm'
import type { CrmStoreSnapshot } from '../hooks/useCrmStore'
import { getActivityUrgency } from '../utils/crmMetrics'
import { calendarDay, DAY_MS } from '../utils/crmDates'

export type VisibleDeal = CrmStoreSnapshot['deals'][number]
export type VisiblePipeline = CrmStoreSnapshot['pipelines'][number]
export type VisibleActivity = CrmStoreSnapshot['activities'][number]
export type VisibleRep = CrmStoreSnapshot['reps'][number]
export type DirectorySelection = { kind: 'company' | 'contact'; id: string }
export type ViewId = 'dashboard' | 'pipeline' | 'activities' | 'directory' | 'reports' | 'settings'

export const viewTitles: Record<ViewId, string> = {
  dashboard: 'Dashboard',
  pipeline: 'Funil de Vendas',
  activities: 'Atividades',
  directory: 'Empresas & Contatos',
  reports: 'Relatórios & Metas',
  settings: 'Configurações',
}

export const roles: Record<UserRole, string> = { admin: 'Admin', manager: 'Gestor', rep: 'Vendedor' }
export const priorities: Record<DealPriority, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: 'Crítica' }
export const statuses: Record<DealStatus, string> = { open: 'Aberto', won: 'Ganho', lost: 'Perdido' }
export const activityTypes: Record<ActivityType, string> = {
  ligacao: 'Ligação', reuniao: 'Reunião', email: 'E-mail', proposta: 'Proposta', whatsapp: 'WhatsApp', demo: 'Demonstração',
}
export const urgencyLabels = { overdue: 'Atrasada', today: 'Hoje', upcoming: 'Futura', done: 'Concluída', none: 'Sem atividade' }
export const numberBR = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)?.[0] ?? '' : '')).toLocaleUpperCase('pt-BR')
}

export function searchKey(value: string): string {
  return value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim()
}

export function byActivityDate(a: VisibleActivity, b: VisibleActivity): number {
  return calendarDay(a.dueDate).localeCompare(calendarDay(b.dueDate)) || (a.dueTime ?? '').localeCompare(b.dueTime ?? '')
}

export function isDue(activity: VisibleActivity, now: Date): boolean {
  const urgency = getActivityUrgency(activity, now)
  return urgency === 'overdue' || urgency === 'today'
}

export function closedStageDays(deal: VisibleDeal): number {
  const end = Date.parse(deal.closedAt ?? '')
  const start = Date.parse(deal.stageEnteredAt)
  return Number.isFinite(end - start) ? Math.max(0, Math.floor((end - start) / DAY_MS)) : 0
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
}

export function labelOptions<T extends string>(labels: Record<T, string>): [T, string][] {
  return Object.entries(labels) as [T, string][]
}
