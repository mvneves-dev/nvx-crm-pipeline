import { CircleDollarSign, Clock3, Download, ReceiptText, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { DAY_MS } from '../../utils/crmDates'
import { calculateDealValues, calculatePipelineSummary, calculateRepPerformance, calculateWeightedValue, formatBRL, formatDateBR, formatPercent } from '../../utils/crmMetrics'
import { downloadCsv } from '../../utils/exportCsv'
import { numberBR, statuses } from '../crmUi'
import { Empty, Progress, Select } from '../shared/Controls'
import { OwnerName } from '../shared/ModuleControls'
import { ConversionChart, LossChart, RevenueChart } from './ReportCharts'

export function ReportsView({ store, now }: { store: CrmStoreSnapshot; now: Date }) {
  const [selection, setSelection] = useState('')
  const pipelineId = store.pipelines.some(pipeline => pipeline.id === selection) ? selection : ''
  const isTeam = store.activeRole !== 'rep'
  const deals = store.deals.filter(deal => !pipelineId || deal.pipelineId === pipelineId)
  const breakdown = deals.map(deal => ({ deal, ...calculateDealValues(deal) }))
  const won = breakdown.filter(row => row.deal.status === 'won')
  const lost = breakdown.filter(row => row.deal.status === 'lost')
  const open = breakdown.filter(row => row.deal.status === 'open')
  const sum = (rows: typeof breakdown) => rows.reduce((total, row) => ({
    mrr: total.mrr + row.mrrValue, oneTime: total.oneTime + row.oneTimeValue,
  }), { mrr: 0, oneTime: 0 })
  const closedRevenue = sum(won)
  const wonValue = closedRevenue.mrr + closedRevenue.oneTime
  const decided = won.length + lost.length
  const cycles = won.flatMap(({ deal }) => {
    if (!deal.closedAt) return []
    const length = (Date.parse(deal.closedAt) - Date.parse(deal.createdAt)) / DAY_MS
    return Number.isFinite(length) && length >= 0 ? [length] : []
  })
  const winRate = decided ? won.length / decided * 100 : undefined
  const averageCycle = cycles.length ? cycles.reduce((total, length) => total + length, 0) / cycles.length : undefined
  const metrics = [
    { label: 'Receita ganha total', value: formatBRL(wonValue), icon: CircleDollarSign },
    { label: isTeam ? 'Win rate global' : 'Win rate da carteira', value: winRate === undefined ? '—' : formatPercent(winRate), icon: TrendingUp },
    { label: 'Ticket médio dos ganhos', value: won.length ? formatBRL(wonValue / won.length) : '—', icon: ReceiptText },
    { label: 'Ciclo médio de vendas', value: averageCycle === undefined ? '—' : `${numberBR.format(averageCycle)} dias`, icon: Clock3 },
  ]
  const losses = new Map<string, { label: string; count: number; value: number }>()
  for (const { deal, totalValue } of lost) {
    const label = deal.lossReason?.trim() || 'Sem motivo registrado'
    const key = label.toLocaleLowerCase('pt-BR')
    const row = losses.get(key) ?? { label, count: 0, value: 0 }
    row.count += 1
    row.value += totalValue
    losses.set(key, row)
  }
  const reasons = [...losses.values()].sort((a, b) => b.count - a.count || b.value - a.value)
  const conversion = store.pipelines.filter(pipeline => !pipelineId || pipelineId === pipeline.id).map(pipeline => ({
    id: pipeline.id, name: pipeline.name, stages: calculatePipelineSummary(store.deals, pipeline, store.timeline).stageTotals,
  }))
  const performance = store.reps.map(rep => ({ rep, ...calculateRepPerformance(rep, deals, store.pipelines, now) }))
    .sort((a, b) => b.quotaAttainment - a.quotaAttainment || b.soldThisMonth - a.soldThisMonth || a.rep.name.localeCompare(b.rep.name, 'pt-BR'))

  function exportDeals() {
    downloadCsv('nvx-relatorio-negocios', ['Negócio', 'Pipeline', 'Etapa', 'Status', 'Empresa', 'Contato', 'Responsável', 'Criado em', 'Previsão', 'Fechado em',
      'Total (BRL)', 'Ponderado (BRL)', 'MRR (BRL)', 'Pontual (BRL)', 'Prioridade', 'Motivo da perda', 'Tags', 'Itens'],
    breakdown.map(({ deal, totalValue, mrrValue, oneTimeValue }) => {
      const pipeline = store.pipelines.find(entry => entry.id === deal.pipelineId)
      return [
        deal.title, pipeline?.name, pipeline?.stages.find(stage => stage.id === deal.stageId)?.name, statuses[deal.status],
        store.companies.find(company => company.id === deal.companyId)?.name, store.contacts.find(contact => contact.id === deal.contactId)?.name,
        store.owners.find(owner => owner.id === deal.ownerId)?.name, formatDateBR(deal.createdAt), formatDateBR(deal.expectedCloseDate),
        deal.closedAt && formatDateBR(deal.closedAt), totalValue, calculateWeightedValue(deal, store.pipelines), mrrValue, oneTimeValue,
        deal.priority, deal.lossReason, deal.tags.join(', '), deal.items.map(item => `${item.quantity} × ${item.name}`).join(' | '),
      ]
    }))
  }

  function exportPerformance() {
    downloadCsv('nvx-performance-equipe', ['Vendedor', 'Meta mensal (BRL)', 'Vendido no mês (BRL)', 'Atingimento (%)', 'Pipeline aberto (BRL)',
      'Ponderado (BRL)', 'Win rate (%)', 'Taxa de comissão (%)', 'Comissão estimada (BRL)'],
    performance.map(row => [row.rep.name, row.rep.monthlyQuota, row.soldThisMonth, row.quotaAttainment, row.openPipeline,
      row.weightedPipeline, row.winRate, row.rep.commissionRate, row.estimatedCommission]))
  }

  return <div className="view-stack">
    <div className="page-intro"><div><h1>Relatórios &amp; Metas</h1><p>Analise resultados, conversão e atingimento das metas comerciais.</p></div></div>
    <div className="panel pipeline-controls report-controls">
      <Select value={pipelineId} aria-label="Pipeline do relatório" onChange={event => setSelection(event.target.value)}>
        <option value="">Todos os pipelines</option>{store.pipelines.map(pipeline => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}
      </Select>
      <div className="module-actions"><button className="button" type="button" onClick={exportDeals}><Download size={15} /> Exportar relatório CSV</button>
        {isTeam && <button className="button" type="button" onClick={exportPerformance}><Download size={15} /> Exportar performance da equipe CSV</button>}</div>
    </div>
    <div className="metrics-grid">{metrics.map(({ label, value, icon: Icon }) => <section className="panel module-metric" key={label}>
      <span className="metric-icon"><Icon size={16} /></span><div><h2 className="module-metric-label">{label}</h2><strong className="numeric">{value}</strong></div>
    </section>)}</div>
    <div className="report-grid">
      <ConversionChart pipelines={conversion} />
      <div className="report-side"><LossChart reasons={reasons} /><RevenueChart slices={[{ label: 'Negócios ganhos', ...closedRevenue }, { label: 'Pipeline aberto', ...sum(open) }]} /></div>
    </div>
    <section className="panel settings-panel"><header className="panel-heading"><div><h2>{isTeam ? 'Ranking, metas e comissões' : 'Meu desempenho'}</h2>
      <p>Meta mensal integral. A receita e a comissão seguem o filtro de pipeline.</p></div></header>
      <div className="table-panel data-table"><table><caption className="sr-only">Desempenho de vendas por responsável</caption>
        <thead><tr><th scope="col">Vendedor</th><th scope="col">Meta mensal</th><th scope="col">Vendido no mês</th><th scope="col">Atingimento</th>
          <th scope="col">Pipeline aberto</th><th scope="col">Valor ponderado</th><th scope="col">Win rate</th><th scope="col">Comissão estimada</th></tr></thead>
        <tbody>{performance.map(row => <tr key={row.rep.id}><td><OwnerName owner={row.rep} />{!row.rep.active && <small>Inativo</small>}</td>
          <td className="numeric nowrap">{formatBRL(row.rep.monthlyQuota)}</td><td className="numeric nowrap">{formatBRL(row.soldThisMonth)}</td>
          <td><div className="attainment-cell"><span className="numeric">{formatPercent(row.quotaAttainment)}</span><Progress value={row.quotaAttainment} label={`Atingimento de ${row.rep.name}`} /></div></td>
          <td className="numeric nowrap">{formatBRL(row.openPipeline)}</td><td className="numeric nowrap">{formatBRL(row.weightedPipeline)}</td>
          <td className="numeric nowrap">{formatPercent(row.winRate)}</td><td className="numeric nowrap">{formatBRL(row.estimatedCommission)}<small>{formatPercent(row.rep.commissionRate)} de comissão</small></td>
        </tr>)}</tbody></table>{!performance.length && <Empty>Nenhum vendedor no escopo.</Empty>}</div>
    </section>
  </div>
}
