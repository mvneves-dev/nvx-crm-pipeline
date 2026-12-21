import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { initials } from '../crmUi'

export function Avatar({ name, color, className = '' }: { name: string; color?: string; className?: string }) {
  return <span className={`avatar ${className}`} style={color ? { backgroundColor: color } : undefined} title={name} aria-label={name}>{initials(name)}</span>
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}</label>
}

export function Select(props: ComponentProps<'select'>) {
  return <select {...props} className={`control ${props.className ?? ''}`} />
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty-message">{children}</p>
}

export function Dialog({ title, children, onClose, drawer = false, description }: {
  title: string; children: ReactNode; onClose: () => void; drawer?: boolean; description?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { dialog?.close() }
  }, [])
  return (
    <dialog ref={ref} className={drawer ? 'dialog drawer' : 'dialog modal'} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="dialog-content">
        <header className="dialog-heading">
          <div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div>
          <button className="button icon-button" type="button" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Progress({ value, label }: { value: number; label: string }) {
  const bounded = Math.min(100, Math.max(0, value))
  return <div className="progress" role="progressbar" aria-label={label} aria-valuenow={bounded} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${bounded}%` }} /></div>
}
