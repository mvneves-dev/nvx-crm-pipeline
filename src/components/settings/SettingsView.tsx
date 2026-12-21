import { Boxes, Database, Download, Layers3, LockKeyhole, Plus, RotateCcw, Settings2, Trash2, Upload, UsersRound } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CrmStoreSnapshot } from '../../hooks/useCrmStore'
import { downloadFile } from '../../utils/downloadFile'
import { localDate } from '../../utils/crmDates'
import { errorText } from '../crmUi'
import { Empty, Field } from '../shared/Controls'
import { ConfirmDialog, readText } from '../shared/ModuleControls'
import { CatalogSettings, TeamSettings } from './PeopleCatalogSettings'
import { PipelineSettings } from './PipelineSettings'

const sections = [
  ['workspace', 'Workspace e motivos de perda', Settings2],
  ['pipelines', 'Pipelines e etapas', Layers3],
  ['team', 'Equipe e metas', UsersRound],
  ['catalog', 'Catálogo de produtos', Boxes],
  ['backup', 'Backup e dados locais', Database],
] as const
type SettingsTab = typeof sections[number][0]
type Feedback = { kind: 'success' | 'error'; message: string }

function ResultMessage({ result }: { result: Feedback | null }) {
  return result && <p className={result.kind === 'success' ? 'form-success' : 'form-error'} role={result.kind === 'success' ? 'status' : 'alert'}>{result.message}</p>
}

function WorkspaceSettings({ store }: { store: CrmStoreSnapshot }) {
  const [result, setResult] = useState<Feedback | null>(null)
  const [reason, setReason] = useState('')
  const canRename = store.activeRole === 'admin'
  const canManageReasons = store.activeRole !== 'rep'
  const reasons = store.workspace.defaultLossReasons

  function save(action: () => void, message: string): boolean {
    try { action(); setResult({ kind: 'success', message }); return true }
    catch (problem) { setResult({ kind: 'error', message: errorText(problem) }); return false }
  }

  function addReason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = reason.trim()
    if (!name) return
    if (reasons.some(value => value.trim().toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
      setResult({ kind: 'error', message: 'Este motivo já está na lista.' })
      return
    }
    if (save(() => store.setLossReasons([...reasons, name]), 'Motivo adicionado.')) setReason('')
  }

  return <div className="settings-grid">
    <section className="panel settings-panel">
      <header className="panel-heading"><div><h2>Workspace</h2><p>Identificação do ambiente comercial.</p></div></header>
      <form className="settings-spacing" onSubmit={event => {
        event.preventDefault()
        const name = readText(new FormData(event.currentTarget), 'name')
        save(() => store.updateWorkspaceName(name), 'Nome do workspace atualizado.')
      }}>
        <Field label="Nome do workspace"><input className="control" key={store.workspace.name} name="name" required defaultValue={store.workspace.name} readOnly={!canRename} /></Field>
        <Field label="Moeda"><input className="control" value="Real brasileiro (BRL)" readOnly /></Field>
        {canRename && <footer className="inline-actions"><button className="button primary" type="submit">Salvar workspace</button></footer>}
      </form>
    </section>
    <section className="panel settings-panel">
      <header className="panel-heading"><div><h2>Motivos de perda</h2><p>Opções disponíveis ao marcar um negócio como perdido.</p></div></header>
      {canManageReasons && <form className="settings-toolbar reason-form" onSubmit={addReason}>
        <Field label="Novo motivo"><input className="control" required value={reason} onChange={event => setReason(event.target.value)} /></Field>
        <button className="button" type="submit" disabled={!reason.trim()}><Plus size={15} /> Adicionar</button>
      </form>}
      {reasons.length ? <ul className="module-list">{reasons.map(value => <li key={value}><strong>{value}</strong>
        {canManageReasons && <button className="button icon-button compact icon-remove" type="button" aria-label={`Remover motivo ${value}`}
          onClick={() => save(() => store.setLossReasons(reasons.filter(entry => entry !== value)), 'Motivo removido.')}><Trash2 size={14} /></button>}
      </li>)}</ul> : <Empty>Nenhum motivo padrão cadastrado.</Empty>}
    </section>
    <div className="form-wide"><ResultMessage result={result} /></div>
  </div>
}

