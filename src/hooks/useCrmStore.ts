import { useSyncExternalStore } from 'react'
import { requireAdmin, requireOwnership, requireTeamAccess, scopedState } from '../data/crmAccess'
import { createSeedData } from '../data/seedData'
import { isCrmState, isText, isUserRole, parseCrmState } from '../data/validateCrmState'
import type {
  Activity, Company, Contact, CrmState, Deal, DealProductItem, Pipeline, PipelineStage,
  ProductCatalogItem, SalesRep, StagePosition, TimelineEvent, UserRole,
} from '../types/crm'
import { generateId } from '../utils/crmMetrics'

const STORAGE_KEY = 'nvx-crm-pipeline-v1'

type NewDeal = Omit<Deal, 'id' | 'status' | 'createdAt' | 'stageEnteredAt' | 'closedAt' | 'lossReason' | 'items'> & {
  items?: NewDealProduct[]
}
type DealChanges = Pick<Deal, 'title' | 'companyId' | 'contactId' | 'ownerId' | 'priority' | 'expectedCloseDate' | 'tags' | 'notes'>
type NewDealProduct = Omit<DealProductItem, 'id'>
type DealUpdateOptions = { position?: StagePosition; additionalItems?: NewDealProduct[] }
type NewCompany = Omit<Company, 'id' | 'createdAt'>
type CompanyChanges = Partial<Omit<NewCompany, 'cnpj' | 'website'>> & { cnpj?: string | undefined; website?: string | undefined }
type NewContact = Omit<Contact, 'id' | 'createdAt'>
type NewActivity = Omit<Activity, 'id' | 'done' | 'completedAt'>
type OptionalActivityFields = 'dealId' | 'companyId' | 'contactId' | 'dueTime' | 'notes'
type ActivityChanges = Partial<Omit<NewActivity, OptionalActivityFields>>
  & Partial<Record<OptionalActivityFields, string | undefined>>
type NewStage = Omit<PipelineStage, 'id' | 'order'> & { order?: number }
type PipelineDetails = Pick<Pipeline, 'name' | 'description'>
type NewPipeline = PipelineDetails & { stages: NewStage[] }
type NewRep = Omit<SalesRep, 'id'>
type NewCatalogItem = Omit<ProductCatalogItem, 'id'>

type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T
type Listener = () => void

const dealFields = ['title', 'companyId', 'contactId', 'ownerId', 'priority', 'expectedCloseDate', 'tags', 'notes'] as const
const companyFields = ['name', 'cnpj', 'segment', 'size', 'website', 'city', 'ownerId'] as const
const contactFields = ['name', 'role', 'email', 'phone', 'companyId', 'ownerId', 'source'] as const
const activityFields = ['dealId', 'companyId', 'contactId', 'ownerId', 'type', 'title', 'dueDate', 'dueTime', 'notes'] as const
const stageFields = ['name', 'probability', 'rottingDays', 'color', 'order'] as const
const pipelineFields = ['name', 'description'] as const
const repFields = ['name', 'email', 'roleTitle', 'avatarColor', 'monthlyQuota', 'commissionRate', 'active'] as const
const catalogFields = ['code', 'name', 'billingType', 'defaultPrice', 'category'] as const
const dealProductFields = ['name', 'billingType', 'quantity', 'unitPrice', 'discountPercent'] as const

function applyFields<T extends object, K extends keyof T>(target: T, input: object, fields: readonly K[]): void {
  const data = input as Partial<T>
  for (const key of fields) {
    if (!Object.hasOwn(data, key)) continue
    const value = data[key]
    if (value === undefined) delete target[key]
    else target[key] = structuredClone(value)
  }
}

function selectFields<T extends object, K extends keyof T>(input: T, fields: readonly K[]): Pick<T, K> {
  const result = {} as Pick<T, K>
  applyFields(result, input, fields)
  return result
}

function readInitialState(): CrmState {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (stored) return parseCrmState(stored)
  } catch {
    // Invalid or unavailable storage can be replaced by the next successful mutation.
  }
  return createSeedData()
}

function freeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(freeze)
  }
  return value
}

const listeners = new Set<Listener>()
let state = freeze(readInitialState())

