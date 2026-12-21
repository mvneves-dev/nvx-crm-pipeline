import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { BillingType, DealProductItem, ProductCatalogItem } from '../../types/crm'
import { formatBRL, formatPercent } from '../../utils/crmMetrics'
import { errorText } from '../crmUi'
import type { VisibleDeal } from '../crmUi'
import { Empty, Field, Select } from '../shared/Controls'

type ItemDraft = Omit<DealProductItem, 'id'>
const blank: ItemDraft = { name: '', billingType: 'pontual', quantity: 1, unitPrice: 0, discountPercent: 0 }

function ItemForm({ item, catalog, onCancel, onSave }: {
  item?: DealProductItem; catalog: readonly ProductCatalogItem[]; onCancel: () => void; onSave: (draft: ItemDraft) => void
}) {
  const [catalogId, setCatalogId] = useState('')
  const [error, setError] = useState('')
  const product = catalog.find(entry => entry.id === catalogId)
  const defaults = item ?? (product ? { ...blank, name: product.name, billingType: product.billingType, unitPrice: product.defaultPrice } : blank)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') ?? '').trim()
    if (!name) { setError('Informe a descrição do item.'); return }
    try {
      onSave({
        name, billingType: data.get('billing') as BillingType, quantity: Number(data.get('quantity')),
        unitPrice: Number(data.get('unitPrice')), discountPercent: Number(data.get('discount')),
      })
    } catch (problem) { setError(errorText(problem)) }
  }

  return <form className="inline-form" onSubmit={submit}>
    {!item && <Field label="Origem"><Select value={catalogId} onChange={event => setCatalogId(event.target.value)}>
      <option value="">Item avulso</option>{catalog.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
    </Select></Field>}
    <div className="form-grid" key={catalogId || item?.id || 'custom'}>
      <Field label="Descrição" className="form-wide"><input className="control" name="name" required defaultValue={defaults.name} /></Field>
      <Field label="Tipo"><Select name="billing" defaultValue={defaults.billingType}><option value="recorrente">Recorrente</option><option value="pontual">Pontual</option></Select></Field>
      <Field label="Quantidade"><input className="control numeric" name="quantity" required type="number" min="1" step="1" defaultValue={defaults.quantity} /></Field>
      <Field label="Preço unitário (R$)"><input className="control numeric" name="unitPrice" required type="number" min="0" step="0.01" defaultValue={defaults.unitPrice} /></Field>
      <Field label="Desconto (%)"><input className="control numeric" name="discount" required type="number" min="0" max="100" step="0.01" defaultValue={defaults.discountPercent} /></Field>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="inline-actions"><button className="button" type="button" onClick={onCancel}>Cancelar</button><button className="button primary" type="submit">Salvar item</button></div>
  </form>
}

export function DealProducts({ deal, store }: { deal: VisibleDeal; store: CrmStoreSnapshot }) {
  const [editor, setEditor] = useState<{ kind: 'new' } | { kind: 'edit'; id: string } | null>(null)
  const [error, setError] = useState('')
  const editing = editor?.kind === 'edit' ? deal.items.find(item => item.id === editor.id) : undefined
  return <section className="panel drawer-panel">
    <header className="panel-heading"><div><h3>Produtos e serviços</h3></div><button className="button compact" type="button" onClick={() => setEditor({ kind: 'new' })}><Plus size={15} /> Adicionar</button></header>
    {deal.items.length === 0 && editor?.kind !== 'new' && <Empty>Nenhum item neste negócio.</Empty>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <ul className="product-list">{deal.items.map(item => <li key={item.id}>
      <div><strong>{item.name}</strong><small><span className="numeric">{item.quantity} × {formatBRL(item.unitPrice)}</span> · {item.billingType === 'recorrente' ? 'Recorrente' : 'Pontual'}{item.discountPercent > 0 && <> · <span className="numeric">{formatPercent(item.discountPercent)} desc.</span></>}</small></div>
      <button className="button icon-button compact" type="button" aria-label={`Editar ${item.name}`} onClick={() => setEditor({ kind: 'edit', id: item.id })}><Pencil size={14} /></button>
      <button className="button icon-button compact icon-remove" type="button" aria-label={`Remover ${item.name}`} onClick={() => {
        try {
          store.removeDealProduct(deal.id, item.id)
          if (editing?.id === item.id) setEditor(null)
          setError('')
        } catch (problem) { setError(errorText(problem)) }
      }}><Trash2 size={14} /></button>
    </li>)}</ul>
    {(editor?.kind === 'new' || editing) && <ItemForm key={editing?.id ?? 'new'} {...editing && { item: editing }} catalog={store.catalog}
      onCancel={() => setEditor(null)} onSave={draft => {
        if (editing) store.updateDealProduct(deal.id, editing.id, draft)
        else store.addDealProduct(deal.id, draft)
        setError('')
        setEditor(null)
      }} />}
  </section>
}
