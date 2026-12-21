export type UserRole = 'admin' | 'manager' | 'rep'

export interface SalesRep {
  id: string
  name: string
  email: string
  roleTitle: string
  avatarColor: string
  monthlyQuota: number
  commissionRate: number
  active: boolean
}

export interface PipelineStage {
  id: string
  name: string
  probability: number
  rottingDays: number
  color: string
  order: number
}

export interface Pipeline {
  id: string
  name: string
  description: string
  stages: PipelineStage[]
}

export interface Company {
  id: string
  name: string
  cnpj?: string
  segment: string
  size: 'PME' | 'Mid-Market' | 'Enterprise'
  website?: string
  city: string
  ownerId: string
  createdAt: string
}

export interface Contact {
  id: string
  name: string
  role: string
  email: string
  phone: string
  companyId: string
  ownerId: string
  source: 'Inbound' | 'Outbound' | 'Indicação' | 'Parceiro' | 'Evento'
  createdAt: string
}

export type BillingType = 'recorrente' | 'pontual'

export interface DealProductItem {
  id: string
  name: string
  billingType: BillingType
  quantity: number
  unitPrice: number
  discountPercent: number
}

export type DealStatus = 'open' | 'won' | 'lost'
export type DealPriority = 'baixa' | 'media' | 'alta' | 'critica'

export interface Deal {
  id: string
  title: string
  pipelineId: string
  stageId: string
  companyId: string
  contactId: string
  ownerId: string
  status: DealStatus
  priority: DealPriority
  items: DealProductItem[]
  expectedCloseDate: string
  createdAt: string
  stageEnteredAt: string
  closedAt?: string
  lossReason?: string
  tags: string[]
  notes?: string
}

export type ActivityType = 'ligacao' | 'reuniao' | 'email' | 'proposta' | 'whatsapp' | 'demo'

export interface Activity {
  id: string
  dealId?: string
  companyId?: string
  contactId?: string
  ownerId: string
  type: ActivityType
  title: string
  dueDate: string
  dueTime?: string
  done: boolean
  completedAt?: string
  notes?: string
}

export interface StagePosition {
  pipelineId: string
  stageId: string
}

export interface TimelineEvent {
  id: string
  dealId: string
  authorId: string
  kind: 'note' | 'stage_change' | 'status_change' | 'activity_done' | 'created'
  message: string
  createdAt: string
  fromStage?: StagePosition
  toStage?: StagePosition
}

export interface ProductCatalogItem {
  id: string
  code: string
  name: string
  billingType: BillingType
  defaultPrice: number
  category: string
}

export interface CrmState {
  workspace: { name: string; currency: 'BRL'; defaultLossReasons: string[] }
  activeRole: UserRole
  activeRepId: string
  reps: SalesRep[]
  pipelines: Pipeline[]
  companies: Company[]
  contacts: Contact[]
  deals: Deal[]
  activities: Activity[]
  timeline: TimelineEvent[]
  catalog: ProductCatalogItem[]
}
