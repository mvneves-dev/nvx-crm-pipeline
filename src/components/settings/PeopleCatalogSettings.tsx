import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { BillingType, ProductCatalogItem, SalesRep } from '../../types/crm'
import { formatBRL, formatPercent } from '../../utils/crmMetrics'
import { errorText } from '../crmUi'
import { Dialog, Empty, Field, Select } from '../shared/Controls'
import { ConfirmDialog, OwnerName, readText } from '../shared/ModuleControls'

function RepEditor({ store, rep, onClose }: { store: CrmStoreSnapshot; rep: SalesRep | undefined; onClose: () => void }) {
  const [error, setError] = useState('')
  const isAdmin = store.activeRole === 'admin'
  const quotaOnly = !isAdmin && rep !== undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const monthlyQuota = Number(readText(data, 'quota'))
    try {
      if (quotaOnly) store.updateRepQuota(rep.id, monthlyQuota)
      else {
        const fields = {
          name: readText(data, 'name'), email: readText(data, 'email'), roleTitle: readText(data, 'role'),
          monthlyQuota, commissionRate: Number(readText(data, 'commission')), avatarColor: readText(data, 'color'),
          active: rep?.id === store.activeRepId || data.has('active'),
        }
        if (rep) store.updateRep(rep.id, fields)
        else store.createRep(fields)
      }
      onClose()
    } catch (problem) { setError(errorText(problem)) }
  }

  return <Dialog title={quotaOnly ? `Meta de ${rep.name}` : rep ? 'Editar vendedor' : 'Novo vendedor'} onClose={onClose}>
    <form className="deal-form" onSubmit={submit}>
      <div className="form-grid">
        {!quotaOnly && <>
          <Field label="Nome"><input className="control" name="name" required defaultValue={rep?.name} /></Field>
          <Field label="E-mail"><input className="control" name="email" type="email" required defaultValue={rep?.email} /></Field>
          <Field label="Cargo"><input className="control" name="role" required defaultValue={rep?.roleTitle} /></Field>
          <Field label="Comissão (%)"><input className="control numeric" name="commission" type="number" min="0" max="100" step="0.01" required defaultValue={rep?.commissionRate ?? 0} /></Field>
          <Field label="Cor do avatar"><input className="control" name="color" type="color" defaultValue={rep?.avatarColor && /^#[\da-f]{6}$/i.test(rep.avatarColor) ? rep.avatarColor : '#059669'} /></Field>
          <label className="checkbox-field"><input type="checkbox" name="active" disabled={rep?.id === store.activeRepId} defaultChecked={rep?.active ?? true} /> Vendedor ativo</label>
        </>}
        <Field label="Meta mensal (R$)" className={quotaOnly ? 'form-wide' : ''}><input className="control numeric" name="quota" type="number" min="0" step="0.01" required defaultValue={rep?.monthlyQuota ?? 0} /></Field>
      </div>
      {rep?.id === store.activeRepId && isAdmin && <p className="form-hint">Troque o usuário ativo na barra lateral para desativar este vendedor.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer"><button type="button" className="button" onClick={onClose}>Cancelar</button><button type="submit" className="button primary">Salvar {quotaOnly ? 'meta' : 'vendedor'}</button></footer>
    </form>
  </Dialog>
}

export function TeamSettings({ store }: { store: CrmStoreSnapshot }) {
  const [editor, setEditor] = useState<SalesRep | 'new' | null>(null)
  return <section className="panel settings-panel">
    <header className="panel-heading"><div><h2>Equipe e metas</h2><p>{store.activeRole === 'manager' ? 'Consulte a equipe e ajuste as metas mensais.' : 'Cadastro de vendedores, metas mensais e taxas de comissão.'}</p></div>
      {store.activeRole === 'admin' && <button className="button primary" type="button" onClick={() => setEditor('new')}><Plus size={15} /> Novo vendedor</button>}</header>
    <div className="table-panel data-table"><table><caption className="sr-only">Vendedores e metas mensais</caption>
      <thead><tr><th scope="col">Vendedor</th><th scope="col">Cargo</th><th scope="col">Meta mensal</th><th scope="col">Comissão</th><th scope="col">Situação</th>
        {store.activeRole !== 'rep' && <th scope="col">Ações</th>}</tr></thead>
      <tbody>{store.reps.map(rep => <tr key={rep.id}>
        <td><OwnerName owner={rep} /><small>{rep.email}</small></td><td>{rep.roleTitle}</td>
        <td className="numeric nowrap">{formatBRL(rep.monthlyQuota)}</td><td className="numeric">{formatPercent(rep.commissionRate)}</td>
        <td><span className={`pill ${rep.active ? 'status-won' : 'tone-neutral'}`}>{rep.active ? 'Ativo' : 'Inativo'}</span></td>
        {store.activeRole !== 'rep' && <td><button className="button compact" type="button" onClick={() => setEditor(rep)}><Pencil size={14} />
          {store.activeRole === 'admin' ? 'Editar' : 'Editar meta'}</button></td>}
      </tr>)}</tbody>
    </table></div>
    {editor && <RepEditor store={store} rep={editor === 'new' ? undefined : editor} onClose={() => setEditor(null)} />}
  </section>
}

function CatalogEditor({ store, item, onClose }: {
  store: CrmStoreSnapshot; item: ProductCatalogItem | undefined; onClose: () => void
}) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const fields = {
      code: readText(data, 'code'), name: readText(data, 'name'), category: readText(data, 'category'),
      billingType: readText(data, 'type') as BillingType, defaultPrice: Number(readText(data, 'price')),
    }
    try {
      if (item) store.updateCatalogItem(item.id, fields)
      else store.createCatalogItem(fields)
      onClose()
    } catch (problem) { setError(errorText(problem)) }
  }
  return <Dialog title={item ? 'Editar item do catálogo' : 'Novo item do catálogo'} onClose={onClose}>
    <form className="deal-form" onSubmit={submit}><div className="form-grid">
      <Field label="Nome" className="form-wide"><input className="control" name="name" required defaultValue={item?.name} /></Field>
      <Field label="Código"><input className="control" name="code" required defaultValue={item?.code} /></Field>
      <Field label="Categoria"><input className="control" name="category" required defaultValue={item?.category} /></Field>
      <Field label="Faturamento"><Select name="type" defaultValue={item?.billingType ?? 'pontual'}><option value="recorrente">Recorrente</option><option value="pontual">Pontual</option></Select></Field>
      <Field label="Preço padrão (R$)"><input className="control numeric" name="price" type="number" required min="0" step="0.01" defaultValue={item?.defaultPrice ?? 0} /></Field>
    </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer"><button type="button" className="button" onClick={onClose}>Cancelar</button><button type="submit" className="button primary">Salvar item</button></footer>
    </form>
  </Dialog>
}