function publish(next: CrmState): void {
  if (!isCrmState(next)) throw new Error('A operação resultaria em campos ou vínculos inválidos no CRM.')

  state = freeze(next)
  snapshot = makeSnapshot()
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Continue in memory when persistence is blocked or the storage quota is exceeded.
  }
  for (const listener of listeners) listener()
}

function change<Result>(mutation: (draft: CrmState) => Result): Result {
  const draft = structuredClone(state)
  const result = mutation(draft)
  publish(draft)
  return result
}

function find<T extends { id: string }>(entries: T[], id: string, entity: string): T {
  const entry = entries.find(candidate => candidate.id === id)
  if (!entry) throw new Error(`${entity}: registro não encontrado.`)
  return entry
}

function remove<T extends { id: string }>(entries: T[], id: string): T[] {
  return entries.filter(entry => entry.id !== id)
}

function writable<T extends { id: string; ownerId: string }>(
  draft: CrmState, entries: T[], id: string, entity: string,
): T {
  const entry = find(entries, id, entity)
  requireOwnership(draft, entry.ownerId)
  return entry
}

function requireVisibleLinks(draft: CrmState, links: { companyId?: string; contactId?: string; dealId?: string }): void {
  const view = scopedState(draft)
  if (links.companyId) find(view.companies, links.companyId, 'Empresa')
  if (links.contactId) find(view.contacts, links.contactId, 'Contato')
  if (links.dealId) find(view.deals, links.dealId, 'Negócio')
}

function timeline(draft: CrmState, dealId: string, event: Pick<TimelineEvent, 'kind' | 'message' | 'createdAt' | 'fromStage' | 'toStage'>): string {
  const id = generateId('evento')
  draft.timeline.push({ ...event, id, dealId, authorId: draft.activeRepId })
  return id
}

function dealPosition(deal: Deal): StagePosition {
  return { pipelineId: deal.pipelineId, stageId: deal.stageId }
}

function moveDeal(draft: CrmState, deal: Deal, nextStageId: string, nextPipelineId: string): void {
  if (deal.status !== 'open') throw new Error('Apenas negócios em aberto podem mudar de etapa.')
  if (deal.stageId === nextStageId && deal.pipelineId === nextPipelineId) return

  const pipeline = find(draft.pipelines, nextPipelineId, 'Pipeline')
  const target = find(pipeline.stages, nextStageId, 'Etapa')
  const original = find(draft.pipelines, deal.pipelineId, 'Pipeline')
  const previous = find(original.stages, deal.stageId, 'Etapa')
  const fromStage = dealPosition(deal)
  const createdAt = new Date().toISOString()

  deal.pipelineId = pipeline.id
  deal.stageId = target.id
  deal.stageEnteredAt = createdAt
  timeline(draft, deal.id, {
    kind: 'stage_change', createdAt, fromStage, toStage: dealPosition(deal),
    message: `Etapa alterada de ${original.name} / ${previous.name} para ${pipeline.name} / ${target.name}.`,
  })
}

function finishDeal(id: string, status: 'won' | 'lost', reason?: string): void {
  change(draft => {
    const deal = writable(draft, draft.deals, id, 'Negócio')
    const lossReason = reason?.trim()
    if (status === 'lost' && !lossReason) throw new Error('Informe um motivo para a perda.')
    if (deal.status === status && deal.lossReason === lossReason) return

    const createdAt = new Date().toISOString()
    deal.status = status
    deal.closedAt = createdAt
    if (lossReason) deal.lossReason = lossReason
    else delete deal.lossReason

    timeline(draft, id, { kind: 'status_change', createdAt,
      message: status === 'won' ? 'Negócio marcado como ganho.' : `Negócio marcado como perdido. Motivo: ${lossReason}.`,
    })
  })
}

function createDealProduct(input: NewDealProduct): DealProductItem {
  return { ...selectFields(input, dealProductFields), id: generateId('item') }
}

function newStage(input: NewStage, fallbackOrder: number): PipelineStage {
  return { ...selectFields(input, stageFields), id: generateId('etapa'), order: input.order ?? fallbackOrder }
}

