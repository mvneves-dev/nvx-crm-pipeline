import { Building2, Check, Clock3, Mail, MessageCircle, Pencil, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { calculateDealValues, calculateWeightedValue, formatBRL, formatDateBR, formatPercent, getDealRottingInfo } from '../../utils/crmMetrics'
import { closedStageDays, errorText, priorities, statuses } from '../crmUi'
import type { VisibleDeal } from '../crmUi'
import { Avatar, Dialog, Field, Select } from '../shared/Controls'
import { DealHistory } from './DealHistory'
import { DealProducts } from './DealProducts'

export function DealDetailDrawer({ deal, store, now, onClose, onEdit }: {
  deal: VisibleDeal; store: CrmStoreSnapshot; now: Date; onClose: () => void; onEdit: () => void
}) {
  const [confirmLoss, setConfirmLoss] = useState(false)
  const [choice, setChoice] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const pipeline = store.pipelines.find(entry => entry.id === deal.pipelineId)
  const stages = [...(pipeline?.stages ?? [])].sort((a, b) => a.order - b.order)
  const stageIndex = stages.findIndex(stage => stage.id === deal.stageId)
  const company = store.companies.find(entry => entry.id === deal.companyId)
  const contact = store.contacts.find(entry => entry.id === deal.contactId)
  const owner = store.reps.find(entry => entry.id === deal.ownerId)
  const values = calculateDealValues(deal)
  const weighted = calculateWeightedValue(deal, store.pipelines)
  const rotting = getDealRottingInfo(deal, store.pipelines, now)
  const stageDays = deal.status === 'open' ? rotting.daysInStage : closedStageDays(deal)
  const digits = contact?.phone.replace(/\D/g, '') ?? ''
  const whatsapp = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits

  function run(action: () => void) {
    try { action(); setError(''); return true }
    catch (problem) { setError(errorText(problem)); return false }
  }

  function submitLoss(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const selected = choice === 'custom' ? reason.trim() : store.workspace.defaultLossReasons[Number(choice)]
    if (!selected) { setError('Informe um motivo para a perda.'); return }
    if (run(() => store.markDealLost(deal.id, selected))) {
      setConfirmLoss(false)
      setChoice('')
      setReason('')
    }
  }

  return <Dialog title={deal.title} description={company?.name ?? 'Painel do negócio'} drawer onClose={onClose}>
    <div className="drawer-body">
      <div className="drawer-action-bar">
        <div className="drawer-status"><span className={`pill status-${deal.status}`}>{statuses[deal.status]}</span>
          {deal.closedAt && <span className="numeric">{formatDateBR(deal.closedAt)}</span>}
          {deal.lossReason && <span>{deal.lossReason}</span>}
          <span className={`stage-age ${rotting.isRotting ? 'tone-warning' : 'tone-neutral'}`}><Clock3 size={14} /><span className="numeric">{stageDays}d</span> na etapa{rotting.isRotting && <span> · Estagnado</span>}</span>
        </div>
        <div className="drawer-buttons">
          {deal.status === 'open' ? <>
            <button className="button positive" type="button" onClick={() => { if (run(() => store.markDealWon(deal.id))) setConfirmLoss(false) }}><Check size={16} /> Marcar ganho</button>
            <button className="button" type="button" aria-expanded={confirmLoss} onClick={() => { setConfirmLoss(open => !open); setError('') }}><X size={16} /> Marcar perdido</button>
          </> : <button className="button" type="button" onClick={() => run(() => store.reopenDeal(deal.id))}><RotateCcw size={15} /> Reabrir negócio</button>}
        </div>
      </div>
      {confirmLoss && deal.status === 'open' && <form className="inline-form loss-form" onSubmit={submitLoss}>
        <Field label="Motivo da perda"><Select required value={choice} onChange={event => setChoice(event.target.value)}>
          <option value="">Selecione o motivo</option>
          {store.workspace.defaultLossReasons.map((entry, index) => <option key={entry} value={index}>{entry}</option>)}
          <option value="custom">Outro motivo</option>
        </Select></Field>
        {choice === 'custom' && <Field label="Descreva o motivo"><input className="control" required value={reason} onChange={event => setReason(event.target.value)} /></Field>}
        <div className="inline-actions"><button className="button" type="button" onClick={() => { setConfirmLoss(false); setError('') }}>Cancelar</button><button className="button primary" type="submit">Confirmar perda</button></div>
      </form>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="drawer-stages" aria-label="Etapas do negócio">
        <div className="stages-heading"><h3>{pipeline?.name ?? 'Pipeline'}</h3><span>{deal.status === 'open' ? 'Selecione uma etapa para mover' : 'Etapa no fechamento'}</span></div>
        <div className="stage-track">
          {stages.map((stage, index) => <button key={stage.id} type="button"
            className={`stage-step ${index === stageIndex ? 'stage-current' : index < stageIndex ? 'stage-past' : ''}`}
            aria-current={index === stageIndex ? 'step' : undefined} disabled={deal.status !== 'open' || index === stageIndex}
            onClick={() => run(() => store.moveDealStage(deal.id, stage.id))}>
            <span>{stage.name}</span><small className="numeric">{formatPercent(stage.probability)}</small>
          </button>)}
        </div>
      </section>

      <div className="drawer-grid">
        <div className="drawer-left">
          <section className="panel drawer-panel">
            <header className="panel-heading"><div><h3>Dados do negócio</h3></div><button className="button compact" type="button" onClick={onEdit}><Pencil size={14} /> Editar dados</button></header>
            <dl className="detail-data">
              <div><dt>Empresa</dt><dd><Building2 size={15} />{company?.name}{company && <small>{company.city} · {company.segment}</small>}</dd></div>
              <div><dt>Contato</dt><dd>{contact?.name}{contact && <small>{contact.role}</small>}</dd></div>
              <div><dt>Responsável</dt><dd>{owner && <><Avatar name={owner.name} color={owner.avatarColor} />{owner.name}</>}</dd></div>
              <div><dt>Fechamento previsto</dt><dd className="numeric">{formatDateBR(deal.expectedCloseDate)}</dd></div>
              <div><dt>Prioridade</dt><dd><span className={`pill priority-${deal.priority}`}>{priorities[deal.priority]}</span></dd></div>
              {deal.tags.length > 0 && <div className="form-wide"><dt>Tags</dt><dd className="tag-list">{deal.tags.map((tag, index) => <span key={`${tag}-${index}`} className="pill tone-neutral">{tag}</span>)}</dd></div>}
            </dl>
            {contact && <div className="contact-links">
              <a className="button compact" href={`mailto:${contact.email}`}><Mail size={15} /> E-mail</a>
              {whatsapp && <a className="button compact" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> WhatsApp</a>}
            </div>}
            {deal.notes && <p className="deal-context">{deal.notes}</p>}
          </section>
          <section className="panel drawer-panel">
            <header className="panel-heading"><div><h3>Resumo financeiro</h3></div></header>
            <dl className="detail-finance">{([
              ['Total', values.totalValue], ['Ponderado', weighted], ['MRR', values.mrrValue], ['Pontual', values.oneTimeValue],
            ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="numeric">{formatBRL(value)}</dd></div>)}</dl>
          </section>
          <DealProducts store={store} deal={deal} />
        </div>
        <DealHistory store={store} deal={deal} now={now} />
      </div>
    </div>
  </Dialog>
}