export function CatalogSettings({ store }: { store: CrmStoreSnapshot }) {
  const [editor, setEditor] = useState<ProductCatalogItem | 'new' | null>(null)
  const [removing, setRemoving] = useState<ProductCatalogItem | null>(null)
  const allowed = store.activeRole !== 'rep'
  return <section className="panel settings-panel">
    <header className="panel-heading"><div><h2>Catálogo de produtos</h2><p>Preços e condições padrão para novos itens dos negócios.</p></div>
      {allowed && <button className="button primary" type="button" onClick={() => setEditor('new')}><Plus size={15} /> Novo item</button>}</header>
    <div className="table-panel data-table"><table><caption className="sr-only">Catálogo comercial</caption>
      <thead><tr><th scope="col">Código</th><th scope="col">Produto ou serviço</th><th scope="col">Categoria</th><th scope="col">Faturamento</th><th scope="col">Preço padrão</th>
        {allowed && <th scope="col">Ações</th>}</tr></thead>
      <tbody>{store.catalog.map(item => <tr key={item.id}>
        <td className="numeric">{item.code}</td><td><strong>{item.name}</strong></td><td>{item.category}</td>
        <td><span className="pill tone-neutral">{item.billingType === 'recorrente' ? 'Recorrente' : 'Pontual'}</span></td>
        <td className="numeric nowrap">{formatBRL(item.defaultPrice)}</td>
        {allowed && <td><span className="row-actions">
          <button className="button icon-button compact" type="button" aria-label={`Editar ${item.name}`} onClick={() => setEditor(item)}><Pencil size={14} /></button>
          <button className="button icon-button compact icon-remove" type="button" aria-label={`Remover ${item.name}`} onClick={() => setRemoving(item)}><Trash2 size={14} /></button>
        </span></td>}
      </tr>)}</tbody>
    </table>{!store.catalog.length && <Empty>Nenhum produto cadastrado.</Empty>}</div>
    {editor && <CatalogEditor store={store} item={editor === 'new' ? undefined : editor} onClose={() => setEditor(null)} />}
    {removing && <ConfirmDialog title="Remover item do catálogo" label="Remover item" onClose={() => setRemoving(null)} onConfirm={() => store.deleteCatalogItem(removing.id)}>
      <p><strong>{removing.name}</strong> deixará de estar disponível para novas seleções. Os negócios que já usam este item preservam suas condições comerciais.</p>
    </ConfirmDialog>}
  </section>
}
