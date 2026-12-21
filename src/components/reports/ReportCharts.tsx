import type { calculatePipelineSummary } from '../../utils/crmMetrics'
import { formatBRL, formatPercent } from '../../utils/crmMetrics'
import { Empty } from '../shared/Controls'

type Conversion = { id: string; name: string; stages: ReturnType<typeof calculatePipelineSummary>['stageTotals'] }

export function ConversionChart({ pipelines }: { pipelines: Conversion[] }) {
  return <section className="panel chart-panel report-chart">
    <header className="panel-heading"><div><h2>Conversão etapa a etapa</h2><p>Negócios que alcançaram a etapa seguinte e seu valor atual.</p></div></header>
    {pipelines.map(({ id, name, stages }) => <div className="conversion-block" key={id}>
      <h3>{name}</h3>
      {stages.length < 2 && <Empty>Adicione outra etapa para medir a conversão.</Empty>}
      {stages.slice(0, -1).map((stage, index) => {
        const next = stages[index + 1]
        const rate = stage.conversionRate
        const label = `${stage.stageName} → ${next?.stageName ?? ''}`
        const valueLabel = rate === null ? 'Histórico insuficiente' : formatPercent(rate)
        return <div className="report-bar-row" key={stage.stageId}>
          <div><strong>{label}</strong><span className="numeric">{valueLabel}</span></div>
          <svg width="100%" height="8" role="img" aria-label={`${label}: ${valueLabel}`}><rect width="100%" height="8" rx="4" fill="#edf3f5" />
            <rect width={`${rate ?? 0}%`} height="8" rx="4" fill="#059669" /></svg>
          <small>{rate === null ? 'Sem taxa apurada' : <><span className="numeric">{stage.advancedCount}/{stage.reachedCount}</span> avançaram · <span className="numeric">{formatBRL(stage.advancedValue)}</span></>}</small>
        </div>
      })}
    </div>)}
  </section>
}

export function LossChart({ reasons }: { reasons: { label: string; count: number; value: number }[] }) {
  const max = Math.max(1, ...reasons.map(reason => reason.count))
  return <section className="panel chart-panel report-chart">
    <header className="panel-heading"><div><h2>Motivos de perda</h2><p>Quantidade de negócios e valor perdido por motivo.</p></div></header>
    {reasons.length === 0 && <Empty>Nenhuma perda no escopo selecionado.</Empty>}
    {reasons.map(reason => <div className="report-bar-row" key={reason.label}>
      <div><strong>{reason.label}</strong><span className="numeric">{reason.count}</span></div>
      <svg width="100%" height="8" role="img" aria-label={`${reason.label}: ${reason.count} negócios`}>
        <rect width="100%" height="8" rx="4" fill="#edf2f7" /><rect width={`${reason.count / max * 100}%`} height="8" rx="4" fill="#758aa3" />
      </svg>
      <small className="numeric">{formatBRL(reason.value)}</small>
    </div>)}
  </section>
}

export function RevenueChart({ slices }: { slices: { label: string; mrr: number; oneTime: number }[] }) {
  const max = Math.max(1, ...slices.map(slice => slice.mrr + slice.oneTime))
  return <section className="panel chart-panel report-chart">
    <header className="panel-heading"><div><h2>Composição de receita</h2><p>Receita recorrente e pontual em ganhos e oportunidades.</p></div></header>
    <div className="chart-legend"><span><i className="legend-weighted" /> MRR</span><span><i /> Pontual / setup</span></div>
    {slices.map(slice => {
      const label = `${slice.label}: ${formatBRL(slice.mrr)} em MRR e ${formatBRL(slice.oneTime)} pontual`
      return <div className="report-bar-row revenue-row" key={slice.label}>
        <div><strong>{slice.label}</strong><span className="numeric">{formatBRL(slice.mrr + slice.oneTime)}</span></div>
        <svg width="100%" height="14" role="img" aria-label={label}><title>{label}</title>
          <rect width="100%" height="14" rx="4" fill="#edf3f5" />
          <rect width={`${(slice.mrr + slice.oneTime) / max * 100}%`} height="14" rx="4" fill="#bdebd9" />
          <rect width={`${slice.mrr / max * 100}%`} height="14" rx="4" fill="#059669" />
        </svg>
        <small>MRR <span className="numeric">{formatBRL(slice.mrr)}</span> · Pontual <span className="numeric">{formatBRL(slice.oneTime)}</span></small>
      </div>
    })}
  </section>
}
