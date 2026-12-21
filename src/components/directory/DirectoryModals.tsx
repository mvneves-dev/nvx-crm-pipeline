import { ArrowUpRight, Mail, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { Company, Contact } from '../../types/crm'
import { calculateDealValues, formatBRL } from '../../utils/crmMetrics'
import { errorText, statuses } from '../crmUi'
import { Dialog, Empty, Field, Select } from '../shared/Controls'
import { OwnerField, readText, whatsappHref } from '../shared/ModuleControls'

export const companySizes: Company['size'][] = ['PME', 'Mid-Market', 'Enterprise']
export const contactSources: Contact['source'][] = ['Inbound', 'Outbound', 'Indicação', 'Parceiro', 'Evento']

export type DirectoryForm = { kind: 'company'; record?: Company } | { kind: 'contact'; record?: Contact }

export function DirectoryModals({ store, form, onClose }: { store: CrmStoreSnapshot; form: DirectoryForm; onClose: () => void }) {
  const [error, setError] = useState('')
  const editing = form.record !== undefined
  const isCompany = form.kind === 'company'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const ownerId = store.activeRole === 'rep' ? store.activeRepId : readText(data, 'owner')
    const name = readText(data, 'name')
    if (!name) { setError('Informe o nome.'); return }
    try {
      if (form.kind === 'company') {
        const cnpj = readText(data, 'cnpj')
        const website = readText(data, 'website')
        const entry = { name, ownerId, city: readText(data, 'city'), segment: readText(data, 'segment'), size: readText(data, 'size') as Company['size'] }
        if (form.record) store.updateCompany(form.record.id, { ...entry, cnpj: cnpj || undefined, website: website || undefined })
        else store.createCompany({ ...entry, ...(cnpj && { cnpj }), ...(website && { website }) })
      } else {
        const entry = { name, ownerId, companyId: readText(data, 'company'), role: readText(data, 'role'),
          email: readText(data, 'email'), phone: readText(data, 'phone'), source: readText(data, 'source') as Contact['source'] }
        if (form.record) store.updateContact(form.record.id, entry)
        else store.createContact(entry)
      }
      onClose()
    } catch (problem) { setError(errorText(problem)) }
  }

  return <Dialog title={isCompany ? editing ? 'Editar empresa' : 'Nova empresa' : editing ? 'Editar contato' : 'Novo contato'} onClose={onClose}>
    <form className="deal-form" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Nome" className="form-wide"><input className="control" name="name" required defaultValue={form.record?.name} /></Field>
        {form.kind === 'company' ? <>
          <Field label="CNPJ"><input className="control numeric" name="cnpj" inputMode="numeric" defaultValue={form.record?.cnpj} /></Field>
          <Field label="Cidade"><input className="control" name="city" required defaultValue={form.record?.city} /></Field>
          <Field label="Segmento"><input className="control" name="segment" required defaultValue={form.record?.segment} /></Field>
          <Field label="Porte"><Select name="size" defaultValue={form.record?.size}>{companySizes.map(size => <option key={size}>{size}</option>)}</Select></Field>
          <Field label="Site"><input className="control" name="website" type="url" defaultValue={form.record?.website} placeholder="https://empresa.com.br" /></Field>
        </> : <>
          <Field label="Empresa"><Select name="company" required defaultValue={form.record?.companyId ?? ''}><option value="">Selecione a empresa</option>
            {store.companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
          </Select></Field>
          <Field label="Cargo"><input className="control" name="role" required defaultValue={form.record?.role} /></Field>
          <Field label="E-mail"><input className="control" name="email" type="email" required defaultValue={form.record?.email} /></Field>
          <Field label="Telefone"><input className="control numeric" name="phone" type="tel" required defaultValue={form.record?.phone} /></Field>
          <Field label="Origem"><Select name="source" defaultValue={form.record?.source}>{contactSources.map(source => <option key={source}>{source}</option>)}</Select></Field>
        </>}
        <OwnerField store={store} ownerId={form.record?.ownerId ?? store.activeRepId} />
      </div>
      {!isCompany && !store.companies.length && <p className="form-hint">Cadastre uma empresa para vincular o contato.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer"><button className="button" type="button" onClick={onClose}>Cancelar</button>
        <button className="button primary" type="submit" disabled={!isCompany && !store.companies.length}>Salvar {isCompany ? 'empresa' : 'contato'}</button></footer>
    </form>
  </Dialog>
}

function ContactLinks({ contact }: { contact: Contact }) {
  const whatsapp = whatsappHref(contact.phone)
  return <span className="row-actions"><a className="button compact" href={`mailto:${contact.email}`} aria-label={`Enviar e-mail para ${contact.name}`}><Mail size={14} /> E-mail</a>
    {whatsapp && <a className="button compact" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${contact.name}`}><MessageCircle size={14} /> WhatsApp</a>}</span>
}

export function CompanyDetails({ store, company, onClose, onOpenDeal }: {
  store: CrmStoreSnapshot; company: Company; onClose: () => void; onOpenDeal: (id: string) => void
}) {
  const contacts = store.contacts.filter(contact => contact.companyId === company.id)
  const deals = store.deals.filter(deal => deal.companyId === company.id)
  const owner = store.owners.find(rep => rep.id === company.ownerId)
  return <Dialog title={company.name} description={`${company.segment} · ${company.size} · ${company.city}`} drawer onClose={onClose}>
    <div className="drawer-body">
      <section className="panel drawer-panel"><header className="panel-heading"><h3>Dados da empresa</h3></header>
        <dl className="detail-data">
          <div><dt>Responsável</dt><dd>{owner?.name}</dd></div>
          <div><dt>CNPJ</dt><dd className="numeric">{company.cnpj || '—'}</dd></div>
          {company.website && <div className="form-wide"><dt>Site</dt><dd>{company.website}</dd></div>}
        </dl>
      </section>
      <div className="drawer-grid">
        <section className="panel drawer-panel"><header className="panel-heading"><h3>Contatos</h3><span className="count-pill numeric">{contacts.length}</span></header>
          {contacts.length ? <ul className="module-list">{contacts.map(contact => <li key={contact.id}>
            <span><strong>{contact.name}</strong><small>{contact.role}</small></span><ContactLinks contact={contact} />
          </li>)}</ul> : <Empty>Nenhum contato vinculado.</Empty>}
        </section>
        <section className="panel drawer-panel"><header className="panel-heading"><h3>Negócios no seu escopo</h3><span className="count-pill numeric">{deals.length}</span></header>
          {deals.length ? <ul className="module-list">{deals.map(deal => <li key={deal.id}>
            <span><button className="inline-link" type="button" onClick={() => onOpenDeal(deal.id)}>{deal.title}<ArrowUpRight size={13} /></button>
              <small className="numeric">{formatBRL(calculateDealValues(deal).totalValue)}</small></span>
            <span className={`pill status-${deal.status}`}>{statuses[deal.status]}</span>
          </li>)}</ul> : <Empty>Nenhum negócio vinculado no seu escopo.</Empty>}
        </section>
      </div>
    </div>
  </Dialog>
}

export function ContactDetails({ store, contact, onClose }: { store: CrmStoreSnapshot; contact: Contact; onClose: () => void }) {
  const company = store.companies.find(entry => entry.id === contact.companyId)
  return <Dialog title={contact.name} description={contact.role} onClose={onClose}>
    <div className="deal-form"><dl className="detail-data">
      <div><dt>Empresa</dt><dd>{company?.name ?? '—'}</dd></div>
      <div><dt>Origem</dt><dd>{contact.source}</dd></div>
      <div><dt>E-mail</dt><dd>{contact.email}</dd></div>
      <div><dt>Telefone</dt><dd className="numeric">{contact.phone}</dd></div>
    </dl><div className="contact-links"><ContactLinks contact={contact} /></div></div>
  </Dialog>
}
