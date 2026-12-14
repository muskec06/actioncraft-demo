import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { SimJobStatus, SimulationLogLine, WorkflowConfig, WorkflowJob } from '../engine/types'
import { computeExecutionStages } from '../engine/yamlGenerator'

interface SimulatorViewProps {
  config: WorkflowConfig
}

function nowStamp(): string {
  const d = new Date()
  return d.toTimeString().slice(0, 8)
}

function statusLabel(status: SimJobStatus): string {
  switch (status) {
    case 'queued':
      return 'Sırada'
    case 'running':
      return 'Çalışıyor'
    case 'success':
      return 'Başarılı'
    case 'failed':
      return 'Hatalı'
    case 'skipped':
      return 'Atlandı'
    default:
      return 'Hazır'
  }
}

export function SimulatorView({ config }: SimulatorViewProps) {
  const dag = useMemo(() => computeExecutionStages(config.jobs), [config.jobs])
  const enabledJobs = useMemo(() => config.jobs.filter((j) => j.enabled), [config.jobs])

  const [isRunning, setIsRunning] = useState(false)
  const [injectFailure, setInjectFailure] = useState(false)
  const [selectedJobId, setSelectedJobId] = useState<string>('all')
  const [jobStatuses, setJobStatuses] = useState<Record<string, SimJobStatus>>({})
  const [logs, setLogs] = useState<SimulationLogLine[]>([])
  const [elapsedMs, setElapsedMs] = useState(0)

  const abortRef = useRef<{ cancelled: boolean }>({ cancelled: false })

  useEffect(() => {
    return () => {
      abortRef.current.cancelled = true
    }
  }, [])

  const resetSimulation = () => {
    abortRef.current.cancelled = true
    setIsRunning(false)
    setJobStatuses({})
    setLogs([])
    setElapsedMs(0)
    setSelectedJobId('all')
  }

  const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

  const pushLog = (entry: Omit<SimulationLogLine, 'timestamp'>) => {
    setLogs((prev) => [...prev, { ...entry, timestamp: nowStamp() }])
  }

  const runSimulation = async () => {
    if (isRunning || enabledJobs.length === 0 || dag.hasCycle) return

    abortRef.current.cancelled = true
    const token = { cancelled: false }
    abortRef.current = token

    setIsRunning(true)
    setLogs([])
    setSelectedJobId('all')
    const startedAt = performance.now()

    const initialStatuses: Record<string, SimJobStatus> = {}
    for (const job of enabledJobs) {
      initialStatuses[job.id] = 'queued'
    }
    setJobStatuses(initialStatuses)

    pushLog({
      jobId: 'runner',
      stepName: 'trigger',
      message: `Workflow tetiklendi: "${config.name}" (${enabledJobs.length} job, ${dag.stages.length} aşama)`,
      level: 'info',
    })

    let pipelineFailed = false
    const failTargetId =
      enabledJobs.find((j) => j.id.includes('test'))?.id ?? enabledJobs[0]?.id ?? ''

    for (let stageIdx = 0; stageIdx < dag.stages.length; stageIdx++) {
      if (token.cancelled) return
      const stageJobs = dag.stages[stageIdx]

      if (pipelineFailed) {
        setJobStatuses((prev) => {
          const next = { ...prev }
          for (const job of stageJobs) {
            next[job.id] = 'skipped'
          }
          return next
        })
        for (const job of stageJobs) {
          pushLog({
            jobId: job.id,
            stepName: 'needs',
            message: `Önceki aşama başarısız olduğu için "${job.name}" atlandı.`,
            level: 'error',
          })
        }
        continue
      }

      pushLog({
        jobId: 'scheduler',
        stepName: `stage-${stageIdx + 1}`,
        message: `Aşama ${stageIdx + 1} başlatılıyor (${stageJobs.map((j) => j.id).join(', ')})`,
        level: 'info',
      })

      const results = await Promise.all(
        stageJobs.map(async (job: WorkflowJob) => {
          setJobStatuses((prev) => ({ ...prev, [job.id]: 'running' }))
          const shouldFailThisJob = injectFailure && job.id === failTargetId

          for (let stepIndex = 0; stepIndex < job.steps.length; stepIndex++) {
            if (token.cancelled) return false
            const step = job.steps[stepIndex]
            pushLog({
              jobId: job.id,
              stepName: step.name,
              message: `▶ ${step.name} [${job.runsOn}]`,
              level: 'cmd',
            })

            await sleep(280 + stepIndex * 70)
            if (token.cancelled) return false

            const isFinalStep = stepIndex === job.steps.length - 1
            if (shouldFailThisJob && isFinalStep) {
              pushLog({
                jobId: job.id,
                stepName: step.name,
                message: 'FAIL src/engine/__tests__/workflowEngine.test.ts — Simulated assertion error',
                level: 'error',
              })
              pushLog({
                jobId: job.id,
                stepName: step.name,
                message: 'Process completed with exit code 1.',
                level: 'error',
              })
              setJobStatuses((prev) => ({ ...prev, [job.id]: 'failed' }))
              return false
            }

            for (const line of step.sampleLogs) {
              pushLog({
                jobId: job.id,
                stepName: step.name,
                message: line,
                level: line.startsWith('✓') ? 'success' : 'info',
              })
            }
          }

          setJobStatuses((prev) => ({ ...prev, [job.id]: 'success' }))
          pushLog({
            jobId: job.id,
            stepName: 'complete',
            message: `✓ ${job.name} tamamlandı.`,
            level: 'success',
          })
          return true
        }),
      )

      if (results.some((ok) => !ok)) {
        pipelineFailed = true
      }
      setElapsedMs(Math.round(performance.now() - startedAt))
    }

    if (!token.cancelled) {
      setElapsedMs(Math.round(performance.now() - startedAt))
      pushLog({
        jobId: 'runner',
        stepName: 'summary',
        message: pipelineFailed
          ? 'Pipeline hata ile sonlandı — downstream job’lar koruma amaçlı durduruldu.'
          : '✓ Tüm aşamalar başarıyla geçti. Üretim paketi hazır.',
        level: pipelineFailed ? 'error' : 'success',
      })
      setIsRunning(false)
    }
  }

  const visibleLogs =
    selectedJobId === 'all' ? logs : logs.filter((entry) => entry.jobId === selectedJobId)

  return (
    <div>
      <div className="sim-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            id="btn-run-simulation"
            type="button"
            className="btn-primary"
            disabled={isRunning || enabledJobs.length === 0 || dag.hasCycle}
            onClick={runSimulation}
          >
            {isRunning ? <Loader2 size={14} className="spin" /> : <Play size={14} />}
            {isRunning ? 'Runner Çalışıyor...' : 'Pipeline’ı Simüle Et'}
          </button>

          <button
            id="btn-reset-simulation"
            type="button"
            className="btn-secondary"
            onClick={resetSimulation}
          >
            <RotateCcw size={14} />
            Sıfırla
          </button>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 13,
              color: 'var(--ink-secondary)',
              cursor: 'pointer',
              marginLeft: 6,
            }}
          >
            <input
              id="chk-inject-failure"
              type="checkbox"
              checked={injectFailure}
              onChange={(e) => setInjectFailure(e.target.checked)}
              disabled={isRunning}
            />
            Test hatası enjekte et (fail-fast dene)
          </label>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12.5 }}>
          <span style={{ color: 'var(--ink-secondary)', fontFamily: 'var(--font-mono)' }}>
            Aşama: {dag.stages.length} · Aktif Job: {enabledJobs.length}
          </span>
          {elapsedMs > 0 && (
            <span className="meta-tag">
              <Clock size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              {(elapsedMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      </div>

      <div className="sim-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Bağımlılık Grafiği (DAG Yürütme Akışı)</h2>
            <span className="meta-tag">Filtre için job seçin</span>
          </div>
          <div className="panel-body">
            {dag.hasCycle ? (
              <div className="notice-bar">
                <AlertTriangle size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Döngüsel bağımlılık tespit edildi; simülasyon çalıştırılamıyor.
              </div>
            ) : (
              <div className="dag-stages">
                {dag.stages.map((stage, idx) => (
                  <div className="dag-stage-col" key={`sim-stage-${idx}`}>
                    <div className="dag-stage-label">
                      <span>Aşama {idx + 1}</span>
                      <span>{stage.length > 1 ? 'Paralel' : 'Sıralı'}</span>
                    </div>
                    {stage.map((job) => {
                      const status: SimJobStatus = jobStatuses[job.id] ?? 'idle'
                      return (
                        <button
                          key={job.id}
                          type="button"
                          className={`sim-node ${selectedJobId === job.id ? 'is-selected' : ''}`}
                          onClick={() =>
                            setSelectedJobId((cur) => (cur === job.id ? 'all' : job.id))
                          }
                        >
                          <div className="job-row-top" style={{ marginBottom: 6 }}>
                            <div>
                              <div className="job-name">{job.name}</div>
                              <div className="job-id">{job.id}</div>
                            </div>
                            <span className={`status-pill ${status}`}>
                              {status === 'running' && <Loader2 size={11} className="spin" />}
                              {status === 'success' && <CheckCircle2 size={11} />}
                              {status === 'failed' && <XCircle size={11} />}
                              {statusLabel(status)}
                            </span>
                          </div>
                          <div className="job-meta-row">
                            <span className="meta-tag">{job.runsOn}</span>
                            <span className="meta-tag">{job.steps.length} adım</span>
                            {job.matrixVersions && (
                              <span className="meta-tag accent">
                                matrix ×{job.matrixVersions.length}
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="console-box" aria-label="Canlı runner konsol çıktısı">
          <div className="code-toolbar">
            <div className="code-filepath">
              <Terminal size={14} />
              <span>
                Runner Konsolu{' '}
                {selectedJobId === 'all' ? '(Tüm Job’lar)' : `(Filtre: ${selectedJobId})`}
              </span>
            </div>
            {selectedJobId !== 'all' && (
              <button
                type="button"
                className="btn-ghost-dark"
                onClick={() => setSelectedJobId('all')}
              >
                Tümünü Göster
              </button>
            )}
          </div>

          <div className="console-body">
            {visibleLogs.length === 0 ? (
              <div style={{ color: '#788296' }}>
                Hazır. Paralel job yürütmesini ve gerçek zamanlı adım loglarını görmek için
                &ldquo;Pipeline’ı Simüle Et&rdquo; düğmesine tıklayın.
              </div>
            ) : (
              visibleLogs.map((entry, idx) => (
                <div className="log-row" key={`${entry.timestamp}-${idx}`}>
                  <span className="log-time">{entry.timestamp}</span>
                  <span className="log-job">[{entry.jobId}]</span>
                  <span className={`log-msg ${entry.level}`}>{entry.message}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
