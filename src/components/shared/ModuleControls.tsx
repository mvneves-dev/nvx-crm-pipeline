import { Search } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { errorText } from '../crmUi'
import { Avatar, Dialog, Field, Select } from './Controls'

export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="search-input module-search"><span className="sr-only">{label}</span><Search size={16} />
    <input type="search" value={value} onChange={event => onChange(event.target.value)} placeholder={label} />
  </label>
}

export function OwnerField({ store, ownerId }: { store: CrmStoreSnapshot; ownerId: string }) {
  return <Field label="Responsável"><Select name="owner" defaultValue={ownerId} disabled={store.activeRole === 'rep'} required>
    {store.reps.filter(rep => rep.active || rep.id === ownerId).map(rep => <option key={rep.id} value={rep.id}>{rep.name}</option>)}
  </Select></Field>
}

export function OwnerName({ owner }: { owner: CrmStoreSnapshot['owners'][number] | undefined }) {
  return owner ? <span className="table-owner"><Avatar name={owner.name} color={owner.avatarColor} />{owner.name}</span> : <>—</>
}

export function ConfirmDialog({ title, children, label, onConfirm, onClose }: {
  title: string; children: ReactNode; label: string; onConfirm: () => void; onClose: () => void
}) {
  const [error, setError] = useState('')
  return <Dialog title={title} onClose={onClose}><div className="deal-form">
    <div className="confirm-copy">{children}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="form-footer"><button type="button" className="button" onClick={onClose}>Cancelar</button>
      <button type="button" className="button danger-button" onClick={() => {
        try { onConfirm(); onClose() } catch (problem) { setError(errorText(problem)) }
      }}>{label}</button></footer>
  </div></Dialog>
}

export function readText(data: FormData, field: string): string {
  return String(data.get(field) ?? '').trim()
}

export function whatsappHref(phone: string): string | undefined {
  const digits = phone.replace(/\D/g, '')
  if (!digits) return undefined
  return `https://wa.me/${digits.length === 10 || digits.length === 11 ? `55${digits}` : digits}`
}
