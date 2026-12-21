import { Building2, CalendarCheck2, ChartNoAxesCombined, ChevronDown, Columns3, LayoutDashboard, Settings2, TrendingUp, X } from 'lucide-react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { UserRole } from '../../types/crm'
import { labelOptions, roles, viewTitles } from '../crmUi'
import type { ViewId } from '../crmUi'
import { Avatar } from '../shared/Controls'

const nav = [
  ['dashboard', LayoutDashboard], ['pipeline', Columns3], ['activities', CalendarCheck2],
  ['directory', Building2], ['reports', ChartNoAxesCombined], ['settings', Settings2],
] as const

export function Sidebar({ store, view, onView, openDeals, dueActivities, hasOverdue, mobileOpen, onToggle }: {
  store: CrmStoreSnapshot; view: ViewId; onView: (view: ViewId) => void
  openDeals: number; dueActivities: number; hasOverdue: boolean; mobileOpen: boolean; onToggle: () => void
}) {
  const rep = store.reps.find(entry => entry.id === store.activeRepId)
  return (
    <>
      {mobileOpen && <button className="sidebar-scrim" onClick={onToggle} type="button" aria-label="Fechar navegação" />}
      <aside id="workspace-sidebar" className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-icon"><TrendingUp size={20} strokeWidth={2.4} /></span>
          <div><strong>NVX CRM Pipeline</strong><span title={store.workspace.name}>{store.workspace.name === 'NVX CRM Pipeline' ? 'Gestão Comercial B2B' : store.workspace.name}</span></div>
          <button type="button" className="mobile-close" onClick={onToggle} aria-label="Fechar navegação"><X size={19} /></button>
        </div>
        <nav aria-label="Navegação principal">
          <p className="nav-label">Workspace</p>
          {nav.map(([id, Icon]) => (
            <button key={id} type="button" className={`nav-button ${view === id ? 'nav-active' : ''}`} aria-current={view === id ? 'page' : undefined}
              onClick={() => onView(id)}>
              <Icon size={17} strokeWidth={1.85} /><span>{viewTitles[id]}</span>
              {id === 'pipeline' && <span className="nav-count numeric">{openDeals}</span>}
              {id === 'activities' && dueActivities > 0 && <span className={`nav-count numeric ${hasOverdue ? 'nav-overdue' : 'nav-due'}`}>{dueActivities}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-session">
          <p className="nav-label">Sessão de demonstração</p>
          <label className="sidebar-field">
            <span>Perfil</span>
            <span className="sidebar-select"><select value={store.activeRole} onChange={event => store.setActiveRole(event.target.value as UserRole)}>
              {labelOptions(roles).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select><ChevronDown size={13} /></span>
          </label>
          <label className="sidebar-field">
            <span>Usuário ativo</span>
            <span className="sidebar-select"><select value={store.activeRepId} onChange={event => store.setActiveRepId(event.target.value)}>
              {store.availableUsers.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
            </select><ChevronDown size={13} /></span>
          </label>
          {rep && <div className="session-person"><Avatar name={rep.name} color={rep.avatarColor} /><div><strong>{rep.name}</strong><small>{rep.roleTitle}</small></div></div>}
        </div>
      </aside>
    </>
  )
}