function setActivityDone(id: string, done: boolean): void {
  change(draft => {
    const activity = writable(draft, draft.activities, id, 'Atividade')
    if (activity.done === done) return

    activity.done = done
    const createdAt = new Date().toISOString()
    if (done) activity.completedAt = createdAt
    else delete activity.completedAt

    if (activity.dealId) {
      timeline(draft, activity.dealId, {
        kind: done ? 'activity_done' : 'note', createdAt,
        message: done ? `Atividade concluída: ${activity.title}.` : `Atividade reaberta: ${activity.title}.`,
      })
    }
  })
}
 
const actions = {
  setActiveRole(role: UserRole): void {
    if (!isUserRole(role)) throw new Error('Perfil comercial inválido.')
    change(draft => { draft.activeRole = role })
  },

  setActiveRepId(id: string): void {
    change(draft => {
      if (!find(draft.reps, id, 'Vendedor').active) throw new Error('O vendedor precisa estar ativo.')
      draft.activeRepId = id
    })
  },

  createDeal(input: NewDeal): string {
    return change(draft => {
      requireOwnership(draft, input.ownerId)
      requireVisibleLinks(draft, input)
      const createdAt = new Date().toISOString()
      const deal: Deal = {
        ...selectFields(input, dealFields), id: generateId('negocio'), pipelineId: input.pipelineId,
        stageId: input.stageId, createdAt, stageEnteredAt: createdAt, status: 'open',
        items: (input.items ?? []).map(createDealProduct),
      }
      draft.deals.push(deal)
      const stage = find(find(draft.pipelines, deal.pipelineId, 'Pipeline').stages, deal.stageId, 'Etapa')
      timeline(draft, deal.id, {
        kind: 'created', createdAt, toStage: dealPosition(deal), message: `Negócio criado em ${stage.name}.`,
      })
      return deal.id
    })
  },

  updateDeal(id: string, changes: Partial<DealChanges>, options: DealUpdateOptions = {}): void {
    change(draft => {
      const deal = writable(draft, draft.deals, id, 'Negócio')
      const { companyId, contactId } = deal
      applyFields(deal, changes, dealFields)
      requireOwnership(draft, deal.ownerId)
      if (deal.companyId !== companyId || deal.contactId !== contactId) {
        requireVisibleLinks(state, deal)
        for (const activity of draft.activities) {
          if (activity.dealId !== id) continue
          if (activity.companyId) activity.companyId = deal.companyId
          if (activity.contactId) activity.contactId = deal.contactId
        }
      }
      const position = options.position
      if (position && (position.pipelineId !== deal.pipelineId || position.stageId !== deal.stageId)) {
        moveDeal(draft, deal, position.stageId, position.pipelineId)
      }
      if (options.additionalItems?.length) deal.items.push(...options.additionalItems.map(createDealProduct))
    })
  },

  moveDealStage(id: string, stageId: string, pipelineId?: string): void {
    change(draft => {
      const deal = writable(draft, draft.deals, id, 'Negócio')
      moveDeal(draft, deal, stageId, pipelineId ?? deal.pipelineId)
    })
  },

  markDealWon(id: string): void {
    finishDeal(id, 'won')
  },

  markDealLost(id: string, reason: string): void {
    finishDeal(id, 'lost', reason)
  },

  reopenDeal(id: string): void {
    change(draft => {
      const deal = writable(draft, draft.deals, id, 'Negócio')
      if (deal.status === 'open') return
      const createdAt = new Date().toISOString()
      deal.status = 'open'
      deal.stageEnteredAt = createdAt
      delete deal.closedAt
      delete deal.lossReason
      timeline(draft, id, { kind: 'status_change', createdAt, message: 'Negócio reaberto.' })
    })
  },

  addDealProduct(id: string, input: NewDealProduct): string {
    return change(draft => {
      const deal = writable(draft, draft.deals, id, 'Negócio')
      const product = createDealProduct(input)
      deal.items.push(product)
      return product.id
    })
  },

  updateDealProduct(id: string, productId: string, changes: Partial<NewDealProduct>): void {
    change(draft => {
      const deal = writable(draft, draft.deals, id, 'Negócio')
      applyFields(find(deal.items, productId, 'Produto do negócio'), changes, dealProductFields)
    })
  },

  removeDealProduct(id: string, productId: string): void {
    change(draft => {
      const deal = writable(draft, draft.deals, id, 'Negócio')
      find(deal.items, productId, 'Produto do negócio')
      deal.items = remove(deal.items, productId)
    })
  },

  addDealNote(id: string, message: string): string {
    return change(draft => {
      writable(draft, draft.deals, id, 'Negócio')
      if (!isText(message)) throw new Error('Digite o conteúdo da nota.')
      return timeline(draft, id, { kind: 'note', message: message.trim(), createdAt: new Date().toISOString() })
    })
  },

  deleteDeal(id: string): void {
    change(draft => {
      writable(draft, draft.deals, id, 'Negócio')
      draft.deals = remove(draft.deals, id)
      draft.timeline = draft.timeline.filter(event => event.dealId !== id)
      for (const activity of draft.activities) {
        if (activity.dealId === id) delete activity.dealId
      }
    })
  },

  createCompany(input: NewCompany): string {
    return change(draft => {
      requireOwnership(draft, input.ownerId)
      const id = generateId('empresa')
      draft.companies.push({ ...selectFields(input, companyFields), id, createdAt: new Date().toISOString() })
      return id
    })
  },

  updateCompany(id: string, changes: CompanyChanges): void {
    change(draft => {
      const company = writable(draft, draft.companies, id, 'Empresa')
      applyFields(company, changes, companyFields)
      requireOwnership(draft, company.ownerId)
    })
  },

  deleteCompany(id: string): void {
    change(draft => {
      writable(draft, draft.companies, id, 'Empresa')
      const isLinked = (entry: { companyId?: string }) => entry.companyId === id
      if (draft.contacts.some(isLinked) || draft.deals.some(isLinked) || draft.activities.some(isLinked)) {
        throw new Error('Remova os vínculos da empresa com contatos, negócios e atividades antes de excluí-la.')
      }
      draft.companies = remove(draft.companies, id)
    })
  },

  createContact(input: NewContact): string {
    return change(draft => {
      requireOwnership(draft, input.ownerId)
      requireVisibleLinks(draft, input)
      const id = generateId('contato')
      draft.contacts.push({ ...selectFields(input, contactFields), id, createdAt: new Date().toISOString() })
      return id
    })
  },

  updateContact(id: string, changes: Partial<NewContact>): void {
    change(draft => {
      const contact = writable(draft, draft.contacts, id, 'Contato')
      const { companyId } = contact
      applyFields(contact, changes, contactFields)
      requireOwnership(draft, contact.ownerId)
      if (contact.companyId !== companyId) requireVisibleLinks(state, contact)
    })
  },

  deleteContact(id: string): void {
    change(draft => {
      writable(draft, draft.contacts, id, 'Contato')
      const isLinked = (entry: { contactId?: string }) => entry.contactId === id
      if (draft.deals.some(isLinked) || draft.activities.some(isLinked)) {
        throw new Error('Remova os vínculos do contato com negócios e atividades antes de excluí-lo.')
      }
      draft.contacts = remove(draft.contacts, id)
    })
  },

  createActivity(input: NewActivity): string {
    return change(draft => {
      requireOwnership(draft, input.ownerId)
      requireVisibleLinks(draft, input)
      const id = generateId('atividade')
      draft.activities.push({ ...selectFields(input, activityFields), id, done: false })
      return id
    })
  },

  updateActivity(id: string, changes: ActivityChanges): void {
    change(draft => {
      const activity = writable(draft, draft.activities, id, 'Atividade')
      const links = { dealId: activity.dealId, companyId: activity.companyId, contactId: activity.contactId }
      applyFields(activity, changes, activityFields)
      requireOwnership(draft, activity.ownerId)
      requireVisibleLinks(state, {
        ...activity.dealId && activity.dealId !== links.dealId && { dealId: activity.dealId },
        ...activity.companyId && activity.companyId !== links.companyId && { companyId: activity.companyId },
        ...activity.contactId && activity.contactId !== links.contactId && { contactId: activity.contactId },
      })
    })
  },

  completeActivity(id: string): void {
    setActivityDone(id, true)
  },

  reopenActivity(id: string): void {
    setActivityDone(id, false)
  },

  deleteActivity(id: string): void {
    change(draft => {
      writable(draft, draft.activities, id, 'Atividade')
      draft.activities = remove(draft.activities, id)
    })
  },

  createPipeline(input: NewPipeline): string {
    return change(draft => {
      requireTeamAccess(draft)
      const id = generateId('pipeline')
      const stages = input.stages.map((stage, index) => newStage(stage, index + 1))
      draft.pipelines.push({ ...selectFields(input, pipelineFields), id, stages })
      return id
    })
  },

  updatePipeline(id: string, changes: Partial<PipelineDetails>): void {
    change(draft => {
      requireTeamAccess(draft)
      applyFields(find(draft.pipelines, id, 'Pipeline'), changes, pipelineFields)
    })
  },

  deletePipeline(id: string): void {
    change(draft => {
      requireTeamAccess(draft)
      find(draft.pipelines, id, 'Pipeline')
      if (draft.pipelines.length === 1) throw new Error('Mantenha pelo menos um pipeline no workspace.')
      if (draft.deals.some(deal => deal.pipelineId === id)) {
        throw new Error('Transfira ou exclua os negócios do pipeline antes de removê-lo.')
      }
      draft.pipelines = remove(draft.pipelines, id)
    })
  },

  createStage(pipelineId: string, input: NewStage): string {
    return change(draft => {
      requireTeamAccess(draft)
      const { stages } = find(draft.pipelines, pipelineId, 'Pipeline')
      const stage = newStage(input, Math.max(0, ...stages.map(candidate => candidate.order)) + 1)
      stages.push(stage)
      return stage.id
    })
  },

  updateStage(pipelineId: string, stageId: string, changes: Partial<NewStage>): void {
    change(draft => {
      requireTeamAccess(draft)
      const { stages } = find(draft.pipelines, pipelineId, 'Pipeline')
      applyFields(find(stages, stageId, 'Etapa'), changes, stageFields)
    })
  },

  reorderStages(pipelineId: string, orderedStageIds: readonly string[]): void {
    change(draft => {
      requireTeamAccess(draft)
      const pipeline = find(draft.pipelines, pipelineId, 'Pipeline')
      const ids = new Set(orderedStageIds)
      if (orderedStageIds.length !== pipeline.stages.length
        || ids.size !== pipeline.stages.length || !pipeline.stages.every(stage => ids.has(stage.id))) {
        throw new Error('Forneça cada etapa do pipeline uma única vez.')
      }
      pipeline.stages = orderedStageIds.map((id, index) => ({
        ...find(pipeline.stages, id, 'Etapa'), order: index + 1,
      }))
    })
  },

  deleteStage(pipelineId: string, stageId: string, replacementStageId?: string): void {
    change(draft => {
      requireTeamAccess(draft)
      const pipeline = find(draft.pipelines, pipelineId, 'Pipeline')
      const stage = find(pipeline.stages, stageId, 'Etapa')
      if (pipeline.stages.length === 1) throw new Error('O pipeline precisa ter pelo menos uma etapa.')
      const linked = draft.deals.filter(deal => deal.pipelineId === pipelineId && deal.stageId === stageId)
      if (linked.length && (!replacementStageId || replacementStageId === stageId)) {
        throw new Error('Selecione uma etapa de destino para os negócios vinculados.')
      }
      if (replacementStageId) {
        const replacement = find(pipeline.stages, replacementStageId, 'Etapa')
        for (const deal of linked) {
          if (deal.status === 'open') {
            moveDeal(draft, deal, replacement.id, pipeline.id)
          } else {
            const fromStage = dealPosition(deal)
            deal.stageId = replacement.id
            timeline(draft, deal.id, {
              kind: 'stage_change', createdAt: new Date().toISOString(), fromStage, toStage: dealPosition(deal),
              message: `Etapa reclassificada de ${stage.name} para ${replacement.name} após a remoção da etapa anterior.`,
            })
          }
        }
      }
      pipeline.stages = remove(pipeline.stages, stageId)
    })
  },

  createRep(input: NewRep): string {
    return change(draft => {
      requireAdmin(draft)
      const id = generateId('vendedor')
      draft.reps.push({ ...selectFields(input, repFields), id })
      return id
    })
  },

  updateRep(id: string, changes: Partial<NewRep>): void {
    change(draft => {
      requireAdmin(draft)
      const rep = find(draft.reps, id, 'Vendedor')
      applyFields(rep, changes, repFields)
      if (!rep.active && draft.activeRepId === id) {
        throw new Error('Selecione outro vendedor antes de desativar o usuário em uso.')
      }
    })
  },

  updateRepQuota(id: string, monthlyQuota: number): void {
    change(draft => {
      requireTeamAccess(draft)
      find(draft.reps, id, 'Vendedor').monthlyQuota = monthlyQuota
    })
  },

  deleteRep(id: string): void {
    change(draft => {
      requireAdmin(draft)
      find(draft.reps, id, 'Vendedor')
      if (draft.activeRepId === id) throw new Error('Selecione outro vendedor antes de excluir o usuário em uso.')
      const owned = [...draft.companies, ...draft.contacts, ...draft.deals, ...draft.activities]
      if (owned.some(entry => entry.ownerId === id) || draft.timeline.some(event => event.authorId === id)) {
        throw new Error('O vendedor tem registros vinculados. Desative o usuário para preservar o histórico.')
      }
      draft.reps = remove(draft.reps, id)
    })
  },

  updateWorkspaceName(name: string): void {
    change(draft => {
      requireAdmin(draft)
      const trimmed = name.trim()
      if (!trimmed) throw new Error('Informe o nome do workspace.')
      draft.workspace.name = trimmed
    })
  },

  setLossReasons(reasons: readonly string[]): void {
    change(draft => {
      requireTeamAccess(draft)
      draft.workspace.defaultLossReasons = reasons.map(reason => reason.trim())
    })
  },

  createCatalogItem(input: NewCatalogItem): string {
    return change(draft => {
      requireTeamAccess(draft)
      const id = generateId('catalogo')
      draft.catalog.push({ ...selectFields(input, catalogFields), id })
      return id
    })
  },

  updateCatalogItem(id: string, changes: Partial<NewCatalogItem>): void {
    change(draft => {
      requireTeamAccess(draft)
      applyFields(find(draft.catalog, id, 'Item do catálogo'), changes, catalogFields)
    })
  },

  deleteCatalogItem(id: string): void {
    change(draft => {
      requireTeamAccess(draft)
      find(draft.catalog, id, 'Item do catálogo')
      draft.catalog = remove(draft.catalog, id)
    })
  },

  exportBackup(): string {
    requireAdmin(state)
    return JSON.stringify(state, null, 2)
  },

  importBackup(json: string): void {
    requireAdmin(state)
    try {
      publish(parseCrmState(json.replace(/^\uFEFF/, '')))
    } catch (problem) {
      if (problem instanceof SyntaxError) throw new Error('O arquivo selecionado não contém JSON válido.')
      throw problem
    }
  },

  resetToSeed(): void {
    requireAdmin(state)
    publish(createSeedData())
  },
}

