import { ArrowUpRight, CalendarCheck, CalendarClock, CalendarDays, Clock3, Download, FileText, Mail, MessageCircle, Pencil, Phone, Plus, Trash2, Video } from 'lucide-react'
import { useState } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { ActivityType } from '../../types/crm'
import { formatDateBR, getActivityUrgency } from '../../utils/crmMetrics'
import type { ActivityUrgency } from '../../utils/crmMetrics'
import { downloadCsv } from '../../utils/exportCsv'
import { activityTypes, byActivityDate, errorText, labelOptions, searchKey } from '../crmUi'
import type { VisibleActivity } from '../crmUi'
import { Empty, Select } from '../shared/Controls'
import { ConfirmDialog, OwnerName, SearchField } from '../shared/ModuleControls'
import { ActivityFormModal } from './ActivityFormModal'

const groups = {
  overdue: { title: 'Atrasadas', card: 'Atrasadas', icon: CalendarClock },
  today: { title: 'Hoje', card: 'Para hoje', icon: Clock3 },
  upcoming: { title: 'Próximas', card: 'Próximas', icon: CalendarDays },
  done: { title: 'Concluídas', card: 'Concluídas', icon: CalendarCheck },
} satisfies Record<ActivityUrgency, { title: string; card: string; icon: typeof Clock3 }>
const groupIds: ActivityUrgency[] = ['overdue', 'today', 'upcoming', 'done']
const typeIcons: Record<ActivityType, typeof Phone> = {
  ligacao: Phone, reuniao: CalendarDays, email: Mail, proposta: FileText, whatsapp: MessageCircle, demo: Video,
}

