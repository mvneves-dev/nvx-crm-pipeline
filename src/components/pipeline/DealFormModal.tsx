import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { DealPriority } from '../../types/crm'
import { calendarDay, localDate } from '../../utils/crmDates'
import { formatBRL } from '../../utils/crmMetrics'
import { labelOptions, errorText, priorities } from '../crmUi'
import type { VisibleDeal } from '../crmUi'
import { Dialog, Field, Select } from '../shared/Controls'

export function DealFormModal({ store, deal, initialPipeline, now, onClose, onSave }: {
  store: CrmStoreSnapshot; deal: VisibleDeal | undefined; initialPipeline: string
  now: Date; onClose: () => void; onSave: (id: string) => void
}) {
  const firstPipeline = store.pipelines.find(entry => entry.id === (deal?.pipelineId ?? initialPipeline)) ?? store.pipelines[0]
  const [pipelineId, setPipelineId] = useState(firstPipeline?.id ?? '')
  const [stageId, setStageId] = useState(deal?.stageId ?? '')
  const [companyId, setCompanyId] = useState(deal?.companyId ?? '')
  const [selectedProducts, setSelectedProducts] = useState<string[]>([])
  const [error, setError] = useState('')
  const stages = [...(store.pipelines.find(entry => entry.id === pipelineId)?.stages ?? [])].sort((a, b) => a.order - b.order)
  const selectedStage = stages.some(stage => stage.id === stageId) ? stageId : stages[0]?.id ?? ''
  const contacts = store.contacts.filter(contact => contact.companyId === companyId)
  const canAssign = store.activeRole !== 'rep'
  const closed = deal !== undefined && deal.status !== 'open'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? '').trim()
    const title = read('title')
    if (!title) { setError('Informe o título do negócio.'); return }
    const changes = {
      title, companyId, contactId: read('contact'), ownerId: canAssign ? read('owner') : store.activeRepId,
      priority: read('priority') as DealPriority, expectedCloseDate: read('closeDate'),
      tags: [...new Set(read('tags').split(',').map(tag => tag.trim()).filter(Boolean))],
    }
    const items = store.catalog.filter(product => selectedProducts.includes(product.id)).map(product => ({
      name: product.name, billingType: product.billingType, quantity: 1, unitPrice: product.defaultPrice, discountPercent: 0,
    }))
    const position = { pipelineId, stageId: selectedStage }
    try {
      if (deal) {
        store.updateDeal(deal.id, changes, { position, additionalItems: items })
        onSave(deal.id)
      } else {
        onSave(store.createDeal({ ...changes, ...position, items }))
      }
    } catch (problem) { setError(errorText(problem)) }
  }

  return <Dialog title={deal ? 'Editar negócio' : 'Novo negócio'} onClose={onClose}>
    <form className="deal-form" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Título do negócio" className="form-wide"><input className="control" name="title" required defaultValue={deal?.title} placeholder="Ex. Expansão de licenças" /></Field>
        <Field label="Pipeline"><Select value={pipelineId} disabled={closed} onChange={event => { setPipelineId(event.target.value); setStageId('') }}>
          {store.pipelines.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select></Field>
        <Field label="Etapa"><Select value={selectedStage} disabled={closed} onChange={event => setStageId(event.target.value)}>
          {stages.map(stage => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
        </Select></Field>
        <Field label="Empresa"><Select required value={companyId} onChange={event => setCompanyId(event.target.value)}>
          <option value="">Selecione uma empresa</option>{store.companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
        </Select></Field>
        <Field label="Contato"><Select key={companyId} required name="contact" defaultValue={companyId === deal?.companyId ? deal?.contactId ?? '' : ''} disabled={!contacts.length}>
          <option value="">{companyId ? 'Selecione um contato' : 'Selecione uma empresa primeiro'}</option>
          {contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
        </Select></Field>
        <Field label="Responsável"><Select name="owner" required disabled={!canAssign} defaultValue={deal?.ownerId ?? store.activeRepId}>
          {store.reps.filter(rep => rep.active || rep.id === deal?.ownerId).map(rep => <option key={rep.id} value={rep.id}>{rep.name}</option>)}
        </Select></Field>
        <Field label="Prioridade"><Select name="priority" defaultValue={deal?.priority ?? 'media'}>
          {labelOptions(priorities).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select></Field>
        <Field label="Fechamento previsto"><input className="control numeric" name="closeDate" required type="date" defaultValue={deal ? calendarDay(deal.expectedCloseDate) : localDate(now)} /></Field>
        <Field label="Tags"><input className="control" name="tags" defaultValue={deal?.tags.join(', ')} placeholder="Separe as tags por vírgulas" /></Field>
      </div>
      {companyId && contacts.length === 0 && <p className="form-hint">Esta empresa não tem contatos visíveis para vincular ao negócio.</p>}
      {store.catalog.length > 0 && <fieldset className="catalog-selection">
        <legend>{deal ? 'Adicionar itens do catálogo' : 'Itens do catálogo'}</legend>
        <div>{store.catalog.map(product => <label key={product.id}>
          <input type="checkbox" checked={selectedProducts.includes(product.id)} onChange={event => {
            const checked = event.target.checked
            setSelectedProducts(current => checked ? [...current, product.id] : current.filter(id => id !== product.id))
          }} />
          <span>{product.name}<small>{product.billingType === 'recorrente' ? 'Recorrente' : 'Pontual'}</small></span>
          <b className="numeric">{formatBRL(product.defaultPrice)}</b>
        </label>)}</div>
      </fieldset>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer">
        <button className="button" type="button" onClick={onClose}>Cancelar</button>
        <button className="button primary" type="submit" disabled={!contacts.length || !selectedStage}>{deal ? 'Salvar alterações' : 'Criar negócio'}</button>
      </footer>
    </form>
  </Dialog>
}
