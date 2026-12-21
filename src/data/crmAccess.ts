import type { CrmState } from '../types/crm'

export function canManageTeam(state: CrmState): boolean {
  return state.activeRole === 'admin' || state.activeRole === 'manager'
}

export function requireAdmin(state: CrmState): void {
  if (state.activeRole !== 'admin') throw new Error('Esta ação exige o perfil de administrador.')
}

export function requireTeamAccess(state: CrmState): void {
  if (!canManageTeam(state)) throw new Error('Esta ação exige acesso à gestão comercial.')
}

export function requireOwnership(state: CrmState, ownerId: string): void {
  if (!canManageTeam(state) && ownerId !== state.activeRepId) {
    throw new Error('Seu perfil só pode gerenciar registros da própria carteira.')
  }
}

export function scopedState(state: CrmState): CrmState {
  if (canManageTeam(state)) return state

  const owns = (entry: { ownerId: string }) => entry.ownerId === state.activeRepId
  const deals = state.deals.filter(owns)
  const dealIds = new Set(deals.map(deal => deal.id))
  const activities = state.activities.filter(owns)
  return {
    ...state,
    reps: state.reps.filter(rep => rep.id === state.activeRepId),
    deals,
    activities: activities.map(activity => {
      if (!activity.dealId || dealIds.has(activity.dealId)) return activity
      const { dealId, ...details } = activity
      const deal = state.deals.find(candidate => candidate.id === dealId)
      return deal ? { ...details, companyId: deal.companyId, contactId: deal.contactId } : details
    }),
    timeline: state.timeline.filter(event => dealIds.has(event.dealId)),
  }
}
