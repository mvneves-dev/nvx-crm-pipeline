import type {
  Activity, Company, Contact, CrmState, Deal, DealProductItem, Pipeline,
  PipelineStage, ProductCatalogItem, SalesRep, StagePosition, TimelineEvent, UserRole,
} from '../types/crm'
import { isCalendarDate, isTimestamp } from '../utils/crmDates'

type RecordValue = Record<string, unknown>

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function requiredText(...values: unknown[]): boolean {
  return values.every(isText)
}

function optional(record: RecordValue, key: string, check: (value: unknown) => boolean): boolean {
  return !(key in record) || check(record[key])
}

const strings = (value: unknown): value is string => typeof value === 'string'
const isDate = (value: unknown) => isCalendarDate(value) || isTimestamp(value)
const isTime = (value: unknown) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)

function isList<T>(value: unknown, check: (entry: unknown) => entry is T): value is T[] {
  if (!Array.isArray(value)) return false
  return Array.from(value, check).every(Boolean)
}

function oneOf<T extends string>(value: unknown, choices: readonly T[]): value is T {
  return choices.some(choice => choice === value)
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function percent(value: unknown): boolean {
  return nonnegative(value) && value <= 100
}

function integer(value: unknown, min: number): boolean {
  return nonnegative(value) && Number.isSafeInteger(value) && value >= min
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}

function distinctIds(entries: { id: string }[]): boolean {
  return unique(entries.map(entry => entry.id))
}

export function isUserRole(value: unknown): value is UserRole {
  return oneOf(value, ['admin', 'manager', 'rep'])
}

function isBillingType(value: unknown): boolean {
  return oneOf(value, ['recorrente', 'pontual'])
}

function isSalesRep(value: unknown): value is SalesRep {
  return isRecord(value)
    && requiredText(value.id, value.name, value.email, value.roleTitle, value.avatarColor)
    && nonnegative(value.monthlyQuota) && percent(value.commissionRate) && typeof value.active === 'boolean'
}

function isStage(value: unknown): value is PipelineStage {
  return isRecord(value) && requiredText(value.id, value.name, value.color)
    && percent(value.probability) && integer(value.rottingDays, 0) && integer(value.order, 0)
}

function isPipeline(value: unknown): value is Pipeline {
  return isRecord(value) && requiredText(value.id, value.name) && strings(value.description)
    && isList(value.stages, isStage) && value.stages.length > 0 && distinctIds(value.stages)
    && unique(value.stages.map(stage => String(stage.order)))
}

function isCompany(value: unknown): value is Company {
  return isRecord(value) && requiredText(value.id, value.name, value.segment, value.city, value.ownerId)
    && oneOf(value.size, ['PME', 'Mid-Market', 'Enterprise'])
    && optional(value, 'cnpj', strings) && optional(value, 'website', strings) && isTimestamp(value.createdAt)
}

function isContact(value: unknown): value is Contact {
  return isRecord(value)
    && requiredText(value.id, value.name, value.role, value.email, value.phone, value.companyId, value.ownerId)
    && oneOf(value.source, ['Inbound', 'Outbound', 'Indicação', 'Parceiro', 'Evento'])
    && isTimestamp(value.createdAt)
}

function isDealProduct(value: unknown): value is DealProductItem {
  return isRecord(value) && requiredText(value.id, value.name) && isBillingType(value.billingType)
    && integer(value.quantity, 1) && nonnegative(value.unitPrice) && percent(value.discountPercent)
    && typeof value.quantity === 'number'
    && value.unitPrice * value.quantity * 100 <= Number.MAX_SAFE_INTEGER
}

function isDeal(value: unknown): value is Deal {
  if (!isRecord(value)
    || !requiredText(value.id, value.title, value.pipelineId, value.stageId, value.companyId, value.contactId, value.ownerId)
    || !oneOf(value.status, ['open', 'won', 'lost'])
    || !oneOf(value.priority, ['baixa', 'media', 'alta', 'critica'])
    || !isList(value.items, isDealProduct) || !distinctIds(value.items)
    || !isList(value.tags, isText) || !optional(value, 'notes', strings)
    || !isDate(value.expectedCloseDate) || !isTimestamp(value.createdAt) || !isTimestamp(value.stageEnteredAt)
    || Date.parse(value.stageEnteredAt) < Date.parse(value.createdAt)) return false

  if (value.status === 'open') return !('closedAt' in value) && !('lossReason' in value)
  if (!isTimestamp(value.closedAt) || Date.parse(value.closedAt) < Date.parse(value.stageEnteredAt)) return false
  return value.status === 'lost' ? isText(value.lossReason) : !('lossReason' in value)
}

function isActivity(value: unknown): value is Activity {
  if (!isRecord(value) || !requiredText(value.id, value.ownerId, value.title)
    || !oneOf(value.type, ['ligacao', 'reuniao', 'email', 'proposta', 'whatsapp', 'demo'])
    || !optional(value, 'dealId', isText) || !optional(value, 'companyId', isText)
    || !optional(value, 'contactId', isText) || !optional(value, 'dueTime', isTime)
    || !optional(value, 'notes', strings) || !isDate(value.dueDate)) return false

  if (value.done === true) return optional(value, 'completedAt', isTimestamp)
  return value.done === false && !('completedAt' in value)
}

function isStagePosition(value: unknown): value is StagePosition {
  return isRecord(value) && requiredText(value.pipelineId, value.stageId)
}

function isTimelineEvent(value: unknown): value is TimelineEvent {
  return isRecord(value) && requiredText(value.id, value.dealId, value.authorId, value.message)
    && oneOf(value.kind, ['note', 'stage_change', 'status_change', 'activity_done', 'created'])
    && isTimestamp(value.createdAt) && optional(value, 'fromStage', isStagePosition)
    && optional(value, 'toStage', isStagePosition)
}

function isProduct(value: unknown): value is ProductCatalogItem {
  return isRecord(value) && requiredText(value.id, value.code, value.name, value.category)
    && isBillingType(value.billingType) && nonnegative(value.defaultPrice)
}

function hasValidReferences(state: CrmState): boolean {
  const owners = new Map(state.reps.map(rep => [rep.id, rep]))
  const companies = new Set(state.companies.map(company => company.id))
  const contacts = new Map(state.contacts.map(contact => [contact.id, contact]))
  const deals = new Map(state.deals.map(deal => [deal.id, deal]))
  const stages = new Map(state.pipelines.map(pipeline => [pipeline.id, new Set(pipeline.stages.map(stage => stage.id))]))

  return owners.get(state.activeRepId)?.active === true
    && state.companies.every(company => owners.has(company.ownerId))
    && state.contacts.every(contact => owners.has(contact.ownerId) && companies.has(contact.companyId))
    && state.deals.every(deal => owners.has(deal.ownerId) && companies.has(deal.companyId)
      && contacts.get(deal.contactId)?.companyId === deal.companyId
      && stages.get(deal.pipelineId)?.has(deal.stageId))
    && state.activities.every(activity => {
      if (!owners.has(activity.ownerId)) return false
      if (activity.companyId && !companies.has(activity.companyId)) return false

      const contact = activity.contactId ? contacts.get(activity.contactId) : undefined
      if (!contact && activity.contactId) return false
      if (contact && activity.companyId && contact.companyId !== activity.companyId) return false
      if (!activity.dealId) return true

      const deal = deals.get(activity.dealId)
      return deal !== undefined && (!activity.companyId || activity.companyId === deal.companyId)
        && (!activity.contactId || activity.contactId === deal.contactId)
    })
    // Stage positions in historical events are preserved when a stage is removed.
    && state.timeline.every(event => owners.has(event.authorId) && deals.has(event.dealId))
}

export function isCrmState(value: unknown): value is CrmState {
  if (!isRecord(value) || !isRecord(value.workspace) || !isText(value.workspace.name)
    || value.workspace.currency !== 'BRL' || !isList(value.workspace.defaultLossReasons, isText)
    || !unique(value.workspace.defaultLossReasons.map(reason => reason.trim().toLocaleLowerCase('pt-BR')))
    || !isUserRole(value.activeRole) || !isText(value.activeRepId)) return false

  if (!isList(value.reps, isSalesRep) || !isList(value.pipelines, isPipeline) || value.pipelines.length === 0
    || !isList(value.companies, isCompany) || !isList(value.contacts, isContact) || !isList(value.deals, isDeal)
    || !isList(value.activities, isActivity) || !isList(value.timeline, isTimelineEvent)
    || !isList(value.catalog, isProduct)) return false

  const collections = [
    value.reps, value.pipelines, value.companies, value.contacts, value.deals,
    value.activities, value.timeline, value.catalog,
  ]
  if (!collections.every(distinctIds)) return false
  if (!unique(value.catalog.map(item => item.code.trim().toLocaleUpperCase('pt-BR')))
    || !unique(value.reps.map(rep => rep.email.trim().toLocaleLowerCase('pt-BR')))) return false

  return hasValidReferences({
    workspace: {
      name: value.workspace.name, currency: value.workspace.currency,
      defaultLossReasons: value.workspace.defaultLossReasons,
    },
    activeRole: value.activeRole, activeRepId: value.activeRepId,
    reps: value.reps, pipelines: value.pipelines, companies: value.companies, contacts: value.contacts,
    deals: value.deals, activities: value.activities, timeline: value.timeline, catalog: value.catalog,
  })
}

export function parseCrmState(json: string): CrmState {
  const value: unknown = JSON.parse(json)
  if (!isCrmState(value)) throw new Error('O backup tem campos ou vínculos inválidos.')
  return value
}
