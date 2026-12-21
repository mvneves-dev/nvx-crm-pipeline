import { ArrowDown, ArrowDownUp, ArrowUp, Columns3, List, Search } from 'lucide-react'
import { useState } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { DealPriority, DealStatus } from '../../types/crm'
import { calculateDealValues, calculateWeightedValue, formatBRL, formatDateBR, formatPercent, getDealRottingInfo } from '../../utils/crmMetrics'
import { calendarDay } from '../../utils/crmDates'
import { labelOptions, closedStageDays, errorText, priorities, searchKey, statuses } from '../crmUi'
import type { VisiblePipeline } from '../crmUi'
import { Avatar, Empty, Select } from '../shared/Controls'
import { DealCard } from './DealCard'

type SortKey = 'total' | 'close' | 'daysInStage'
type Sort = { key: SortKey; descending: boolean }
const dragFormat = 'application/x-nvx-deal'

export function PipelineView({ store, pipeline, onPipeline, onOpenDeal, now }: {
  store: CrmStoreSnapshot; pipeline: VisiblePipeline | undefined; onPipeline: (id: string) => void
  onOpenDeal: (id: string) => void; now: Date
}) {
  const [mode, setMode] = useState<'kanban' | 'list'>('kanban')
  const [seller, setSeller] = useState('')
  const [priority, setPriority] = useState<DealPriority | ''>('')
  const [status, setStatus] = useState<DealStatus | ''>('open')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>({ key: 'total', descending: true })
  const [dragId, setDragId] = useState('')
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  const sellerId = store.activeRole !== 'rep' && store.reps.some(rep => rep.id === seller) ? seller : ''
  const search = searchKey(query)
  const stages = [...(pipeline?.stages ?? [])].sort((a, b) => a.order - b.order)
  const stageNames = new Map(stages.map(stage => [stage.id, stage.name]))
  const companies = new Map(store.companies.map(company => [company.id, company.name]))
  const owners = new Map(store.reps.map(rep => [rep.id, rep]))
  const records = store.deals.filter(deal =>
    deal.pipelineId === pipeline?.id && (!sellerId || deal.ownerId === sellerId)
    && (!priority || deal.priority === priority) && (!status || deal.status === status)
    && (!search || searchKey(`${deal.title} ${companies.get(deal.companyId) ?? ''} ${deal.tags.join(' ')}`).includes(search)),
  ).map(deal => {
    const rotting = getDealRottingInfo(deal, store.pipelines, now)
    return {
      deal, company: companies.get(deal.companyId) ?? 'Empresa',
      ...calculateDealValues(deal), close: calendarDay(deal.expectedCloseDate),
      weighted: calculateWeightedValue(deal, store.pipelines), isRotting: rotting.isRotting,
      daysInStage: deal.status === 'open' ? rotting.daysInStage : closedStageDays(deal),
    }
  })
  const summary = records.reduce((total, row) => ({
    gross: total.gross + row.totalValue, weighted: total.weighted + row.weighted,
    mrr: total.mrr + (row.deal.status === 'open' ? row.mrrValue : 0),
  }), { gross: 0, weighted: 0, mrr: 0 })
  const sorted = [...records].sort((a, b) => {
    const value = sort.key === 'close' ? a.close.localeCompare(b.close)
      : sort.key === 'total' ? a.totalValue - b.totalValue : a.daysInStage - b.daysInStage
    return (sort.descending ? -value : value) || a.deal.title.localeCompare(b.deal.title, 'pt-BR')
  })
  const dragged = records.find(entry => entry.deal.id === dragId && entry.deal.status === 'open')

  function clearDrag() {
    setDragId('')
    setTarget('')
  }

  function sortHeader(label: string, key: SortKey) {
    const active = sort.key === key
    const Icon = active ? sort.descending ? ArrowDown : ArrowUp : ArrowDownUp
    return <th scope="col" aria-sort={active ? sort.descending ? 'descending' : 'ascending' : 'none'}>
      <button type="button" className="table-sort" onClick={() => setSort({ key, descending: active ? !sort.descending : key !== 'close' })}>{label}<Icon size={13} /></button>
    </th>
  }

  return (
    <div className="view-stack">
      <div className="page-intro"><div><h1>Funil de vendas</h1><p>Acompanhe as oportunidades e mova os negócios entre etapas.</p></div>
        <div className="segmented" aria-label="Visualização do funil">
          <button type="button" aria-pressed={mode === 'kanban'} onClick={() => { setMode('kanban'); clearDrag() }}><Columns3 size={16} /> Kanban</button>
          <button type="button" aria-pressed={mode === 'list'} onClick={() => { setMode('list'); clearDrag() }}><List size={16} /> Lista</button>
        </div>
      </div>
      <div className="panel pipeline-controls">
        <Select aria-label="Pipeline" value={pipeline?.id ?? ''} onChange={event => { onPipeline(event.target.value); clearDrag(); setError('') }}>
          {store.pipelines.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select>
        {store.activeRole !== 'rep' && <Select aria-label="Vendedor" value={sellerId} onChange={event => setSeller(event.target.value)}>
          <option value="">Todos os vendedores</option>{store.reps.map(rep => <option key={rep.id} value={rep.id}>{rep.name}</option>)}
        </Select>}
        <Select aria-label="Prioridade" value={priority} onChange={event => setPriority(event.target.value as DealPriority | '')}>
          <option value="">Todas as prioridades</option>{labelOptions(priorities).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select>
        <Select aria-label="Status" value={status} onChange={event => setStatus(event.target.value as DealStatus | '')}>
          <option value="open">Abertos</option><option value="won">Ganhos</option><option value="lost">Perdidos</option><option value="">Todos os status</option>
        </Select>
        <label className="search-input pipeline-search"><span className="sr-only">Buscar no funil</span><Search size={16} />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar no funil" />
        </label>
      </div>
      <dl className="panel pipeline-summary" aria-live="polite">
        <div><dt>Negócios</dt><dd className="numeric">{records.length}</dd></div>
        <div><dt>Total bruto</dt><dd className="numeric">{formatBRL(summary.gross)}</dd></div>
        <div><dt>Valor ponderado</dt><dd className="numeric text-success">{formatBRL(summary.weighted)}</dd></div>
        <div><dt>MRR em aberto</dt><dd className="numeric">{formatBRL(summary.mrr)}</dd></div>
      </dl>
      {error && <p className="form-error" role="alert">{error}</p>}
      {mode === 'kanban' ? (
        <div className="kanban" aria-label="Etapas do pipeline">
          {stages.map(stage => {
            const rows = records.filter(row => row.deal.stageId === stage.id)
            const totals = rows.reduce((acc, row) => ({ gross: acc.gross + row.totalValue, weighted: acc.weighted + row.weighted }), { gross: 0, weighted: 0 })
            return <section key={stage.id} className={`kanban-column ${target === stage.id ? 'drop-target' : ''}`}
              onDragOver={event => {
                if (!dragged || dragged.deal.stageId === stage.id || !event.dataTransfer.types.includes(dragFormat)) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setTarget(stage.id)
              }}
              onDragLeave={event => {
                if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
                setTarget(current => current === stage.id ? '' : current)
              }}
              onDrop={event => {
                if (!dragged || event.dataTransfer.getData(dragFormat) !== dragged.deal.id) return
                event.preventDefault()
                try { store.moveDealStage(dragged.deal.id, stage.id); setError('') } catch (problem) { setError(errorText(problem)) }
                clearDrag()
              }}>
              <header className="kanban-heading">
                <div><h2><i className="stage-dot" style={{ backgroundColor: stage.color }} />{stage.name}</h2><span className="count-pill numeric">{rows.length}</span></div>
                <strong className="numeric">{formatBRL(totals.gross)}</strong>
                <small><span className="numeric">{formatBRL(totals.weighted)}</span> pond. <span aria-hidden="true">·</span> <span className="numeric">{formatPercent(stage.probability)}</span></small>
              </header>
              <div className="kanban-cards">
                {rows.length === 0 && <Empty>Nenhum negócio nesta etapa.</Empty>}
                {rows.map(row => <DealCard key={row.deal.id} deal={row.deal} company={row.company} owner={owners.get(row.deal.ownerId)}
                  total={row.totalValue} mrr={row.mrrValue}
                  activities={store.activities.filter(activity => activity.dealId === row.deal.id)}
                  daysInStage={row.daysInStage} isRotting={row.isRotting} now={now}
                  onClick={() => onOpenDeal(row.deal.id)} onDragEnd={clearDrag}
                  onDragStart={event => {
                    if (row.deal.status !== 'open') { event.preventDefault(); return }
                    setDragId(row.deal.id)
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData(dragFormat, row.deal.id)
                    event.dataTransfer.setData('text/plain', row.deal.title)
                  }} />)}
              </div>
            </section>
          })}
        </div>
      ) : (
        <section className="panel table-panel">
          <table><caption className="sr-only">Negócios no pipeline selecionado</caption><thead><tr>
            <th scope="col">Negócio</th><th scope="col">Etapa</th><th scope="col">Responsável</th><th scope="col">Status</th>
            {sortHeader('Valor', 'total')}{sortHeader('Fechamento previsto', 'close')}{sortHeader('Dias na etapa', 'daysInStage')}
          </tr></thead><tbody>
            {sorted.map(({ deal, company, close, totalValue, daysInStage, isRotting }) => {
              const owner = owners.get(deal.ownerId)
              return <tr key={deal.id} onClick={() => onOpenDeal(deal.id)}>
                <td><button className="table-deal-link" type="button" onClick={event => { event.stopPropagation(); onOpenDeal(deal.id) }}>{deal.title}</button><small>{company}</small></td>
                <td>{stageNames.get(deal.stageId)}</td>
                <td>{owner && <span className="table-owner"><Avatar name={owner.name} color={owner.avatarColor} />{owner.name}</span>}</td>
                <td><span className={`pill status-${deal.status}`}>{statuses[deal.status]}</span></td>
                <td className="numeric">{formatBRL(totalValue)}</td><td className="numeric">{formatDateBR(close)}</td>
                <td className={`numeric ${isRotting ? 'text-warning' : ''}`}>{daysInStage}d</td>
              </tr>
            })}
          </tbody></table>
          {sorted.length === 0 && <Empty>Nenhum negócio corresponde aos filtros.</Empty>}
        </section>
      )}
    </div>
  )
}
