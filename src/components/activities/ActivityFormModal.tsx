import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { ActivityType } from '../../types/crm'
import { calendarDay, localDate } from '../../utils/crmDates'
import { activityTypes, errorText, labelOptions } from '../crmUi'
import type { VisibleActivity } from '../crmUi'
import { Dialog, Field, Select } from '../shared/Controls'
import { OwnerField, readText } from '../shared/ModuleControls'

export function ActivityFormModal({ store, activity, now, onClose }: {
  store: CrmStoreSnapshot; activity: VisibleActivity | undefined; now: Date; onClose: () => void
}) {
  const [dealId, setDealId] = useState(activity?.dealId ?? '')
  const [companyId, setCompanyId] = useState(activity?.companyId ?? '')
  const [contactId, setContactId] = useState(activity?.contactId ?? '')
  const [error, setError] = useState('')
  const deal = store.deals.find(entry => entry.id === dealId)
  const restricted = !!activity && store.hiddenActivityDealLinks.includes(activity.id)
  const contacts = store.contacts.filter(contact => !companyId || contact.companyId === companyId)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = readText(data, 'title')
    if (!title) { setError('Informe o assunto da atividade.'); return }
    const dueTime = readText(data, 'time')
    const notes = readText(data, 'notes')
    const item = {
      title, type: readText(data, 'type') as ActivityType, dueDate: readText(data, 'date'),
      ownerId: store.activeRole === 'rep' ? store.activeRepId : readText(data, 'owner'),
    }
    try {
      if (activity) {
        store.updateActivity(activity.id, {
          ...item, dueTime: dueTime || undefined, notes: notes || undefined,
          ...(!restricted && { dealId: deal?.id, companyId: (deal?.companyId ?? companyId) || undefined,
            contactId: (deal?.contactId ?? contactId) || undefined }),
        })
      } else {
        store.createActivity({ ...item, ...(dueTime && { dueTime }), ...(notes && { notes }),
          ...(deal ? { dealId: deal.id, companyId: deal.companyId, contactId: deal.contactId }
            : { ...(companyId && { companyId }), ...(contactId && { contactId }) }),
        })
      }
      onClose()
    } catch (problem) { setError(errorText(problem)) }
  }

  return <Dialog title={activity ? 'Editar atividade' : 'Nova atividade'} onClose={onClose}>
    <form className="deal-form" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Assunto" className="form-wide"><input className="control" name="title" required defaultValue={activity?.title} /></Field>
        <Field label="Tipo"><Select name="type" defaultValue={activity?.type ?? 'ligacao'}>
          {labelOptions(activityTypes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select></Field>
        <OwnerField store={store} ownerId={activity?.ownerId ?? store.activeRepId} />
        <Field label="Data"><input className="control numeric" type="date" name="date" required defaultValue={activity ? calendarDay(activity.dueDate) : localDate(now)} /></Field>
        <Field label="Horário"><input className="control numeric" type="time" name="time" defaultValue={activity?.dueTime} /></Field>
        <Field label="Negócio" className="form-wide"><Select value={restricted ? 'restricted' : dealId} disabled={restricted} onChange={event => {
          const selected = store.deals.find(entry => entry.id === event.target.value)
          setDealId(selected?.id ?? '')
          if (selected) {
            setCompanyId(selected.companyId)
            setContactId(selected.contactId)
          }
        }}>
          {restricted ? <option value="restricted">Negócio fora da sua carteira</option>
            : <><option value="">Sem negócio vinculado</option>{store.deals.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}</>}
        </Select></Field>
        <Field label="Empresa"><Select value={deal?.companyId ?? companyId} disabled={!!deal || restricted} onChange={event => {
          const id = event.target.value
          setCompanyId(id)
          if (id && !store.contacts.some(contact => contact.id === contactId && contact.companyId === id)) setContactId('')
        }}>
          <option value="">Sem empresa vinculada</option>{store.companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
        </Select></Field>
        <Field label="Contato"><Select value={deal?.contactId ?? contactId} disabled={!!deal || restricted} onChange={event => setContactId(event.target.value)}>
          <option value="">Sem contato vinculado</option>{contacts.filter(contact => !deal || contact.id === deal.contactId || contact.companyId === deal.companyId)
            .map(contact => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
        </Select></Field>
        <Field label="Observações" className="form-wide"><textarea className="control" rows={3} name="notes" defaultValue={activity?.notes} /></Field>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer"><button className="button" type="button" onClick={onClose}>Cancelar</button><button className="button primary" type="submit">Salvar atividade</button></footer>
    </form>
  </Dialog>
}
