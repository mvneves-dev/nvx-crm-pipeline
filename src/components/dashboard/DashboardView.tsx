import { Activity, ArrowUpRight, CalendarDays, CalendarRange, CircleDollarSign, Clock3, Layers3, Target, TrendingUp, UsersRound } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { calculateDealValues, calculatePipelineSummary, calculateRepPerformance, calculateWeightedValue, formatBRL, formatDateBR, formatPercent, getActivityUrgency, getDealRottingInfo } from '../../utils/crmMetrics'
import { DAY_MS } from '../../utils/crmDates'
import { byActivityDate, errorText, isDue, numberBR } from '../crmUi'
import type { VisiblePipeline } from '../crmUi'
import { Avatar, Empty, Progress, Select } from '../shared/Controls'
import { ForecastChart, FunnelChart } from './DashboardCharts'

const dateLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

function Metric({ label, icon, value, children }: { label: string; icon: ReactNode; value: string; children: ReactNode }) {
  return <section className="panel metric">
    <div className="metric-top"><h2>{label}</h2><span className="metric-icon">{icon}</span></div>
    <strong className="metric-value numeric">{value}</strong>
    {children}
  </section>
}

export function DashboardView({ store, pipeline, onPipeline, onOpenDeal, now }: {
  store: CrmStoreSnapshot; pipeline: VisiblePipeline | undefined; onPipeline: (id: string) => void
  onOpenDeal: (id: string) => void; now: Date
}) {
  const [seller, setSeller] = useState('')
  const [error, setError] = useState('')
  const canFilter = store.activeRole !== 'rep'
  const sellerId = canFilter && store.reps.some(rep => rep.id === seller) ? seller : ''
  const deals = store.deals.filter(deal => !sellerId || deal.ownerId === sellerId)
  const openDeals = deals.filter(deal => deal.status === 'open')
  const won = deals.filter(deal => deal.status === 'won')
  const closed = deals.length - openDeals.length
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const monthly = won.filter(deal => {
    const closedAt = Date.parse(deal.closedAt ?? '')
    return closedAt >= monthStart && closedAt <= now.getTime()
  }).reduce((total, deal) => {
    const values = calculateDealValues(deal)
    return { mrr: total.mrr + values.mrrValue, oneTime: total.oneTime + values.oneTimeValue }
  }, { mrr: 0, oneTime: 0 })
  const reps = store.reps.filter(rep => sellerId ? rep.id === sellerId : rep.active)
  const quota = reps.reduce((sum, rep) => sum + rep.monthlyQuota, 0)
  const raw = openDeals.reduce((sum, deal) => sum + calculateDealValues(deal).totalValue, 0)
  const weighted = openDeals.reduce((sum, deal) => sum + calculateWeightedValue(deal, store.pipelines), 0)
  const attainment = quota ? (monthly.mrr + monthly.oneTime) / quota * 100 : 0
  const cycles = won.flatMap(deal => deal.closedAt ? [(Date.parse(deal.closedAt) - Date.parse(deal.createdAt)) / DAY_MS] : [])
  const cycle = cycles.length ? cycles.reduce((sum, days) => sum + days, 0) / cycles.length : undefined
  const summary = pipeline ? calculatePipelineSummary(deals, pipeline, store.timeline) : undefined
  const rotting = openDeals.map(deal => ({ deal, ...getDealRottingInfo(deal, store.pipelines, now) }))
    .filter(deal => deal.isRotting).sort((a, b) => b.daysOverdue - a.daysOverdue)
  const due = store.activities.filter(activity => (!sellerId || activity.ownerId === sellerId) && isDue(activity, now)).sort(byActivityDate)
  const team = reps.map(rep => ({ rep, ...calculateRepPerformance(rep, deals, store.pipelines, now) }))
  return (
    <div className="view-stack">
      <section className="page-intro">
        <div><h1>Dashboard comercial</h1><p>Acompanhe a receita, a previsão de fechamento e as prioridades da carteira.</p></div>
        <div className="intro-controls">
          {canFilter && <Select aria-label="Filtrar dashboard por vendedor" value={sellerId} onChange={event => setSeller(event.target.value)}>
            <option value="">Toda a equipe</option>{store.reps.map(rep => <option key={rep.id} value={rep.id}>{rep.name}</option>)}
          </Select>}
          <span className="date-chip"><CalendarDays size={15} /><span className="numeric">{dateLabel.format(now)}</span></span>
        </div>
      </section>
      <div className="metrics-grid">
        <Metric label="Pipeline aberto" icon={<Layers3 size={17} />} value={formatBRL(raw)}>
          <p><span className="numeric text-success">{formatBRL(weighted)}</span> ponderado</p>
        </Metric>
        <Metric label="Vendido no mês" icon={<Target size={17} />} value={formatBRL(monthly.mrr + monthly.oneTime)}>
          <div className="metric-goal"><Progress value={attainment} label="Atingimento da meta mensal" /><span className="numeric">{formatPercent(attainment)}</span></div>
          <p>Meta mensal de <span className="numeric">{formatBRL(quota)}</span></p>
        </Metric>
        <Metric label="Taxa de conversão" icon={<TrendingUp size={17} />} value={closed ? formatPercent(won.length / closed * 100) : '—'}>
          <p>Ciclo médio <span className="numeric">{cycle === undefined ? '—' : `${numberBR.format(cycle)} dias`}</span></p>
        </Metric>
        <Metric label="MRR fechado" icon={<CircleDollarSign size={17} />} value={formatBRL(monthly.mrr)}>
          <p>Receita pontual <span className="numeric">{formatBRL(monthly.oneTime)}</span></p>
        </Metric>
      </div>
      <div className="charts-grid">
        <section className="panel chart-panel"><header className="panel-heading">
          <div><h2>Funil por etapa</h2><p>Valor dos negócios em aberto por etapa</p></div>
          <Select aria-label="Pipeline do gráfico" value={pipeline?.id ?? ''} onChange={event => onPipeline(event.target.value)}>
            {store.pipelines.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </Select>
        </header>{pipeline && summary ? <FunnelChart pipeline={pipeline} summary={summary} /> : <Empty>Nenhum pipeline disponível.</Empty>}</section>
        <section className="panel chart-panel"><header className="panel-heading">
          <div><h2>Previsão de fechamento</h2><p>Receita esperada por mês de fechamento</p></div><CalendarRange size={17} className="panel-heading-icon" />
        </header><ForecastChart deals={openDeals} pipelines={store.pipelines} /></section>
      </div>
      <div className="operations-grid">
        <section className="panel operations-panel"><header className="panel-heading">
          <div className="section-label"><Clock3 className="text-warning" size={17} /><h2>Negócios estagnados</h2></div><span className="count-pill numeric">{rotting.length}</span>
        </header>
          {rotting.length === 0 ? <Empty>Nenhum negócio estagnado.</Empty> : <ul className="operations-list">
            {rotting.map(({ deal, daysOverdue }) => <li key={deal.id}>
              <button className="operation-deal" type="button" onClick={() => onOpenDeal(deal.id)}>
                <span className="operation-name"><strong>{deal.title}</strong><small>{store.companies.find(company => company.id === deal.companyId)?.name}</small></span>
                <span className="pill tone-warning numeric">{daysOverdue}d acima do limite</span><ArrowUpRight size={13} />
              </button>
            </li>)}
          </ul>}
        </section>
        <section className="panel operations-panel"><header className="panel-heading">
          <div className="section-label"><Activity size={17} /><h2>Atividades atrasadas e de hoje</h2></div><span className="count-pill numeric">{due.length}</span>
        </header>
          {error && <p className="form-error" role="alert">{error}</p>}
          {due.length === 0 ? <Empty>Você está em dia com as atividades.</Empty> : <ul className="operations-list">
            {due.map(activity => <li key={activity.id}><label className="operation-activity">
              <input type="checkbox" checked={false} onChange={() => {
                try { store.completeActivity(activity.id); setError('') } catch (problem) { setError(errorText(problem)) }
              }} />
              <span className="operation-name"><strong>{activity.title}</strong><small className={getActivityUrgency(activity, now) === 'overdue' ? 'text-danger numeric' : 'numeric'}>{formatDateBR(activity.dueDate)}{activity.dueTime ? ` · ${activity.dueTime}` : ''}</small></span>
            </label></li>)}
          </ul>}
        </section>
        <section className="panel operations-panel"><header className="panel-heading"><div className="section-label"><UsersRound size={17} /><h2>{canFilter ? 'Termômetro da equipe' : 'Minha meta mensal'}</h2></div></header>
          {team.length === 0 ? <Empty>Nenhum vendedor no escopo.</Empty> : <ul className="team-list">
            {team.map(({ rep, quotaAttainment, soldThisMonth }) => <li key={rep.id}>
              <Avatar name={rep.name} color={rep.avatarColor} /><div className="team-progress">
                <div><strong>{rep.name}</strong><span className="numeric">{formatPercent(quotaAttainment)}</span></div>
                <Progress value={quotaAttainment} label={`Meta de ${rep.name}`} />
                <small className="numeric">{formatBRL(soldThisMonth)} / {formatBRL(rep.monthlyQuota)}</small>
              </div>
            </li>)}
          </ul>}
        </section>
      </div>
    </div>
  )
}
