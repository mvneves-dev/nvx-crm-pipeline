import type {
  Activity, Company, Contact, CrmState, Deal, DealPriority, DealStatus,
  Pipeline, PipelineStage, ProductCatalogItem, StagePosition, TimelineEvent,
} from '../types/crm'
import { DAY_MS, localDate } from '../utils/crmDates'

type StageSeed = [id: string, name: string, probability: number, rottingDays: number, color: string]

function stages(input: StageSeed[]): PipelineStage[] {
  return input.map(([id, name, probability, rottingDays, color], index) => ({
    id, name, probability, rottingDays, color, order: index + 1,
  }))
}

const pipelines: Pipeline[] = [
  {
    id: 'vendas', name: 'Vendas B2B', description: 'Aquisição de novas contas B2B',
    stages: stages([
      ['qualificacao', 'Qualificação', 15, 7, '#64748b'],
      ['diagnostico', 'Diagnóstico', 30, 10, '#0284c7'],
      ['proposta', 'Proposta Enviada', 55, 7, '#7c3aed'],
      ['negociacao', 'Negociação', 75, 10, '#d97706'],
      ['fechamento', 'Fechamento', 90, 5, '#059669'],
    ]),
  },
  {
    id: 'expansao', name: 'Expansão & Upsell', description: 'Ampliação de licenças e serviços em contas ativas',
    stages: stages([
      ['oportunidade', 'Oportunidade', 25, 10, '#64748b'],
      ['apresentacao', 'Apresentação', 50, 8, '#0284c7'],
      ['juridico', 'Aprovação Jurídico', 80, 10, '#7c3aed'],
      ['assinatura', 'Assinatura', 95, 5, '#059669'],
    ]),
  },
]

const reps: CrmState['reps'] = [
  { id: 'marina', name: 'Marina Azevedo', email: 'marina@nvx.example', roleTitle: 'Head Comercial / Admin', avatarColor: '#4338ca', monthlyQuota: 50_000, commissionRate: 3, active: true },
  { id: 'camila', name: 'Camila Ribeiro', email: 'camila@nvx.example', roleTitle: 'Executiva Enterprise', avatarColor: '#be185d', monthlyQuota: 75_000, commissionRate: 5, active: true },
  { id: 'rafael', name: 'Rafael Moreira', email: 'rafael@nvx.example', roleTitle: 'SDR / Closer Mid-Market', avatarColor: '#047857', monthlyQuota: 30_000, commissionRate: 4, active: true },
]

const accounts: [id: string, name: string, segment: string, size: Company['size'], city: string, ownerId: string][] = [
  ['rota', 'Rota Clara Logística', 'Logística', 'Enterprise', 'Jundiaí, SP', 'camila'],
  ['vitta', 'Rede Vitta Norte', 'Saúde', 'Mid-Market', 'Recife, PE', 'rafael'],
  ['metal', 'Metalume Componentes', 'Indústria', 'Enterprise', 'Joinville, SC', 'camila'],
  ['orla', 'Orla Norte Varejo', 'Varejo', 'Mid-Market', 'Fortaleza, CE', 'rafael'],
  ['nexo', 'NexoFlux Pagamentos', 'Fintech', 'Enterprise', 'São Paulo, SP', 'marina'],
  ['campo', 'Campo Nativo Agro', 'Agro', 'Mid-Market', 'Rio Verde, GO', 'camila'],
  ['trilha', 'Instituto Trilha Viva', 'Educação', 'PME', 'Belo Horizonte, MG', 'rafael'],
  ['construa', 'Construa Serra Engenharia', 'Construção', 'Mid-Market', 'Curitiba, PR', 'marina'],
]

