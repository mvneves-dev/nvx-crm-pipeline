import type { Activity, Deal, DealProductItem, Pipeline, PipelineStage, SalesRep, TimelineEvent } from '../types/crm'
import { calendarDay, DAY_MS, isCalendarDate, localDate } from './crmDates'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })
const shortDate = new Intl.DateTimeFormat('pt-BR')

export function formatBRL(value: number): string {
  return brl.format(value)
}

export function formatDateBR(iso: string): string {
  if (isCalendarDate(iso)) return iso.split('-').reverse().join('/')
  const date = new Date(iso)
  return Number.isFinite(date.getTime()) ? shortDate.format(date) : '—'
}

export function formatPercent(value: number): string {
  return percentage.format(value / 100)
}

export function generateId(prefix: string): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  const suffix = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${prefix}-${suffix}`
}

export interface DealValues {
  totalValue: number
  mrrValue: number
  oneTimeValue: number
}

type MetricDeal = Omit<Deal, 'items' | 'tags'> & { readonly items: readonly DealProductItem[] }
type MetricPipeline = Omit<Pipeline, 'stages'> & { readonly stages: readonly PipelineStage[] }

export function calculateDealValues(deal: MetricDeal): DealValues {
  let recurringCents = 0
  let oneTimeCents = 0

  for (const item of deal.items) {
    const cents = Math.round(item.unitPrice * 100 * item.quantity * (1 - item.discountPercent / 100) + 1e-8)
    if (item.billingType === 'recorrente') recurringCents += cents
    else oneTimeCents += cents
  }

  return {
    totalValue: (recurringCents + oneTimeCents) / 100,
    mrrValue: recurringCents / 100,
    oneTimeValue: oneTimeCents / 100,
  }
}

function dealProbability(deal: MetricDeal, pipelines: readonly MetricPipeline[]): number {
  if (deal.status === 'lost') return 0
  if (deal.status === 'won') return 100
  const pipeline = pipelines.find(candidate => candidate.id === deal.pipelineId)
  return pipeline?.stages.find(stage => stage.id === deal.stageId)?.probability ?? 0
}

export function calculateWeightedValue(deal: MetricDeal, pipelines: readonly MetricPipeline[]): number {
  return calculateDealValues(deal).totalValue * (dealProbability(deal, pipelines) / 100)
}

export function getDealRottingInfo(deal: MetricDeal, pipelines: readonly MetricPipeline[], now = new Date()) {
  const empty = { daysInStage: 0, limitDays: 0, isRotting: false, daysOverdue: 0 }
  if (deal.status !== 'open') return empty

  const stage = pipelines.find(pipeline => pipeline.id === deal.pipelineId)
    ?.stages.find(candidate => candidate.id === deal.stageId)
  const elapsed = now.getTime() - Date.parse(deal.stageEnteredAt)
  if (!stage || !Number.isFinite(elapsed)) return empty

  const daysInStage = Math.max(0, Math.floor(elapsed / DAY_MS))
  const limitDays = stage.rottingDays
  const daysOverdue = Math.max(0, daysInStage - limitDays)
  return { daysInStage, limitDays, isRotting: daysOverdue > 0, daysOverdue }
}

export type ActivityUrgency = 'done' | 'overdue' | 'today' | 'upcoming'

export function getActivityUrgency(activity: Activity, now = new Date()): ActivityUrgency {
  if (activity.done) return 'done'
  const today = localDate(now)
  const due = calendarDay(activity.dueDate)
  if (due < today) return 'overdue'
  return due === today ? 'today' : 'upcoming'
}

function addDealValues(total: DealValues, deal: MetricDeal): DealValues {
  const values = calculateDealValues(deal)
  return {
    totalValue: Math.round((total.totalValue + values.totalValue) * 100) / 100,
    mrrValue: Math.round((total.mrrValue + values.mrrValue) * 100) / 100,
    oneTimeValue: Math.round((total.oneTimeValue + values.oneTimeValue) * 100) / 100,
  }
}

function tallyValues(deals: readonly MetricDeal[]): DealValues {
  return deals.reduce(addDealValues, { totalValue: 0, mrrValue: 0, oneTimeValue: 0 })
}

function tallyWeightedValues(deals: readonly MetricDeal[], pipelines: readonly MetricPipeline[]): DealValues {
  let mrrValue = 0
  let oneTimeValue = 0
  for (const deal of deals) {
    const weight = dealProbability(deal, pipelines) / 100
    const values = calculateDealValues(deal)
    mrrValue += values.mrrValue * weight
    oneTimeValue += values.oneTimeValue * weight
  }
  return { totalValue: mrrValue + oneTimeValue, mrrValue, oneTimeValue }
}

function percent(count: number, total: number): number {
  return total === 0 ? 0 : count / total * 100
}

function stageVisits(deals: readonly MetricDeal[], pipelineId: string, timeline: readonly TimelineEvent[]) {
  const visits = new Map(deals.map(deal => [deal.id, [] as string[]]))
  let hasHistory = false
  const record = (stages: string[], position: TimelineEvent['toStage']) => {
    if (position?.pipelineId === pipelineId && stages.at(-1) !== position.stageId) {
      stages.push(position.stageId)
    }
  }

  // Preserve insertion order for events recorded in the same millisecond.
  const orderedEvents = [...timeline].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  for (const event of orderedEvents) {
    const stages = visits.get(event.dealId)
    if (!stages) continue
    if (event.fromStage?.pipelineId === pipelineId || event.toStage?.pipelineId === pipelineId) {
      hasHistory = true
    }
    record(stages, event.fromStage)
    record(stages, event.toStage)
  }
  for (const deal of deals) {
    const stages = visits.get(deal.id)
    if (stages) record(stages, deal)
  }
  return { visits, hasHistory }
}

export function calculatePipelineSummary(
  deals: readonly MetricDeal[],
  pipeline: MetricPipeline,
  timeline: readonly TimelineEvent[] = [],
) {
  const pipelineDeals = deals.filter(deal => deal.pipelineId === pipeline.id)
  const open = pipelineDeals.filter(deal => deal.status === 'open')
  const won = pipelineDeals.filter(deal => deal.status === 'won')
  const lostCount = pipelineDeals.filter(deal => deal.status === 'lost').length
  const cycles = won.flatMap(deal => {
    if (!deal.closedAt) return []
    const days = (Date.parse(deal.closedAt) - Date.parse(deal.createdAt)) / DAY_MS
    return Number.isFinite(days) && days >= 0 ? [days] : []
  })

  const orderedStages = [...pipeline.stages].sort((a, b) => a.order - b.order)
  const { visits, hasHistory } = stageVisits(deals, pipeline.id, timeline)
  const dealValues = new Map(deals.map(deal => [deal.id, calculateDealValues(deal).totalValue]))
  const stageTotals = orderedStages.map((stage, index) => {
    const current = open.filter(deal => deal.stageId === stage.id)
    const next = orderedStages[index + 1]
    const reached = [...visits].filter(([, path]) => path.includes(stage.id))
    const advanced = next
      ? reached.filter(([, path]) => path.includes(next.id, path.indexOf(stage.id) + 1))
      : []
    const weighted = tallyWeightedValues(current, [pipeline])
    return {
      stageId: stage.id,
      stageName: stage.name,
      openCount: current.length,
      ...tallyValues(current),
      weightedValue: weighted.totalValue,
      weightedMrrValue: weighted.mrrValue,
      weightedOneTimeValue: weighted.oneTimeValue,
      nextStageId: next?.id ?? null,
      reachedCount: reached.length,
      advancedCount: advanced.length,
      advancedValue: advanced.reduce((sum, [id]) => sum + (dealValues.get(id) ?? 0), 0),
      conversionRate: next && reached.length && hasHistory ? percent(advanced.length, reached.length) : null,
    }
  })

  const openValues = tallyValues(open)
  const weighted = tallyWeightedValues(open, [pipeline])
  return {
    stageTotals,
    openCount: open.length,
    wonCount: won.length,
    lostCount,
    totalOpen: openValues.totalValue,
    openMrrValue: openValues.mrrValue,
    openOneTimeValue: openValues.oneTimeValue,
    totalWeighted: weighted.totalValue,
    weightedMrrValue: weighted.mrrValue,
    weightedOneTimeValue: weighted.oneTimeValue,
    winRate: percent(won.length, won.length + lostCount),
    avgSalesCycleDays: cycles.length ? cycles.reduce((sum, cycle) => sum + cycle, 0) / cycles.length : 0,
  }
}

export function calculateRepPerformance(
  rep: SalesRep,
  deals: readonly MetricDeal[],
  pipelines: readonly MetricPipeline[],
  now = new Date(),
) {
  const owned = deals.filter(deal => deal.ownerId === rep.id)
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const won = owned.filter(deal => deal.status === 'won')
  const wonThisMonth = won.filter(deal => {
    const closed = Date.parse(deal.closedAt ?? '')
    return closed >= monthStart && closed <= now.getTime()
  })
  const open = owned.filter(deal => deal.status === 'open')
  const sold = tallyValues(wonThisMonth)
  const openValues = tallyValues(open)
  const weighted = tallyWeightedValues(open, pipelines)
  return {
    soldThisMonth: sold.totalValue,
    soldMrrValue: sold.mrrValue,
    soldOneTimeValue: sold.oneTimeValue,
    openPipeline: openValues.totalValue,
    openMrrValue: openValues.mrrValue,
    openOneTimeValue: openValues.oneTimeValue,
    weightedPipeline: weighted.totalValue,
    weightedMrrValue: weighted.mrrValue,
    weightedOneTimeValue: weighted.oneTimeValue,
    quotaAttainment: percent(sold.totalValue, rep.monthlyQuota),
    estimatedCommission: Math.round(sold.totalValue * rep.commissionRate) / 100,
    winRate: percent(won.length, owned.filter(deal => deal.status !== 'open').length),
  }
}
