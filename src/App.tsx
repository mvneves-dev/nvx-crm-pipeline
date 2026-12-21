import { useEffect, useState } from 'react'
import { useCrmStore } from './hooks/useCrmStore'
import { isDue } from './components/crmUi'
import type { DirectorySelection, ViewId } from './components/crmUi'
import { Sidebar } from './components/layout/Sidebar'
import { TopHeader } from './components/layout/TopHeader'
import { DashboardView } from './components/dashboard/DashboardView'
import { PipelineView } from './components/pipeline/PipelineView'
import { DealDetailDrawer } from './components/pipeline/DealDetailDrawer'
import { DealFormModal } from './components/pipeline/DealFormModal'
import { ActivitiesView } from './components/activities/ActivitiesView'
import { DirectoryView } from './components/directory/DirectoryView'
import { ReportsView } from './components/reports/ReportsView'
import { SettingsView } from './components/settings/SettingsView'
import { getActivityUrgency } from './utils/crmMetrics'

type FormState = { kind: 'create' } | { kind: 'edit'; id: string }

export default function App() {
  const store = useCrmStore()
  const [view, setView] = useState<ViewId>('dashboard')
  const [pipelineId, setPipelineId] = useState('')
  const [drawerId, setDrawerId] = useState('')
  const [form, setForm] = useState<FormState | null>(null)
  const [directory, setDirectory] = useState<DirectorySelection | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [, setClock] = useState(() => Date.now())
  const now = new Date()

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  const pipeline = store.pipelines.find(entry => entry.id === pipelineId) ?? store.pipelines[0]
  const drawerDeal = store.deals.find(deal => deal.id === drawerId)
  const editDeal = form?.kind === 'edit' ? store.deals.find(deal => deal.id === form.id) : undefined
  const activitiesDue = store.activities.filter(activity => isDue(activity, now))
  const openDealCount = store.deals.filter(deal => deal.status === 'open').length
  function navigate(next: ViewId) {
    setView(next)
    setMenuOpen(false)
    setDirectory(null)
    window.scrollTo({ top: 0 })
  }

  function renderView() {
    switch (view) {
      case 'dashboard': return <DashboardView store={store} pipeline={pipeline} onPipeline={setPipelineId} onOpenDeal={setDrawerId} now={now} />
      case 'pipeline': return <PipelineView store={store} pipeline={pipeline} onPipeline={setPipelineId} onOpenDeal={setDrawerId} now={now} />
      case 'activities': return <ActivitiesView key={`${store.activeRole}-${store.activeRepId}`} store={store} now={now} onOpenDeal={setDrawerId} />
      case 'directory': return <DirectoryView store={store} selection={directory} onSelect={setDirectory} onOpenDeal={setDrawerId} />
      case 'reports': return <ReportsView store={store} now={now} />
      case 'settings': return <SettingsView store={store} />
    }
  }

  return (
    <div className="app-shell">
      <Sidebar store={store} view={view} onView={navigate} openDeals={openDealCount} dueActivities={activitiesDue.length}
        hasOverdue={activitiesDue.some(activity => getActivityUrgency(activity, now) === 'overdue')} mobileOpen={menuOpen} onToggle={() => setMenuOpen(open => !open)} />
      <div className="workspace">
        <TopHeader key={view} store={store} view={view} menuOpen={menuOpen} onMenu={() => setMenuOpen(open => !open)} onOpenDeal={setDrawerId}
          onOpenDirectory={selection => { navigate('directory'); setDirectory(selection) }} onNewDeal={() => setForm({ kind: 'create' })} />
        <main className="workspace-main">{renderView()}</main>
      </div>
      {drawerDeal && <DealDetailDrawer key={drawerDeal.id} deal={drawerDeal} store={store} now={now} onClose={() => setDrawerId('')}
        onEdit={() => setForm({ kind: 'edit', id: drawerDeal.id })} />}
      {(form?.kind === 'create' || editDeal) && <DealFormModal key={editDeal?.id ?? 'new'} store={store} deal={editDeal}
        initialPipeline={pipeline?.id ?? ''} now={now} onClose={() => setForm(null)}
        onSave={id => { setForm(null); setDrawerId(id) }} />}
    </div>
  )
}