const people: [id: string, companyId: string, name: string, role: string, source: Contact['source'], phone: string][] = [
  ['eduardo', 'rota', 'Eduardo Mota', 'Diretor de Operações', 'Indicação', '(11) 90000-0101'],
  ['beatriz', 'rota', 'Beatriz Fernandes', 'Gerente de TI', 'Parceiro', '(11) 90000-0102'],
  ['aline', 'vitta', 'Aline Campos', 'Gerente de Operações', 'Inbound', '(81) 90000-0103'],
  ['marcos', 'metal', 'Marcos Junqueira', 'CFO', 'Outbound', '(47) 90000-0104'],
  ['priscila', 'metal', 'Priscila Torres', 'Gerente de Compras', 'Evento', '(47) 90000-0105'],
  ['luiz', 'orla', 'Luiz Amaral', 'Diretor Comercial', 'Outbound', '(85) 90000-0106'],
  ['carolina', 'nexo', 'Carolina Paiva', 'CTO', 'Indicação', '(11) 90000-0107'],
  ['vitor', 'nexo', 'Vitor Almeida', 'Gerente de Segurança', 'Evento', '(11) 90000-0108'],
  ['debora', 'campo', 'Débora Nunes', 'Diretora Administrativa', 'Parceiro', '(64) 90000-0109'],
  ['samuel', 'trilha', 'Samuel Lima', 'Coordenador de Tecnologia', 'Inbound', '(31) 90000-0110'],
  ['patricia', 'construa', 'Patrícia Leal', 'CFO', 'Outbound', '(41) 90000-0111'],
  ['tiago', 'construa', 'Tiago Borges', 'Gerente de Projetos', 'Indicação', '(41) 90000-0112'],
]

const catalog: ProductCatalogItem[] = [
  { id: 'core', code: 'SAAS-CORE', name: 'Licença NVX Operações', billingType: 'recorrente', defaultPrice: 189, category: 'Licenças SaaS' },
  { id: 'pro', code: 'SAAS-PRO', name: 'Licença NVX Operações Pro', billingType: 'recorrente', defaultPrice: 329, category: 'Licenças SaaS' },
  { id: 'analytics', code: 'ADD-BI', name: 'Módulo Analytics', billingType: 'recorrente', defaultPrice: 1_490, category: 'Módulos SaaS' },
  { id: 'sla', code: 'SVC-SLA', name: 'Suporte SLA Premium', billingType: 'recorrente', defaultPrice: 2_400, category: 'Suporte' },
  { id: 'setup', code: 'IMP-START', name: 'Implantação padrão', billingType: 'pontual', defaultPrice: 8_500, category: 'Implantação' },
  { id: 'migration', code: 'IMP-MIG', name: 'Migração de dados', billingType: 'pontual', defaultPrice: 12_000, category: 'Implantação' },
  { id: 'integration', code: 'CON-API', name: 'Integração com ERP', billingType: 'pontual', defaultPrice: 18_000, category: 'Consultoria' },
  { id: 'training', code: 'CON-TRN', name: 'Treinamento por turma', billingType: 'pontual', defaultPrice: 2_800, category: 'Capacitação' },
]

type ItemSeed = [catalogId: string, quantity: number, discountPercent?: number]
interface DealSeed {
  id: string
  title: string
  companyId: string
  contactId: string
  pipelineId: string
  stageId: string
  age: number
  stageAge: number
  closeOffset: number
  priority: DealPriority
  items: ItemSeed[]
  tags: string[]
  note: string
  status?: DealStatus
  lossReason?: string
}

