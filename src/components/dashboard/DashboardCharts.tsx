import { useId } from 'react'
import { calculateDealValues, calculatePipelineSummary, calculateWeightedValue, formatBRL, formatPercent } from '../../utils/crmMetrics'
import { calendarDay } from '../../utils/crmDates'
import type { VisibleDeal, VisiblePipeline } from '../crmUi'
import { Empty } from '../shared/Controls'

const currencyCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1,
})
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' })

function ChartLegend() {
  return <div className="chart-legend"><span><i /> Valor bruto</span><span><i className="legend-weighted" /> Ponderado</span></div>
}

export function FunnelChart({ summary, pipeline }: {
  summary: ReturnType<typeof calculatePipelineSummary>; pipeline: VisiblePipeline
}) {
  const maximum = Math.max(1, ...summary.stageTotals.map(stage => stage.totalValue))
  return <>
    <ChartLegend />
    <div className="funnel-chart">
      {summary.stageTotals.map(stage => {
        const definition = pipeline.stages.find(candidate => candidate.id === stage.stageId)
        const details = `${stage.stageName}: ${formatBRL(stage.totalValue)} bruto e ${formatBRL(stage.weightedValue)} ponderado`
        return (
          <div className="funnel-row" key={stage.stageId}>
            <div className="funnel-label"><span><i className="stage-dot" style={{ backgroundColor: definition?.color }} />{stage.stageName}</span><small><b className="numeric">{stage.openCount}</b> {stage.openCount === 1 ? 'negócio' : 'negócios'} <span aria-hidden="true">·</span> <b className="numeric">{formatPercent(definition?.probability ?? 0)}</b></small></div>
            <svg className="funnel-bar" width="100%" height="14" role="img" aria-label={details}>
              <title>{details}</title>
              <rect width="100%" height="14" rx="4" fill="#f1f5f9" />
              <rect width={`${stage.totalValue / maximum * 100}%`} height="14" rx="4" fill="#bdebd9" />
              <rect width={`${stage.weightedValue / maximum * 100}%`} height="14" rx="4" fill="#059669" />
            </svg>
            <span className="funnel-value numeric" title={details}>{currencyCompact.format(stage.totalValue)}</span>
          </div>
        )
      })}
    </div>
  </>
}

export function ForecastChart({ deals, pipelines }: { deals: readonly VisibleDeal[]; pipelines: readonly VisiblePipeline[] }) {
  const titleId = useId()
  const grouped = new Map<string, { gross: number; weighted: number; count: number }>()
  for (const deal of deals) {
    if (deal.status !== 'open') continue
    const key = calendarDay(deal.expectedCloseDate).slice(0, 7)
    const values = grouped.get(key) ?? { gross: 0, weighted: 0, count: 0 }
    values.gross += calculateDealValues(deal).totalValue
    values.weighted += calculateWeightedValue(deal, pipelines)
    values.count += 1
    grouped.set(key, values)
  }
  const months = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b))
  const ticks = 4
  const peak = Math.max(1, ...months.map(([, values]) => values.gross))
  const magnitude = 10 ** Math.floor(Math.log10(peak / ticks))
  const step = Math.ceil(peak / ticks / magnitude) * magnitude
  const width = Math.max(440, 72 + months.length * 82)
  const left = 70
  const end = width - 14
  const top = 13
  const height = 148
  const baseline = top + height
  const groupWidth = (end - left) / Math.max(months.length, 1)

  if (!months.length) return <Empty>Nenhum negócio aberto com previsão no escopo.</Empty>
  return <>
    <ChartLegend />
    <div className="chart-scroll">
      <svg className="forecast-chart" viewBox={`0 0 ${width} 190`} style={{ minWidth: months.length > 5 ? width : undefined }}
        role="img" aria-labelledby={titleId}>
        <title id={titleId}>Valores bruto e ponderado de negócios abertos por mês previsto</title>
        {Array.from({ length: ticks + 1 }, (_, index) => {
          const y = baseline - index * height / ticks
          return <g key={index}><line x1={left} x2={end} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={index ? '3 4' : undefined} /><text x={left - 9} y={y + 3} textAnchor="end">{currencyCompact.format(index * step)}</text></g>
        })}
        {months.map(([key, values], index) => {
          const center = left + groupWidth * (index + 0.5)
          const label = monthLabel.format(new Date(`${key}-01T00:00:00Z`)).replace('.', '').replace(' de ', '/')
          const grossHeight = values.gross / (step * ticks) * height
          const weightedHeight = values.weighted / (step * ticks) * height
          const description = `${label}: ${values.count} negócios, ${formatBRL(values.gross)} bruto e ${formatBRL(values.weighted)} ponderado`
          return <g key={key} role="img" aria-label={description}>
            <title>{description}</title>
            <rect x={center - 24} y={baseline - grossHeight} width="21" height={grossHeight} rx="3" fill="#bdebd9" />
            <rect x={center + 3} y={baseline - weightedHeight} width="21" height={weightedHeight} rx="3" fill="#059669" />
            <text x={center} y={baseline + 19} textAnchor="middle">{label}</text>
          </g>
        })}
      </svg>
    </div>
  </>
}