function BackupSettings({ store }: { store: CrmStoreSnapshot }) {
  const [result, setResult] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const allowed = store.activeRole === 'admin'

  function exportBackup() {
    try {
      const json = store.exportBackup()
      downloadFile(`nvx-crm-backup-${localDate(new Date())}.json`, new Blob([json], { type: 'application/json;charset=utf-8' }))
      setResult({ kind: 'success', message: 'Backup JSON pronto para download.' })
    } catch (problem) { setResult({ kind: 'error', message: errorText(problem) }) }
  }

  async function importBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const file = new FormData(form).get('backup')
    if (!(file instanceof File) || !file.size) {
      setResult({ kind: 'error', message: 'Selecione um arquivo JSON de backup.' })
      return
    }
    setBusy(true)
    setResult(null)
    try {
      store.importBackup(await file.text())
      form.reset()
      setResult({ kind: 'success', message: 'Backup validado e importado. Os dados locais foram atualizados.' })
    } catch (problem) { setResult({ kind: 'error', message: errorText(problem) }) }
    finally { setBusy(false) }
  }

  return <section className="panel settings-panel">
    <header className="panel-heading"><div><h2>Backup e dados locais</h2><p>Os registros deste workspace são mantidos neste navegador.</p></div></header>
    {allowed ? <>
      <div className="settings-item"><div><h3>Exportar cópia do workspace</h3><p>Baixe um arquivo JSON com os cadastros, negócios e configurações.</p></div>
        <button className="button" type="button" disabled={busy} onClick={exportBackup}><Download size={15} /> Exportar backup JSON</button></div>
      <form className="settings-item import-form" onSubmit={importBackup}>
        <div><h3>Importar backup</h3><p>Um backup válido substitui os dados locais, inclusive a sessão ativa.</p></div>
        <Field label="Arquivo JSON"><input className="control" type="file" name="backup" accept=".json,application/json" required disabled={busy} /></Field>
        <button className="button primary" type="submit" disabled={busy}><Upload size={15} /> {busy ? 'Validando backup…' : 'Importar backup JSON'}</button>
      </form>
      <div className="settings-item"><div><h3>Restaurar dados de demonstração</h3><p>Substitua o workspace pela base inicial do CRM.</p></div>
        <button className="button icon-remove" type="button" disabled={busy} onClick={() => setConfirm(true)}><RotateCcw size={15} /> Restaurar dados de demonstração</button></div>
    </> : <p className="access-notice"><LockKeyhole size={15} /> A exportação do workspace, a importação e a restauração são restritas ao administrador.</p>}
    <ResultMessage result={result} />
    {confirm && allowed && <ConfirmDialog title="Restaurar dados de demonstração" label="Confirmar restauração" onClose={() => setConfirm(false)} onConfirm={() => {
      store.resetToSeed()
      setResult({ kind: 'success', message: 'Dados de demonstração restaurados.' })
    }}><p>Os dados e as configurações atuais deste navegador serão substituídos pela base inicial do CRM.</p></ConfirmDialog>}
  </section>
}

export function SettingsView({ store }: { store: CrmStoreSnapshot }) {
  const [tab, setTab] = useState<SettingsTab>('workspace')
  return <div className="view-stack">
    <div className="page-intro"><div><h1>Configurações</h1><p>Gerencie as preferências do workspace e os dados de operação.</p></div></div>
    <div className="section-tabs settings-tabs" aria-label="Configurações do workspace">{sections.map(([id, title, Icon]) =>
      <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}><Icon size={15} />{title}</button>,
    )}</div>
    {store.activeRole === 'rep' && <p className="access-notice"><LockKeyhole size={15} /> As configurações estão disponíveis para consulta com o perfil Vendedor.</p>}
    {tab === 'workspace' ? <WorkspaceSettings store={store} />
      : tab === 'pipelines' ? <PipelineSettings store={store} />
        : tab === 'team' ? <TeamSettings store={store} />
          : tab === 'catalog' ? <CatalogSettings store={store} /> : <BackupSettings store={store} />}
  </div>
}
