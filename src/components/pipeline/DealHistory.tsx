import { ArrowRightLeft, CalendarCheck, CirclePlus, Flag, MessageSquare, Plus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { ActivityType, TimelineEvent } from '../../types/crm'
import { localDate } from '../../utils/crmDates'
import { formatDateBR, getActivityUrgency } from '../../utils/crmMetrics'
import { activityTypes, byActivityDate, labelOptions, errorText, urgencyLabels } from '../crmUi'
import type { VisibleDeal } from '../crmUi'
import { Empty, Field, Select } from '../shared/Controls'

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const eventTypes = {
  note: { label: 'Nota', icon: MessageSquare }, stage_change: { label: 'Mudança de etapa', icon: ArrowRightLeft },
  status_change: { label: 'Status atualizado', icon: Flag }, activity_done: { label: 'Atividade concluída', icon: CalendarCheck },
  created: { label: 'Negócio criado', icon: CirclePlus },
} satisfies Record<TimelineEvent['kind'], { label: string; icon: typeof Flag }>

function Timeline({ store, deal }: { store: CrmStoreSnapshot; deal: VisibleDeal }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const events = store.timeline.filter(event => event.dealId === deal.id).reverse()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  return <>
    <form className="note-form" onSubmit={event => {
      event.preventDefault()
      try { store.addDealNote(deal.id, note); setNote(''); setError('') }
      catch (problem) { setError(errorText(problem)) }
    }}>
      <Field label="Nova nota"><textarea className="control" rows={3} value={note} onChange={event => setNote(event.target.value)} placeholder="Registre um contexto ou próximo passo" /></Field>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="inline-actions"><button className="button primary compact" type="submit" disabled={!note.trim()}><Plus size={15} /> Registrar nota</button></div>
    </form>
    {events.length === 0 ? <Empty>Nenhum evento registrado.</Empty> : <ol className="event-list">
      {events.map(event => {
        const { icon: Icon, label } = eventTypes[event.kind]
        const author = store.availableUsers.find(user => user.id === event.authorId)?.name
          ?? store.reps.find(rep => rep.id === event.authorId)?.name ?? 'Equipe comercial'
        return <li key={event.id}><span className="event-icon"><Icon size={15} /></span><div>
          <div className="event-top"><strong>{label}</strong><time className="numeric" dateTime={event.createdAt}>{formatDateBR(event.createdAt)} · {timeFormat.format(new Date(event.createdAt))}</time></div>
          <p>{event.message}</p><small>{author}</small>
        </div></li>
      })}
    </ol>}
  </>
}

function Activities({ store, deal, now }: { store: CrmStoreSnapshot; deal: VisibleDeal; now: Date }) {
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const activities = store.activities.filter(activity => activity.dealId === deal.id).sort((a, b) => Number(a.done) - Number(b.done) || byActivityDate(a, b))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    const dueTime = String(data.get('time') ?? '')
    if (!title) { setError('Informe o assunto da atividade.'); return }
    try {
      store.createActivity({
        dealId: deal.id, companyId: deal.companyId, contactId: deal.contactId, ownerId: deal.ownerId,
        title, type: data.get('type') as ActivityType, dueDate: String(data.get('date') ?? ''),
        ...(dueTime && { dueTime }),
      })
      setError('')
      setFormOpen(false)
    } catch (problem) { setError(errorText(problem)) }
  }

  return <>
    <div className="history-activity-heading"><h3>Atividades vinculadas</h3><button className="button compact" type="button" aria-expanded={formOpen} onClick={() => setFormOpen(open => !open)}><Plus size={15} /> Agendar</button></div>
    {formOpen && <form className="inline-form" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Assunto"><input className="control" required name="title" placeholder="Ex. Revisar proposta" /></Field>
        <Field label="Tipo"><Select name="type">{labelOptions(activityTypes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></Field>
        <Field label="Data"><input className="control numeric" name="date" required type="date" defaultValue={localDate(now)} /></Field>
        <Field label="Horário"><input className="control numeric" name="time" type="time" /></Field>
      </div>
      <div className="inline-actions"><button className="button" type="button" onClick={() => { setFormOpen(false); setError('') }}>Cancelar</button><button className="button primary" type="submit">Salvar atividade</button></div>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {activities.length === 0 ? <Empty>Nenhuma atividade vinculada.</Empty> : <ul className="history-activities">
      {activities.map(activity => {
        const urgency = getActivityUrgency(activity, now)
        return <li key={activity.id}><label className="operation-activity">
          <input type="checkbox" checked={activity.done} onChange={event => {
            try {
              if (event.target.checked) store.completeActivity(activity.id)
              else store.reopenActivity(activity.id)
              setError('')
            } catch (problem) { setError(errorText(problem)) }
          }} />
          <span className="operation-name"><strong>{activity.title}</strong><small>{activityTypes[activity.type]} · <span className="numeric">{formatDateBR(activity.dueDate)}{activity.dueTime ? ` · ${activity.dueTime}` : ''}</span></small></span>
          <span className={`pill activity-${urgency}`}>{urgencyLabels[urgency]}</span>
        </label></li>
      })}
    </ul>}
  </>
}

export function DealHistory({ store, deal, now }: { store: CrmStoreSnapshot; deal: VisibleDeal; now: Date }) {
  const [tab, setTab] = useState<'timeline' | 'activities'>('timeline')
  const activityCount = store.activities.filter(activity => activity.dealId === deal.id).length
  return <section className="panel drawer-panel deal-history">
    <div className="detail-tabs" aria-label="Histórico do negócio">
      <button type="button" aria-pressed={tab === 'timeline'} onClick={() => setTab('timeline')}>Linha do tempo</button>
      <button type="button" aria-pressed={tab === 'activities'} onClick={() => setTab('activities')}>Atividades <span className="count-pill numeric">{activityCount}</span></button>
    </div>
    {tab === 'timeline' ? <Timeline store={store} deal={deal} /> : <Activities store={store} deal={deal} now={now} />}
  </section>
}