export function ActivitiesView({ store, now, onOpenDeal }: {
  store: CrmStoreSnapshot; now: Date; onOpenDeal: (id: string) => void
}) {
  const [urgency, setUrgency] = useState<ActivityUrgency | ''>('')
  const [type, setType] = useState<ActivityType | ''>('')
  const [seller, setSeller] = useState('')
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<VisibleActivity | 'new' | null>(null)
  const [removing, setRemoving] = useState<VisibleActivity | null>(null)
  const [error, setError] = useState('')
  const sellerId = store.activeRole === 'rep' ? '' : seller
  const search = searchKey(query)
  const records = store.activities.filter(activity => (!type || activity.type === type) && (!sellerId || activity.ownerId === sellerId))
    .map(activity => {
      const deal = store.deals.find(entry => entry.id === activity.dealId)
      const contact = store.contacts.find(entry => entry.id === (activity.contactId ?? deal?.contactId))
      const company = store.companies.find(entry => entry.id === (activity.companyId ?? deal?.companyId ?? contact?.companyId))
      const owner = store.owners.find(entry => entry.id === activity.ownerId)
      return { activity, deal, company, contact, owner, urgency: getActivityUrgency(activity, now) }
    }).filter(({ activity, deal, company, contact, owner }) => !search || searchKey(
      [activity.title, activity.notes, activityTypes[activity.type], deal?.title, company?.name, contact?.name, owner?.name].join(' '),
    ).includes(search)).sort((a, b) => byActivityDate(a.activity, b.activity))
  const filtered = records.filter(record => !urgency || urgency === record.urgency)

  function exportActivities() {
    downloadCsv('nvx-atividades', ['Assunto', 'Tipo', 'Urgência', 'Data', 'Hora', 'Responsável', 'Negócio', 'Empresa', 'Contato', 'Concluída em', 'Observações'],
      filtered.map(({ activity, deal, company, contact, owner, urgency: group }) => [
        activity.title, activityTypes[activity.type], groups[group].title, formatDateBR(activity.dueDate), activity.dueTime,
        owner?.name, deal?.title, company?.name, contact?.name, activity.completedAt, activity.notes,
      ]))
  }

  return <div className="view-stack">
    <div className="page-intro"><div><h1>Atividades</h1><p>Organize os próximos contatos e acompanhe os compromissos da carteira.</p></div>
      <div className="module-actions"><button className="button" type="button" onClick={exportActivities}><Download size={15} /> Exportar CSV</button>
        <button className="button primary" type="button" onClick={() => setEdit('new')}><Plus size={16} /> Nova atividade</button></div></div>
    <div className="metrics-grid">{groupIds.map(id => {
      const { card, icon: Icon } = groups[id]
      const count = records.filter(record => record.urgency === id).length
      return <button type="button" key={id} className="panel module-metric" aria-pressed={urgency === id} onClick={() => setUrgency(urgency === id ? '' : id)}>
        <span className={`metric-icon ${id === 'overdue' && count > 0 ? 'alert-icon' : ''}`}><Icon size={17} /></span>
        <span><span className="module-metric-label">{card}</span><strong className={`numeric ${id === 'overdue' && count > 0 ? 'text-danger' : ''}`}>{count}</strong></span>
      </button>
    })}</div>
    <div className="panel pipeline-controls">
      <Select aria-label="Urgência" value={urgency} onChange={event => setUrgency(event.target.value as ActivityUrgency | '')}>
        <option value="">Todas as urgências</option>{groupIds.map(id => <option key={id} value={id}>{groups[id].title}</option>)}
      </Select>
      <Select aria-label="Tipo de atividade" value={type} onChange={event => setType(event.target.value as ActivityType | '')}>
        <option value="">Todos os tipos</option>{labelOptions(activityTypes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </Select>
      {store.activeRole !== 'rep' && <Select aria-label="Vendedor" value={sellerId} onChange={event => setSeller(event.target.value)}>
        <option value="">Todos os vendedores</option>{store.reps.map(rep => <option key={rep.id} value={rep.id}>{rep.name}</option>)}
      </Select>}
      <SearchField label="Buscar atividades" value={query} onChange={setQuery} />
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {filtered.length === 0 && <section className="panel"><Empty>Nenhuma atividade corresponde aos filtros.</Empty></section>}
    {groupIds.map(id => {
      const rows = filtered.filter(record => record.urgency === id)
      if (!rows.length) return null
      return <section className="panel activity-group" key={id}>
        <header className="panel-heading"><h2>{groups[id].title}</h2><span className="count-pill numeric">{rows.length}</span></header>
        <ul>{rows.map(({ activity, deal, company, contact, owner }) => {
          const Icon = typeIcons[activity.type]
          return <li key={activity.id} className="activity-row">
            <input type="checkbox" checked={activity.done} aria-label={`${activity.done ? 'Reabrir' : 'Concluir'} ${activity.title}`} onChange={event => {
              try {
                if (event.currentTarget.checked) store.completeActivity(activity.id)
                else store.reopenActivity(activity.id)
                setError('')
              } catch (problem) { setError(errorText(problem)) }
            }} />
            <span className={`metric-icon activity-symbol ${id === 'overdue' ? 'alert-icon' : ''}`} title={activityTypes[activity.type]}><Icon size={15} /></span>
            <div className="activity-subject"><strong>{activity.title}</strong><small>{activityTypes[activity.type]}{activity.notes ? ` · ${activity.notes}` : ''}</small></div>
            <div className="activity-links">
              {deal && <button type="button" className="inline-link" onClick={() => onOpenDeal(deal.id)}>{deal.title}<ArrowUpRight size={12} /></button>}
              {(company || contact) && <small>{[company?.name, contact?.name].filter(Boolean).join(' · ')}</small>}
            </div>
            <span className={`activity-date numeric ${id === 'overdue' ? 'text-danger' : ''}`}>{formatDateBR(activity.dueDate)}{activity.dueTime && <small>{activity.dueTime}</small>}</span>
            <OwnerName owner={owner} />
            <span className="row-actions"><button className="button icon-button compact" type="button" aria-label={`Editar ${activity.title}`} onClick={() => setEdit(activity)}><Pencil size={14} /></button>
              <button className="button icon-button compact icon-remove" type="button" aria-label={`Excluir ${activity.title}`} onClick={() => setRemoving(activity)}><Trash2 size={14} /></button></span>
          </li>
        })}</ul>
      </section>
    })}
    {edit && <ActivityFormModal key={edit === 'new' ? 'new' : edit.id} store={store} activity={edit === 'new' ? undefined : edit} now={now} onClose={() => setEdit(null)} />}
    {removing && <ConfirmDialog title="Excluir atividade" label="Excluir atividade" onConfirm={() => store.deleteActivity(removing.id)} onClose={() => setRemoving(null)}>
      <p>A atividade <strong>{removing.title}</strong> será removida da agenda.</p>
    </ConfirmDialog>}
  </div>
}