const dealSeeds: DealSeed[] = [
  { id: 'd01', title: 'Rota Clara · Torre de controle', companyId: 'rota', contactId: 'eduardo', pipelineId: 'vendas', stageId: 'negociacao', age: 36, stageAge: 4, closeOffset: 10, priority: 'alta', items: [['pro', 82, 12], ['integration', 1]], tags: ['ERP', 'Enterprise'], note: 'Diretoria pediu separar implantação e licenças no orçamento.' },
  { id: 'd02', title: 'Vitta Norte · Operação das clínicas', companyId: 'vitta', contactId: 'aline', pipelineId: 'vendas', stageId: 'diagnostico', age: 24, stageAge: 14, closeOffset: 19, priority: 'alta', items: [['core', 38], ['setup', 1]], tags: ['Saúde'], note: 'Aguardando indicadores de atendimento para dimensionar o piloto.' },
  { id: 'd03', title: 'Metalume · Conectores industriais', companyId: 'metal', contactId: 'priscila', pipelineId: 'vendas', stageId: 'proposta', age: 28, stageAge: 3, closeOffset: 12, priority: 'media', items: [['pro', 55, 8], ['integration', 1]], tags: ['ERP'], note: 'Compras solicitou detalhamento do cronograma de integração.' },
  { id: 'd04', title: 'Orla Norte · Piloto em três lojas', companyId: 'orla', contactId: 'luiz', pipelineId: 'vendas', stageId: 'qualificacao', age: 2, stageAge: 2, closeOffset: 24, priority: 'media', items: [['core', 21], ['training', 2]], tags: ['Piloto'], note: 'Diretor indicou três lojas com perfis de atendimento diferentes.' },
  { id: 'd05', title: 'NexoFlux · Consolidação de operações', companyId: 'nexo', contactId: 'carolina', pipelineId: 'vendas', stageId: 'fechamento', age: 40, stageAge: 2, closeOffset: 4, priority: 'critica', items: [['pro', 115, 10], ['migration', 1]], tags: ['Enterprise'], note: 'Minuta liberada e reunião de assinatura agendada.' },
  { id: 'd06', title: 'Trilha Viva · Turmas corporativas', companyId: 'trilha', contactId: 'samuel', pipelineId: 'vendas', stageId: 'diagnostico', age: 12, stageAge: 4, closeOffset: 18, priority: 'baixa', items: [['core', 14], ['setup', 1, 5]], tags: ['Educação'], note: 'Coordenação vai mandar a projeção de novas turmas.' },
  { id: 'd07', title: 'Campo Nativo · Analytics por unidade', companyId: 'campo', contactId: 'debora', pipelineId: 'expansao', stageId: 'apresentacao', age: 21, stageAge: 5, closeOffset: 13, priority: 'media', items: [['analytics', 3], ['training', 2]], tags: ['Expansão'], note: 'A demonstração comparou produtividade entre três filiais.' },
  { id: 'd08', title: 'Construa Serra · Ampliação de SLA', companyId: 'construa', contactId: 'tiago', pipelineId: 'expansao', stageId: 'juridico', age: 31, stageAge: 15, closeOffset: 9, priority: 'alta', items: [['sla', 2], ['pro', 36]], tags: ['SLA'], note: 'Jurídico da cliente ainda precisa revisar o anexo de suporte.' },
  { id: 'd09', title: 'Rota Clara · Novas filiais', companyId: 'rota', contactId: 'beatriz', pipelineId: 'expansao', stageId: 'oportunidade', age: 3, stageAge: 3, closeOffset: 25, priority: 'media', items: [['core', 35], ['training', 2]], tags: ['Expansão'], note: 'TI mapeou demanda em duas filiais que usam a plataforma.' },
  { id: 'd10', title: 'Metalume · Plataforma corporativa', companyId: 'metal', contactId: 'marcos', pipelineId: 'vendas', stageId: 'fechamento', age: 62, stageAge: 18, closeOffset: -5, priority: 'alta', items: [['pro', 175, 10], ['integration', 1], ['setup', 1]], tags: ['Enterprise'], note: 'CFO confirmou assinatura e compra das licenças para duas plantas.', status: 'won' },
  { id: 'd11', title: 'Vitta Norte · Atendimento digital', companyId: 'vitta', contactId: 'aline', pipelineId: 'vendas', stageId: 'fechamento', age: 54, stageAge: 17, closeOffset: -3, priority: 'alta', items: [['core', 74, 5], ['setup', 1], ['training', 2]], tags: ['Saúde'], note: 'Implantação priorizada para os balcões de atendimento.', status: 'won' },
  { id: 'd12', title: 'NexoFlux · SLA e observabilidade', companyId: 'nexo', contactId: 'vitor', pipelineId: 'expansao', stageId: 'assinatura', age: 45, stageAge: 12, closeOffset: -1, priority: 'alta', items: [['sla', 5], ['analytics', 8], ['integration', 1]], tags: ['Expansão', 'SLA'], note: 'Aditivo aprovado para os ambientes de produção.', status: 'won' },
  { id: 'd13', title: 'Orla Norte · Integração de estoque', companyId: 'orla', contactId: 'luiz', pipelineId: 'vendas', stageId: 'proposta', age: 49, stageAge: 22, closeOffset: -9, priority: 'media', items: [['integration', 1], ['core', 25]], tags: ['ERP'], note: 'Projeto adiado para o próximo ciclo orçamentário.', status: 'lost', lossReason: 'Sem orçamento' },
  { id: 'd14', title: 'Construa Serra · Analytics de obras', companyId: 'construa', contactId: 'patricia', pipelineId: 'expansao', stageId: 'apresentacao', age: 35, stageAge: 16, closeOffset: -10, priority: 'baixa', items: [['analytics', 2], ['training', 1]], tags: ['Analytics'], note: 'A equipe optou pelo módulo já contratado no ERP.', status: 'lost', lossReason: 'Concorrente escolhido' },
]

