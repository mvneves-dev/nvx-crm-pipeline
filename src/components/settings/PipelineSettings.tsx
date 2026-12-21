import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import type { PipelineStage } from '../../types/crm'
import { formatPercent } from '../../utils/crmMetrics'
import { errorText } from '../crmUi'
import type { VisiblePipeline } from '../crmUi'
import { Dialog, Empty, Field, Select } from '../shared/Controls'
import { ConfirmDialog, readText } from '../shared/ModuleControls'

type StageValues = Omit<PipelineStage, 'id' | 'order'>
type Editor = { kind: 'pipeline'; create: boolean } | { kind: 'stage'; stage?: PipelineStage }
const defaultColor = '#059669'

function readStage(data: FormData): StageValues {
  return { name: readText(data, 'stageName'), probability: Number(readText(data, 'probability')),
    rottingDays: Number(readText(data, 'rottingDays')), color: readText(data, 'color') }
}

function StageFields({ stage }: { stage: PipelineStage | undefined }) {
  const color = stage?.color
  return <>
    <Field label="Nome da etapa" className="form-wide"><input className="control" name="stageName" required defaultValue={stage?.name} /></Field>
    <Field label="Probabilidade (%)"><input className="control numeric" name="probability" type="number" required min="0" max="100" step="any" defaultValue={stage?.probability ?? 15} /></Field>
    <Field label="Limite de estagnação (dias)"><input className="control numeric" name="rottingDays" type="number" required min="0" step="1" defaultValue={stage?.rottingDays ?? 7} /></Field>
    <Field label="Cor da etapa"><input className="control" name="color" type="color" defaultValue={color && /^#[\da-f]{6}$/i.test(color) ? color : defaultColor} /></Field>
  </>
}

function PipelineEditor({ store, pipeline, editor, onClose, onSelect }: {
  store: CrmStoreSnapshot; pipeline: VisiblePipeline; editor: Editor; onClose: () => void; onSelect: (id: string) => void
}) {
  const [error, setError] = useState('')
  const isPipeline = editor.kind === 'pipeline'
  const creating = editor.kind === 'pipeline' ? editor.create : !editor.stage

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      if (editor.kind === 'pipeline') {
        const entry = { name: readText(data, 'name'), description: readText(data, 'description') }
        if (editor.create) onSelect(store.createPipeline({ ...entry, stages: [readStage(data)] }))
        else store.updatePipeline(pipeline.id, entry)
      } else {
        const entry = readStage(data)
        if (editor.stage) store.updateStage(pipeline.id, editor.stage.id, entry)
        else store.createStage(pipeline.id, entry)
      }
      onClose()
    } catch (problem) { setError(errorText(problem)) }
  }

  return <Dialog title={isPipeline ? creating ? 'Novo pipeline' : 'Editar pipeline' : creating ? 'Nova etapa' : 'Editar etapa'} onClose={onClose}>
    <form className="deal-form" onSubmit={submit}>
      {isPipeline && <div className="form-grid">
        <Field label="Nome do pipeline" className="form-wide"><input className="control" name="name" required defaultValue={creating ? '' : pipeline.name} /></Field>
        <Field label="Descrição" className="form-wide"><textarea className="control" name="description" rows={2} defaultValue={creating ? '' : pipeline.description} /></Field>
      </div>}
      {isPipeline && creating && <h3 className="form-subtitle">Primeira etapa</h3>}
      {(creating || !isPipeline) && <div className="form-grid"><StageFields stage={editor.kind === 'stage' ? editor.stage : undefined} /></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer"><button type="button" className="button" onClick={onClose}>Cancelar</button>
        <button type="submit" className="button primary">Salvar {isPipeline ? 'pipeline' : 'etapa'}</button></footer>
    </form>
  </Dialog>
}