function makeSnapshot() {
  const scoped = scopedState(state)
  const visibleDeals = new Set(scoped.deals.map(deal => deal.id))
  return freeze({
    ...scoped,
    availableUsers: state.reps.filter(rep => rep.active).map(({ id, name, roleTitle }) => ({ id, name, roleTitle })),
    owners: state.reps.map(({ id, name, avatarColor }) => ({ id, name, avatarColor })),
    hiddenActivityDealLinks: state.activities
      .filter(activity => activity.ownerId === state.activeRepId && activity.dealId && !visibleDeals.has(activity.dealId))
      .map(activity => activity.id),
    ...actions,
  })
}

let snapshot = makeSnapshot()

export type CrmStoreSnapshot = DeepReadonly<CrmState> & {
  readonly availableUsers: DeepReadonly<ReturnType<typeof makeSnapshot>['availableUsers']>
  readonly owners: DeepReadonly<ReturnType<typeof makeSnapshot>['owners']>
  readonly hiddenActivityDealLinks: readonly string[]
} & Readonly<typeof actions>

function getSnapshot(): CrmStoreSnapshot {
  return snapshot
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const crmStore = { getSnapshot, subscribe }

export function useCrmStore(): CrmStoreSnapshot
export function useCrmStore<Result>(selector: (current: CrmStoreSnapshot) => Result): Result
export function useCrmStore<Result>(selector?: (current: CrmStoreSnapshot) => Result) {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return selector ? selector(current) : current
}