type ActivitySeed = [dealId: string, type: Activity['type'], title: string, offset: number, time: string, done?: true]

const activitySeeds: ActivitySeed[] = [
  ['d01', 'reuniao', 'Revisar condições com compras', 0, '14:30'],
  ['d02', 'ligacao', 'Cobrar base de indicadores das clínicas', -3, '10:00'],
  ['d03', 'email', 'Enviar cronograma revisado de integração', 0, '11:00'],
  ['d04', 'demo', 'Apresentar fluxo às gerentes das lojas', 3, '15:00'],
  ['d05', 'reuniao', 'Validar assinatura com a CTO', 1, '16:00'],
  ['d06', 'whatsapp', 'Confirmar projeção de turmas', -1, '09:30'],
  ['d07', 'proposta', 'Enviar proposta de analytics por filial', 2, '14:00'],
  ['d08', 'email', 'Retomar revisão do anexo de SLA', -4, '11:30'],
  ['d09', 'ligacao', 'Dimensionar licenças das filiais', 5, '10:30'],
  ['d10', 'reuniao', 'Alinhar passagem para implantação', 0, '09:00'],
  ['d11', 'email', 'Encaminhar contrato e contatos de implantação', -1, '15:00', true],
  ['d12', 'reuniao', 'Validar cobertura dos ambientes', 4, '13:30'],
  ['d03', 'proposta', 'Apresentar proposta inicial para compras', -3, '10:00', true],
  ['d07', 'demo', 'Demonstrar painéis regionais', -5, '14:30', true],
  ['d13', 'ligacao', 'Confirmar decisão com o diretor comercial', -10, '16:00', true],
]