function RemoveStage({ pipeline, stage, store, onClose }: {
  pipeline: VisiblePipeline; stage: PipelineStage; store: CrmStoreSnapshot; onClose: () => void
}) {
  const [replacement, setReplacement] = useState('')
  const [error, setError] = useState('')
  const linked = store.deals.filter(deal => deal.pipelineId === pipeline.id && deal.stageId === stage.id).length
  return <Dialog title="Remover etapa" onClose={onClose}>
    <form className="deal-form" onSubmit={event => {
      event.preventDefault()
      try { store.deleteStage(pipeline.id, stage.id, replacement || undefined); onClose() }
      catch (problem) { setError(errorText(problem)) }
    }}>
      <p className="confirm-copy">A etapa <strong>{stage.name}</strong> será removida do pipeline.</p>
      {linked > 0 && <div className="settings-spacing">
        <p className="form-hint"><span className="numeric">{linked}</span> {linked === 1 ? 'negócio vinculado será transferido.' : 'negócios vinculados serão transferidos.'}</p>
        <Field label="Etapa de destino"><Select required value={replacement} onChange={event => setReplacement(event.target.value)}>
          <option value="">Selecione o destino</option>{[...pipeline.stages].sort((a, b) => a.order - b.order).filter(entry => entry.id !== stage.id)
            .map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select></Field>
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="form-footer"><button type="button" className="button" onClick={onClose}>Cancelar</button>
        <button type="submit" className="button danger-button">Remover etapa</button></footer>
    </form>
  </Dialog>
}

export function PipelineSettings({ store }: { store: CrmStoreSnapshot }) {
  const [selected, setSelected] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [remove, setRemove] = useState<PipelineStage | 'pipeline' | null>(null)
  const [error, setError] = useState('')
  const allowed = store.activeRole !== 'rep'
  const pipeline = store.pipelines.find(entry => entry.id === selected) ?? store.pipelines[0]
  if (!pipeline) return <Empty>Nenhum pipeline disponível.</Empty>
  const stages = [...pipeline.stages].sort((a, b) => a.order - b.order)

  function moveStage(id: string, offset: number) {
    if (!pipeline) return
    const order = stages.map(entry => entry.id)
    const from = order.indexOf(id)
    const to = from + offset
    if (from < 0 || to < 0 || to >= order.length) return
    order.splice(from, 1)
    order.splice(to, 0, id)
    try { store.reorderStages(pipeline.id, order); setError('') } catch (problem) { setError(errorText(problem)) }
  }

  return <section className="panel settings-panel">
    <header className="panel-heading"><div><h2>Pipelines e etapas</h2><p>Organize o processo comercial e os limites de estagnação.</p></div>
      {allowed && <button className="button primary" type="button" onClick={() => setEditor({ kind: 'pipeline', create: true })}><Plus size={15} /> Novo pipeline</button>}
    </header>
    <div className="settings-toolbar">
      <Select aria-label="Pipeline em configuração" value={pipeline.id} onChange={event => { setSelected(event.target.value); setError('') }}>
        {store.pipelines.map(value => <option key={value.id} value={value.id}>{value.name}</option>)}
      </Select>
      {allowed && <div className="module-actions"><button className="button" type="button" onClick={() => setEditor({ kind: 'pipeline', create: false })}><Pencil size={14} /> Editar pipeline</button>
        <button className="button icon-remove" type="button" disabled={store.pipelines.length <= 1} onClick={() => setRemove('pipeline')}><Trash2 size={14} /> Excluir pipeline</button>
        <button className="button" type="button" onClick={() => setEditor({ kind: 'stage' })}><Plus size={15} /> Nova etapa</button></div>}
    </div>
    {pipeline.description && <p className="settings-description">{pipeline.description}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="table-panel data-table"><table><caption className="sr-only">Etapas do pipeline</caption>
      <thead><tr><th scope="col">Ordem</th><th scope="col">Etapa</th><th scope="col">Probabilidade</th><th scope="col">Estagnação</th>{allowed && <th scope="col">Ações</th>}</tr></thead>
      <tbody>{stages.map((stage, index) => <tr key={stage.id}>
        <td className="numeric">{stage.order}</td><td><span className="stage-name"><i className="stage-dot" style={{ backgroundColor: stage.color }} />{stage.name}</span></td>
        <td className="numeric">{formatPercent(stage.probability)}</td><td><span className="numeric">{stage.rottingDays}</span> dias</td>
        {allowed && <td><span className="row-actions">
          <button className="button icon-button compact" type="button" disabled={index === 0} aria-label={`Subir ${stage.name}`} onClick={() => moveStage(stage.id, -1)}><ArrowUp size={14} /></button>
          <button className="button icon-button compact" type="button" disabled={index === stages.length - 1} aria-label={`Descer ${stage.name}`} onClick={() => moveStage(stage.id, 1)}><ArrowDown size={14} /></button>
          <button className="button icon-button compact" type="button" aria-label={`Editar ${stage.name}`} onClick={() => setEditor({ kind: 'stage', stage })}><Pencil size={14} /></button>
          <button className="button icon-button compact icon-remove" type="button" disabled={stages.length <= 1} aria-label={`Remover ${stage.name}`} onClick={() => setRemove(stage)}><Trash2 size={14} /></button>
        </span></td>}
      </tr>)}</tbody>
    </table></div>
    {editor && <PipelineEditor store={store} pipeline={pipeline} editor={editor} onSelect={setSelected} onClose={() => setEditor(null)} />}
    {remove === 'pipeline' && <ConfirmDialog title="Excluir pipeline" label="Excluir pipeline" onClose={() => setRemove(null)} onConfirm={() => store.deletePipeline(pipeline.id)}>
      <p>O pipeline <strong>{pipeline.name}</strong> e suas etapas serão removidos. Pipelines com negócios vinculados devem ser esvaziados primeiro.</p>
    </ConfirmDialog>}
    {remove && remove !== 'pipeline' && <RemoveStage store={store} pipeline={pipeline} stage={remove} onClose={() => setRemove(null)} />}
  </section>
}
