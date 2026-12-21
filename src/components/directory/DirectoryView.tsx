import { Building2, ContactRound, Download, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { calculateDealValues, formatBRL } from '../../utils/crmMetrics'
import { downloadCsv } from '../../utils/exportCsv'
import { searchKey } from '../crmUi'
import type { DirectorySelection } from '../crmUi'
import { Empty, Select } from '../shared/Controls'
import { ConfirmDialog, OwnerName, SearchField, whatsappHref } from '../shared/ModuleControls'
import { CompanyDetails, ContactDetails, DirectoryModals, companySizes, contactSources } from './DirectoryModals'
import type { DirectoryForm } from './DirectoryModals'

type Tab = DirectorySelection['kind']
type Deletion = DirectorySelection & { name: string }

export function DirectoryView({ store, selection, onSelect, onOpenDeal }: {
  store: CrmStoreSnapshot; selection: DirectorySelection | null; onSelect: (selection: DirectorySelection | null) => void; onOpenDeal: (id: string) => void
}) {
  const [currentTab, setCurrentTab] = useState<Tab>('company')
  const [companyQuery, setCompanyQuery] = useState('')
  const [contactQuery, setContactQuery] = useState('')
  const [size, setSize] = useState('')
  const [segment, setSegment] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [source, setSource] = useState('')
  const [companyFilter, setCompanyFilter] = useState('')
  const [form, setForm] = useState<DirectoryForm | null>(null)
  const [removing, setRemoving] = useState<Deletion | null>(null)
  const tab = selection?.kind ?? currentTab
  const companySearch = searchKey(companyQuery)
  const contactSearch = searchKey(contactQuery)
  const segments = [...new Set(store.companies.map(company => company.segment))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const owners = new Map(store.owners.map(owner => [owner.id, owner]))
  const companiesById = new Map(store.companies.map(company => [company.id, company]))
  const companies = store.companies.filter(company =>
    (!size || company.size === size) && (!segment || company.segment === segment) && (!ownerId || company.ownerId === ownerId)
    && (!companySearch || searchKey(`${company.name} ${company.city} ${company.cnpj ?? ''}`).includes(companySearch)
      || (/^\d+$/.test(companySearch) && company.cnpj?.replace(/\D/g, '').includes(companySearch))),
  ).map(company => {
    const deals = store.deals.filter(deal => deal.companyId === company.id && deal.status === 'open')
    return { company, owner: owners.get(company.ownerId), businessCount: deals.length,
      contactCount: store.contacts.filter(contact => contact.companyId === company.id).length,
      openValue: deals.reduce((total, deal) => total + calculateDealValues(deal).totalValue, 0) }
  }).sort((a, b) => a.company.name.localeCompare(b.company.name, 'pt-BR'))
  const contacts = store.contacts.filter(contact =>
    (!source || contact.source === source) && (!companyFilter || contact.companyId === companyFilter)
    && (!contactSearch || searchKey(`${contact.name} ${contact.email} ${contact.role}`).includes(contactSearch)),
  ).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const canEdit = (id: string) => store.activeRole !== 'rep' || id === store.activeRepId
  const selectedCompany = selection?.kind === 'company' ? companiesById.get(selection.id) : undefined
  const selectedContact = selection?.kind === 'contact' ? store.contacts.find(contact => contact.id === selection.id) : undefined

  function switchTab(next: Tab) {
    setCurrentTab(next)
    onSelect(null)
  }

  function exportDirectory() {
    if (tab === 'company') {
      downloadCsv('nvx-empresas', ['Empresa', 'CNPJ', 'Segmento', 'Porte', 'Cidade', 'Contatos', 'Negócios abertos', 'Valor em aberto (BRL)', 'Responsável'],
        companies.map(({ company, owner, contactCount, businessCount, openValue }) => [
          company.name, company.cnpj, company.segment, company.size, company.city, contactCount, businessCount, openValue, owner?.name,
        ]))
    } else {
      downloadCsv('nvx-contatos', ['Nome', 'Cargo', 'Empresa', 'E-mail', 'Telefone', 'Origem', 'Responsável'], contacts.map(contact => [
        contact.name, contact.role, companiesById.get(contact.companyId)?.name, contact.email, contact.phone, contact.source, owners.get(contact.ownerId)?.name,
      ]))
    }
  }

  return <div className="view-stack">
    <div className="page-intro"><div><h1>Empresas &amp; Contatos</h1><p>Consulte as contas, as pessoas e as oportunidades associadas.</p></div>
      <div className="module-actions"><button className="button" type="button" onClick={exportDirectory}><Download size={15} /> Exportar CSV</button>
        <button className="button primary" type="button" onClick={() => setForm({ kind: tab })}><Plus size={16} /> {tab === 'company' ? 'Nova empresa' : 'Novo contato'}</button></div></div>
    <div className="section-tabs" aria-label="Cadastros">
      <button type="button" aria-pressed={tab === 'company'} onClick={() => switchTab('company')}><Building2 size={16} /> Empresas</button>
      <button type="button" aria-pressed={tab === 'contact'} onClick={() => switchTab('contact')}><ContactRound size={16} /> Contatos</button>
    </div>
    {tab === 'company' ? <>
      <div className="panel pipeline-controls">
        <Select aria-label="Porte da empresa" value={size} onChange={event => setSize(event.target.value)}><option value="">Todos os portes</option>{companySizes.map(value => <option key={value}>{value}</option>)}</Select>
        <Select aria-label="Segmento" value={segment} onChange={event => setSegment(event.target.value)}><option value="">Todos os segmentos</option>{segments.map(value => <option key={value}>{value}</option>)}</Select>
        <Select aria-label="Responsável" value={ownerId} onChange={event => setOwnerId(event.target.value)}><option value="">Todos os responsáveis</option>
          {store.owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name}</option>)}</Select>
        <SearchField label="Buscar por nome, CNPJ ou cidade" value={companyQuery} onChange={setCompanyQuery} />
      </div>
      <section className="panel table-panel data-table"><table><caption className="sr-only">Empresas e negócios abertos</caption>
        <thead><tr><th scope="col">Empresa</th><th scope="col">Segmento</th><th scope="col">Porte</th><th scope="col">Cidade</th>
          <th scope="col">Contatos</th><th scope="col">Negócios abertos</th><th scope="col">Valor em aberto</th><th scope="col">Responsável</th><th scope="col">Ações</th></tr></thead>
        <tbody>{companies.map(({ company, owner, contactCount, businessCount, openValue }) => <tr key={company.id}>
          <td><button className="inline-link" type="button" onClick={() => onSelect({ kind: 'company', id: company.id })}>{company.name}</button>{company.cnpj && <small className="numeric">{company.cnpj}</small>}</td>
          <td>{company.segment}</td><td>{company.size}</td><td>{company.city}</td><td className="numeric">{contactCount}</td><td className="numeric">{businessCount}</td>
          <td className="numeric nowrap">{formatBRL(openValue)}</td><td><OwnerName owner={owner} /></td>
          <td><span className="row-actions"><button className="button icon-button compact" type="button" title="Ver detalhes" aria-label={`Ver detalhes de ${company.name}`} onClick={() => onSelect({ kind: 'company', id: company.id })}><Eye size={14} /></button>
            {canEdit(company.ownerId) && <><button className="button icon-button compact" type="button" aria-label={`Editar ${company.name}`} onClick={() => setForm({ kind: 'company', record: company })}><Pencil size={14} /></button>
              <button className="button icon-button compact icon-remove" type="button" aria-label={`Excluir ${company.name}`} onClick={() => setRemoving({ kind: 'company', id: company.id, name: company.name })}><Trash2 size={14} /></button></>}
          </span></td>
        </tr>)}</tbody></table>{companies.length === 0 && <Empty>Nenhuma empresa corresponde aos filtros.</Empty>}</section>
    </> : <>
      <div className="panel pipeline-controls">
        <Select aria-label="Origem do contato" value={source} onChange={event => setSource(event.target.value)}><option value="">Todas as origens</option>{contactSources.map(value => <option key={value}>{value}</option>)}</Select>
        <Select aria-label="Empresa do contato" value={companyFilter} onChange={event => setCompanyFilter(event.target.value)}><option value="">Todas as empresas</option>
          {store.companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}</Select>
        <SearchField label="Buscar por nome, e-mail ou cargo" value={contactQuery} onChange={setContactQuery} />
      </div>
      <section className="panel table-panel data-table"><table><caption className="sr-only">Contatos comerciais</caption>
        <thead><tr><th scope="col">Nome</th><th scope="col">Cargo</th><th scope="col">Empresa</th><th scope="col">E-mail</th><th scope="col">Telefone</th>
          <th scope="col">Origem</th><th scope="col">Responsável</th><th scope="col">Ações</th></tr></thead>
        <tbody>{contacts.map(contact => {
          const whatsapp = whatsappHref(contact.phone)
          return <tr key={contact.id}><td><button className="inline-link" type="button" onClick={() => onSelect({ kind: 'contact', id: contact.id })}>{contact.name}</button></td>
            <td>{contact.role}</td><td>{companiesById.get(contact.companyId)?.name}</td>
            <td><a className="inline-link" href={`mailto:${contact.email}`}>{contact.email}</a></td>
            <td className="numeric nowrap">{whatsapp ? <a className="inline-link" href={whatsapp} target="_blank" rel="noopener noreferrer">{contact.phone}</a> : contact.phone}</td>
            <td><span className="pill tone-neutral">{contact.source}</span></td><td><OwnerName owner={owners.get(contact.ownerId)} /></td>
            <td><span className="row-actions">{canEdit(contact.ownerId) && <>
              <button className="button icon-button compact" type="button" aria-label={`Editar ${contact.name}`} onClick={() => setForm({ kind: 'contact', record: contact })}><Pencil size={14} /></button>
              <button className="button icon-button compact icon-remove" type="button" aria-label={`Excluir ${contact.name}`} onClick={() => setRemoving({ kind: 'contact', id: contact.id, name: contact.name })}><Trash2 size={14} /></button>
            </>}</span></td>
          </tr>
        })}</tbody></table>{contacts.length === 0 && <Empty>Nenhum contato corresponde aos filtros.</Empty>}</section>
    </>}
    {selectedCompany && <CompanyDetails key={selectedCompany.id} store={store} company={selectedCompany} onClose={() => switchTab('company')} onOpenDeal={onOpenDeal} />}
    {selectedContact && <ContactDetails key={selectedContact.id} store={store} contact={selectedContact} onClose={() => switchTab('contact')} />}
    {form && <DirectoryModals store={store} form={form} onClose={() => setForm(null)} />}
    {removing && <ConfirmDialog title={removing.kind === 'company' ? 'Excluir empresa' : 'Excluir contato'} label="Confirmar exclusão"
      onClose={() => setRemoving(null)} onConfirm={() => {
        if (removing.kind === 'company') store.deleteCompany(removing.id)
        else store.deleteContact(removing.id)
      }}><p><strong>{removing.name}</strong> será removido do diretório. Registros com vínculos ativos precisam ser desvinculados primeiro.</p></ConfirmDialog>}
  </div>
}