export function createSeedData(now = new Date()): CrmState {
  const timestamp = (daysAgo: number) => new Date(now.getTime() - daysAgo * DAY_MS).toISOString()
  const dateAt = (offset: number) => {
    const date = new Date(now)
    date.setDate(date.getDate() + offset)
    return localDate(date)
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const companies: Company[] = accounts.map(([id, name, segment, size, city, ownerId]) => ({
    id, name, segment, size, city, ownerId, website: `https://${id}.example`, createdAt: timestamp(180),
  }))
  const companyById = new Map(companies.map(company => [company.id, company]))
  const contacts: Contact[] = people.map(([id, companyId, name, role, source, phone]) => ({
    id, companyId, name, role, source, phone, ownerId: companyById.get(companyId)!.ownerId,
    email: `${id}@${companyId}.example`, createdAt: timestamp(165),
  }))
  const catalogById = new Map(catalog.map(item => [item.id, item]))
  const timeline: TimelineEvent[] = []

  const deals: Deal[] = dealSeeds.map(seed => {
    const ownerId = companyById.get(seed.companyId)!.ownerId
    const status = seed.status ?? 'open'
    const closedAt = status === 'open' ? undefined : status === 'lost' ? timestamp(-seed.closeOffset)
      : new Date(Math.max(monthStart, now.getTime() + seed.closeOffset * DAY_MS)).toISOString()
    const createdAt = timestamp(seed.age)
    const stageEnteredAt = timestamp(seed.stageAge)
    const position = (stage: PipelineStage): StagePosition => ({ pipelineId: seed.pipelineId, stageId: stage.id })
    const pipeline = pipelines.find(candidate => candidate.id === seed.pipelineId)!
    const path = pipeline.stages.slice(0, pipeline.stages.findIndex(stage => stage.id === seed.stageId) + 1)
    const firstStage = path[0]!
    timeline.push({
      id: `${seed.id}-created`, dealId: seed.id, authorId: ownerId, kind: 'created',
      message: `Negócio criado em ${firstStage.name}.`, createdAt, toStage: position(firstStage),
    })
    path.slice(1).forEach((stage, index) => {
      const previous = path[index]!
      const progress = (index + 1) / (path.length - 1)
      timeline.push({
        id: `${seed.id}-stage-${stage.id}`, dealId: seed.id, authorId: ownerId, kind: 'stage_change',
        message: `Etapa alterada de ${previous.name} para ${stage.name}.`,
        createdAt: timestamp(seed.age - (seed.age - seed.stageAge) * progress),
        fromStage: position(previous), toStage: position(stage),
      })
    })
    timeline.push({
      id: `${seed.id}-note`, dealId: seed.id, authorId: ownerId, kind: 'note',
      message: seed.note, createdAt: stageEnteredAt,
    })
    if (closedAt) {
      timeline.push({
        id: `${seed.id}-closed`, dealId: seed.id, authorId: ownerId, kind: 'status_change',
        message: status === 'won' ? 'Negócio marcado como ganho.' : `Negócio perdido. Motivo: ${seed.lossReason}.`,
        createdAt: closedAt,
      })
    }
    return {
      id: seed.id, title: seed.title, pipelineId: seed.pipelineId, stageId: seed.stageId,
      companyId: seed.companyId, contactId: seed.contactId, ownerId, status, priority: seed.priority,
      items: seed.items.map(([catalogId, quantity, discountPercent = 0], index) => {
        const product = catalogById.get(catalogId)!
        return { id: `${seed.id}-item-${index + 1}`, name: product.name, billingType: product.billingType,
          quantity, unitPrice: product.defaultPrice, discountPercent }
      }),
      expectedCloseDate: closedAt ? localDate(new Date(closedAt)) : dateAt(seed.closeOffset),
      createdAt, stageEnteredAt, tags: [...seed.tags], notes: seed.note,
      ...(closedAt && { closedAt }), ...(seed.lossReason && { lossReason: seed.lossReason }),
    }
  })

  const dealById = new Map(deals.map(deal => [deal.id, deal]))
  const activities: Activity[] = activitySeeds.map(([dealId, type, title, offset, dueTime, done], index) => {
    const id = `a${index + 1}`
    const { companyId, contactId, ownerId } = dealById.get(dealId)!
    const completedAt = done ? timestamp(-offset) : undefined
    if (completedAt) {
      timeline.push({
        id: `${id}-done`, dealId, authorId: ownerId, kind: 'activity_done',
        message: `Atividade concluída: ${title}.`, createdAt: completedAt,
      })
    }
    return { id, dealId, companyId, contactId, ownerId, type, title, dueDate: dateAt(offset), dueTime,
      done: done === true, ...(completedAt && { completedAt }) }
  })
  timeline.sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))

  return {
    workspace: {
      name: 'NVX CRM Pipeline', currency: 'BRL',
      defaultLossReasons: ['Sem orçamento', 'Concorrente escolhido', 'Sem prioridade', 'Sem aderência', 'Sem retorno'],
    },
    activeRole: 'admin', activeRepId: 'marina', reps: structuredClone(reps), pipelines: structuredClone(pipelines),
    companies, contacts, deals, activities, timeline, catalog: structuredClone(catalog),
  }
}
