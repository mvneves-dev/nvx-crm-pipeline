import { AlertTriangle, CalendarClock, CalendarDays, Clock3 } from 'lucide-react'
import type { DragEventHandler } from 'react'
import { formatBRL, formatDateBR, getActivityUrgency } from '../../utils/crmMetrics'
import { byActivityDate, priorities, urgencyLabels } from '../crmUi'
import type { VisibleActivity, VisibleDeal, VisibleRep } from '../crmUi'
import { Avatar } from '../shared/Controls'

export function DealCard({ deal, total, mrr, company, owner, activities, daysInStage, isRotting, onClick, onDragStart, onDragEnd, now }: {
  deal: VisibleDeal; total: number; mrr: number; company: string; owner: VisibleRep | undefined
  activities: readonly VisibleActivity[]; daysInStage: number; isRotting: boolean; now: Date
  onClick: () => void; onDragStart: DragEventHandler<HTMLButtonElement>; onDragEnd: () => void
}) {
  const next = activities.filter(activity => !activity.done).sort(byActivityDate)[0]
  const urgency = next ? getActivityUrgency(next, now) : 'none'
  const Icon = urgency === 'overdue' ? CalendarClock : urgency === 'none' ? AlertTriangle : CalendarDays
  const activityDetail = next ? `${next.title} · ${formatDateBR(next.dueDate)}` : 'Nenhuma atividade agendada'
  return (
    <button type="button" className={`deal-card ${isRotting ? 'deal-rotting' : ''}`} onClick={onClick}
      draggable={deal.status === 'open'} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <span className="deal-card-heading"><strong>{deal.title}</strong><span>{company}</span></span>
      <span className="deal-card-value"><b className="numeric">{formatBRL(total)}</b>{mrr > 0 && <span className="pill tone-neutral" title={formatBRL(mrr)}>MRR</span>}</span>
      {isRotting && <span className="deal-rotting-label tone-warning"><Clock3 size={12} /><span className="numeric">{daysInStage}d parado</span></span>}
      <span className="deal-card-footer">
        <span className={`activity-indicator activity-${urgency}`} title={activityDetail}><Icon size={14} />{urgencyLabels[urgency]}</span>
        <span className="deal-card-owner"><span className={`pill priority-${deal.priority}`}>{priorities[deal.priority]}</span>{owner && <Avatar name={owner.name} color={owner.avatarColor} />}</span>
      </span>
    </button>
  )
}
