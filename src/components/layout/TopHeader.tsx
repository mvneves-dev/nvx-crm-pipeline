import { Building2, ContactRound, Menu, Plus, Search, SquareKanban, X } from 'lucide-react'
import { useId, useState } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { searchKey, viewTitles } from '../crmUi'
import type { DirectorySelection, ViewId } from '../crmUi'

type SearchResult = { kind: 'deal' | DirectorySelection['kind']; id: string; name: string; subtitle: string }

export function TopHeader({ view, store, onOpenDeal, onOpenDirectory, onNewDeal, onMenu, menuOpen }: {
  view: ViewId; store: CrmStoreSnapshot; onOpenDeal: (id: string) => void
  onOpenDirectory: (selection: DirectorySelection) => void; onNewDeal: () => void; onMenu: () => void; menuOpen: boolean
}) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const inputId = useId()
  const key = searchKey(query)
  const matched = (value: string) => searchKey(value).includes(key)
  const results: SearchResult[] = key.length ? [
    ...store.deals.filter(deal => matched(`${deal.title} ${deal.tags.join(' ')}`)).slice(0, 4)
      .map(deal => ({ kind: 'deal' as const, id: deal.id, name: deal.title, subtitle: 'Negócio' })),
    ...store.companies.filter(company => matched(`${company.name} ${company.segment}`)).slice(0, 3)
      .map(company => ({ kind: 'company' as const, id: company.id, name: company.name, subtitle: 'Empresa' })),
    ...store.contacts.filter(contact => matched(`${contact.name} ${contact.email}`)).slice(0, 3)
      .map(contact => ({ kind: 'contact' as const, id: contact.id, name: contact.name, subtitle: 'Contato' })),
  ] : []
  const showResults = focused && key.length > 0

  function open(result: SearchResult) {
    if (result.kind === 'deal') onOpenDeal(result.id)
    else onOpenDirectory({ kind: result.kind, id: result.id })
    setQuery('')
    setFocused(false)
  }

  return (
    <header className="top-header">
      <div className="top-location">
        <button type="button" className="button icon-button menu-trigger" onClick={onMenu} aria-label="Menu de navegação"
          aria-controls="workspace-sidebar" aria-expanded={menuOpen}><Menu size={19} /></button>
        <span>{viewTitles[view]}</span>
      </div>
      <div className="header-actions">
        <div className="global-search" onFocus={() => setFocused(true)}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
          onKeyDown={event => { if (event.key === 'Escape') setFocused(false) }}>
          <form role="search" className="search-input" onSubmit={event => { event.preventDefault(); if (results[0]) open(results[0]) }}>
            <label htmlFor={inputId} className="sr-only">Busca global</label><Search size={16} />
            <input id={inputId} value={query} onChange={event => { setQuery(event.target.value); setFocused(true) }}
              placeholder="Buscar negócios, empresas ou contatos" autoComplete="off" />
            {query && <button className="search-clear" type="button" onClick={() => setQuery('')} aria-label="Limpar busca"><X size={14} /></button>}
          </form>
          {showResults && <div className="search-results">
            {results.length === 0 && <p className="empty-message">Nenhum resultado encontrado.</p>}
            {results.map(result => {
              const Icon = result.kind === 'deal' ? SquareKanban : result.kind === 'company' ? Building2 : ContactRound
              return <button key={`${result.kind}-${result.id}`} type="button" onClick={() => open(result)}><Icon size={17} /><span><strong>{result.name}</strong><small>{result.subtitle}</small></span></button>
            })}
          </div>}
        </div>
        <button type="button" className="button primary" onClick={onNewDeal}><Plus size={17} /><span>Novo Negócio</span></button>
      </div>
    </header>
  )
}
