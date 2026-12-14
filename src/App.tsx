import {
  Activity,
  AlertCircle,
  CheckCircle2,
  GitBranch,
  Layers,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { SimulatorView } from './components/SimulatorView'
import { TelemetryView } from './components/TelemetryView'
import { YamlViewer } from './components/YamlViewer'
import { clonePreset, WORKFLOW_PRESETS } from './engine/presets'
import type { RunnerOS, WorkflowConfig } from './engine/types'
import { applyAllAuditFixes, applyAuditFix, auditWorkflow } from './engine/workflowAuditor'
import { computeExecutionStages, generateWorkflowYaml } from './engine/yamlGenerator'

type WorkspaceTab = 'builder' | 'simulator' | 'telemetry'

export function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('builder')
  const [config, setConfig] = useState<WorkflowConfig>(() => clonePreset('node-ci'))

  const yamlOutput = useMemo(() => generateWorkflowYaml(config), [config])
  const auditReport = useMemo(() => auditWorkflow(config), [config])
  const dagStages = useMemo(() => computeExecutionStages(config.jobs), [config.jobs])

  const handleSelectPreset = (presetId: string) => {
    setConfig(clonePreset(presetId))
  }

  const toggleTrigger = (key: 'push' | 'pullRequest' | 'workflowDispatch' | 'schedule') => {
    setConfig((prev) => ({
      ...prev,
      triggers: {
        ...prev.triggers,
        [key]: !prev.triggers[key],
      },
    }))
  }

  const toggleGuardrail = (
    key: 'leastPrivilegePermissions' | 'cancelInProgress' | 'enableDependencyCache',
  ) => {
    setConfig((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  const toggleJob = (jobId: string) => {
    setConfig((prev) => ({
      ...prev,
      jobs: prev.jobs.map((job) =>
        job.id === jobId ? { ...job, enabled: !job.enabled } : job,
      ),
    }))
  }

  const changeRunner = (jobId: string, runner: RunnerOS) => {
    setConfig((prev) => ({
      ...prev,
      jobs: prev.jobs.map((job) => (job.id === jobId ? { ...job, runsOn: runner } : job)),
    }))
  }

  const scoreClass =
    auditReport.score >= 85 ? 'grade-a' : auditReport.score >= 65 ? 'grade-b' : 'grade-low'

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Layers size={18} />
            </div>
            <div>
              <div className="brand-title">ActionCraft</div>
              <span className="brand-sub">Remote Dev &amp; GitHub Actions Studio</span>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Çalışma alanı görünümleri">
            <button
              id="tab-builder"
              type="button"
              className={`nav-tab ${activeTab === 'builder' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('builder')}
            >
              <SlidersHorizontal size={14} />
              Tasarımcı &amp; YAML
            </button>
            <button
              id="tab-simulator"
              type="button"
              className={`nav-tab ${activeTab === 'simulator' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('simulator')}
            >
              <PlayCircle size={14} />
              Canlı Simülatör
            </button>
            <button
              id="tab-telemetry"
              type="button"
              className={`nav-tab ${activeTab === 'telemetry' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('telemetry')}
            >
              <Activity size={14} />
              Repo &amp; Uzaktan Akış
            </button>
          </nav>

          <div className="topbar-meta">
            <a
              className="repo-link"
              href="https://github.com/muskec06/actioncraft-demo"
              target="_blank"
              rel="noreferrer"
            >
              <GitBranch size={13} />
              muskec06/actioncraft-demo
            </a>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="hero-strip">
          <div>
            <h1>GitHub Actions İş Akışını Tasarla, Denetle ve Simüle Et</h1>
            <p>{config.description}</p>
          </div>

          <div className="preset-row" role="group" aria-label="Hazır iş akışı şablonları">
            {WORKFLOW_PRESETS.map((preset) => (
              <button
                key={preset.id}
                id={`preset-${preset.id}`}
                type="button"
                className={`preset-btn ${config.id === preset.id ? 'is-selected' : ''}`}
                onClick={() => handleSelectPreset(preset.id)}
              >
                {preset.name.split('—')[0].trim()}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'builder' && (
          <div className="studio-grid">
            <div className="stack">
              {/* Triggers & Guardrails */}
              <section className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Tetikleyiciler &amp; Güvenlik Korumaları</h2>
                  <span className="meta-tag">.github/workflows/{config.fileName}</span>
                </div>
                <div className="panel-body">
                  <div className="control-grid">
                    <button
                      id="toggle-push"
                      type="button"
                      className={`toggle-tile ${config.triggers.push ? 'is-on' : ''}`}
                      onClick={() => toggleTrigger('push')}
                    >
                      <div>
                        <span className="toggle-tile-label">Push Tetikleyici</span>
                        <span className="toggle-tile-sub">main dalına her gönderimde</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>

                    <button
                      id="toggle-pr"
                      type="button"
                      className={`toggle-tile ${config.triggers.pullRequest ? 'is-on' : ''}`}
                      onClick={() => toggleTrigger('pullRequest')}
                    >
                      <div>
                        <span className="toggle-tile-label">Pull Request Kontrolü</span>
                        <span className="toggle-tile-sub">Birleştirme öncesi zorunlu CI</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>

                    <button
                      id="toggle-dispatch"
                      type="button"
                      className={`toggle-tile ${config.triggers.workflowDispatch ? 'is-on' : ''}`}
                      onClick={() => toggleTrigger('workflowDispatch')}
                    >
                      <div>
                        <span className="toggle-tile-label">Manuel Çalıştırma</span>
                        <span className="toggle-tile-sub">GitHub UI üzerinden tek tık</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>

                    <button
                      id="toggle-schedule"
                      type="button"
                      className={`toggle-tile ${config.triggers.schedule ? 'is-on' : ''}`}
                      onClick={() => toggleTrigger('schedule')}
                    >
                      <div>
                        <span className="toggle-tile-label">Zamanlanmış (Cron)</span>
                        <span className="toggle-tile-sub">Periyodik gece / haftalık kontrol</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="inline-fields">
                    <div className="field-group">
                      <label className="field-label" htmlFor="input-branches">
                        Hedef Dallar (virgülle ayırın)
                      </label>
                      <input
                        id="input-branches"
                        type="text"
                        className="text-input"
                        value={config.triggers.pushBranches.join(', ')}
                        onChange={(e) => {
                          const branches = e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                          setConfig((prev) => ({
                            ...prev,
                            triggers: { ...prev.triggers, pushBranches: branches },
                          }))
                        }}
                      />
                    </div>

                    <div className="field-group">
                      <label className="field-label" htmlFor="input-timeout">
                        Job Zaman Aşımı (dakika)
                      </label>
                      <input
                        id="input-timeout"
                        type="number"
                        min={0}
                        max={120}
                        className="text-input"
                        value={config.defaultTimeoutMinutes ?? ''}
                        placeholder="Belirtilmedi"
                        onChange={(e) => {
                          const parsed = Number(e.target.value)
                          setConfig((prev) => ({
                            ...prev,
                            defaultTimeoutMinutes:
                              e.target.value === '' || parsed <= 0 ? null : parsed,
                          }))
                        }}
                      />
                    </div>
                  </div>

                  <div className="control-grid" style={{ marginTop: 14 }}>
                    <button
                      id="toggle-permissions"
                      type="button"
                      className={`toggle-tile ${config.leastPrivilegePermissions ? 'is-on' : ''}`}
                      onClick={() => toggleGuardrail('leastPrivilegePermissions')}
                    >
                      <div>
                        <span className="toggle-tile-label">Least-Privilege Token</span>
                        <span className="toggle-tile-sub">permissions: contents: read</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>

                    <button
                      id="toggle-concurrency"
                      type="button"
                      className={`toggle-tile ${config.cancelInProgress ? 'is-on' : ''}`}
                      onClick={() => toggleGuardrail('cancelInProgress')}
                    >
                      <div>
                        <span className="toggle-tile-label">Eski Run İptali</span>
                        <span className="toggle-tile-sub">cancel-in-progress: true</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>

                    <button
                      id="toggle-cache"
                      type="button"
                      className={`toggle-tile ${config.enableDependencyCache ? 'is-on' : ''}`}
                      onClick={() => toggleGuardrail('enableDependencyCache')}
                    >
                      <div>
                        <span className="toggle-tile-label">npm Önbelleği</span>
                        <span className="toggle-tile-sub">Kurulumu %50’ye kadar hızlandır</span>
                      </div>
                      <span className="switch-pill" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </section>

              {/* Pipeline Jobs & Execution Stages */}
              <section className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Job Aşamaları &amp; Runner Seçimi</h2>
                  <span className="meta-tag">
                    {dagStages.stages.length} aşama · {config.jobs.filter((j) => j.enabled).length}/
                    {config.jobs.length} aktif
                  </span>
                </div>
                <div className="panel-body">
                  <div className="stack" style={{ gap: 10 }}>
                    {config.jobs.map((job) => (
                      <div
                        key={job.id}
                        className={`job-row ${job.enabled ? '' : 'is-disabled'}`}
                      >
                        <div className="job-row-top">
                          <div>
                            <div className="job-name">{job.name}</div>
                            <div className="job-id">
                              id: {job.id}
                              {job.needs.length > 0 ? ` · needs: [${job.needs.join(', ')}]` : ' · paralel başlar'}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <select
                              aria-label={`${job.name} runner işletim sistemi`}
                              className="runner-select"
                              value={job.runsOn}
                              onChange={(e) => changeRunner(job.id, e.target.value as RunnerOS)}
                            >
                              <option value="ubuntu-latest">ubuntu-latest</option>
                              <option value="macos-latest">macos-latest</option>
                              <option value="windows-latest">windows-latest</option>
                            </select>
                            <button
                              type="button"
                              className="job-toggle-btn"
                              onClick={() => toggleJob(job.id)}
                            >
                              {job.enabled ? 'Pasifleştir' : 'Etkinleştir'}
                            </button>
                          </div>
                        </div>

                        <div className="job-meta-row">
                          <span className="meta-tag">{job.steps.length} adım</span>
                          {job.matrixVersions && (
                            <span className="meta-tag accent">
                              matrix: {job.matrixKey} ({job.matrixVersions.join(', ')})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Security & Performance Auditor */}
              <section className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">
                    <ShieldCheck size={16} />
                    Otomatik Güvenlik &amp; Performans Denetçisi
                  </h2>
                  {auditReport.issues.some((i) => i.fixable) && (
                    <button
                      id="btn-fix-all-audit"
                      type="button"
                      className="btn-primary"
                      onClick={() => setConfig((prev) => applyAllAuditFixes(prev))}
                    >
                      <Wrench size={13} />
                      Tümünü Tek Tıkla Düzelt
                    </button>
                  )}
                </div>

                <div className="panel-body">
                  <div className="audit-score-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div className={`score-badge ${scoreClass}`}>{auditReport.grade}</div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>
                          İş Akışı Sağlık Puanı: {auditReport.score}/100
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                          {auditReport.passedChecks}/{auditReport.totalChecks} en iyi pratik
                          kontrolünden geçti
                        </div>
                      </div>
                    </div>
                  </div>

                  {auditReport.issues.length === 0 ? (
                    <div className="audit-clean">
                      <CheckCircle2 size={16} />
                      Mükemmel! İş akışı güvenlik, hız ve zaman aşımı standartlarını tam karşılıyor.
                    </div>
                  ) : (
                    <div className="audit-list">
                      {auditReport.issues.map((issue) => (
                        <div className="audit-item" key={issue.id}>
                          <div>
                            <div className="audit-item-title">
                              <AlertCircle
                                size={14}
                                color={
                                  issue.severity === 'error'
                                    ? 'var(--err)'
                                    : issue.severity === 'warning'
                                      ? 'var(--warn)'
                                      : 'var(--accent)'
                                }
                              />
                              {issue.title}
                            </div>
                            <div className="audit-item-detail">{issue.detail}</div>
                          </div>
                          {issue.fixable && (
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => setConfig((prev) => applyAuditFix(prev, issue.id))}
                            >
                              Düzelt
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>

            <YamlViewer fileName={config.fileName} yaml={yamlOutput} />
          </div>
        )}

        {activeTab === 'simulator' && <SimulatorView config={config} />}

        {activeTab === 'telemetry' && <TelemetryView />}
      </main>

      <footer className="app-footer">
        ActionCraft · Antigravity Remote Cloud VM + Gemini + GitHub Actions CI/CD Demo (
        <code>muskec06/actioncraft-demo</code>)
      </footer>
    </div>
  )
}

export default App
