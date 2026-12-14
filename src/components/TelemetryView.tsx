import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { FALLBACK_TELEMETRY, fetchGitHubTelemetry } from '../engine/githubApi'
import type { GitHubTelemetryResult } from '../engine/githubApi'

function formatRelativeDate(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return `${diffSec} sn önce`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dk önce`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} sa önce`
  return `${Math.floor(diffSec / 86400)} gün önce`
}

export function TelemetryView() {
  const [repoInput, setRepoInput] = useState('muskec06/actioncraft-demo')
  const [telemetry, setTelemetry] = useState<GitHubTelemetryResult>(FALLBACK_TELEMETRY)
  const [loading, setLoading] = useState(false)

  const loadRepo = useCallback(async (slug: string) => {
    setLoading(true)
    const data = await fetchGitHubTelemetry(slug)
    setTelemetry(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRepo('muskec06/actioncraft-demo')
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadRepo])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void loadRepo(repoInput)
  }

  return (
    <div className="telemetry-grid">
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <GitBranch size={16} />
            Canlı GitHub Actions Telemetrisi
          </h2>
          <span className={`status-pill ${telemetry.source === 'live' ? 'success' : 'queued'}`}>
            {telemetry.source === 'live' ? 'GitHub API Canlı' : 'Örnek Veri'}
          </span>
        </div>

        <div className="panel-body">
          <form onSubmit={handleSubmit} className="repo-search-bar" style={{ marginBottom: 16 }}>
            <input
              id="input-repo-slug"
              type="text"
              className="text-input"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="owner/repo (ör. muskec06/actioncraft-demo)"
              aria-label="GitHub depo adı"
            />
            <button
              id="btn-fetch-telemetry"
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{ flexShrink: 0 }}
            >
              {loading ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
              Sorgula
            </button>
          </form>

          {telemetry.errorMessage && <div className="notice-bar">{telemetry.errorMessage}</div>}

          {telemetry.repo && (
            <div className="metric-strip">
              <div className="metric-cell">
                <span className="metric-label">Depo</span>
                <span className="metric-value" style={{ fontSize: 15 }}>
                  {telemetry.repo.fullName}
                </span>
              </div>
              <div className="metric-cell">
                <span className="metric-label">Varsayılan Dal</span>
                <span className="metric-value" style={{ fontSize: 15 }}>
                  {telemetry.repo.defaultBranch}
                </span>
              </div>
              <div className="metric-cell">
                <span className="metric-label">Ana Dil</span>
                <span className="metric-value" style={{ fontSize: 15 }}>
                  {telemetry.repo.language}
                </span>
              </div>
            </div>
          )}

          <div className="run-list">
            {telemetry.runs.length === 0 ? (
              <div style={{ color: 'var(--ink-secondary)', fontSize: 13 }}>
                Bu depoda henüz kaydedilmiş bir GitHub Actions çalışması bulunamadı. İlk commit
                itildiğinde iş akışları burada otomatik listelenir.
              </div>
            ) : (
              telemetry.runs.map((run) => {
                const isOk = run.conclusion === 'success'
                const isFail = run.conclusion === 'failure'
                const statusClass =
                  run.status !== 'completed' ? 'running' : isOk ? 'success' : isFail ? 'failed' : 'queued'

                return (
                  <a
                    key={run.id}
                    href={run.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="run-row"
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 3 }}>
                        #{run.runNumber} · {run.name}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--ink-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <GitCommitHorizontal size={13} />
                          <code>{run.headSha}</code>
                        </span>
                        <span>{run.commitMessage}</span>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        flexShrink: 0,
                      }}
                    >
                      <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {formatRelativeDate(run.createdAt)}
                      </span>
                      <span className={`status-pill ${statusClass}`}>
                        {isOk && <CheckCircle2 size={11} />}
                        {isFail && <XCircle size={11} />}
                        {run.conclusion ?? run.status}
                      </span>
                      <ExternalLink size={13} color="var(--ink-muted)" />
                    </div>
                  </a>
                )
              })
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Cloud size={16} />
            Bilgisayarsız Uzaktan Geliştirme Akışı
          </h2>
        </div>
        <div className="panel-body">
          <p style={{ marginTop: 0, color: 'var(--ink-secondary)', fontSize: 13.5 }}>
            Bu uygulama yerel bir bilgisayara dokunmadan, tamamen Antigravity uzak Linux bulut
            ortamı ve Gemini üzerinde uçtan uca geliştirildi:
          </p>

          <div className="timeline-steps">
            <div className="timeline-step">
              <div className="timeline-num">1</div>
              <div>
                <div className="timeline-title">Bulut VM İskeleti &amp; Paket Kurulumu</div>
                <div className="timeline-desc">
                  Antigravity uzak Linux VM üzerinde Vite, React 19, TypeScript ve Vitest sıfırdan
                  kuruldu.
                </div>
              </div>
            </div>

            <div className="timeline-step">
              <div className="timeline-num">2</div>
              <div>
                <div className="timeline-title">Motor, Test ve Denetim Kodu</div>
                <div className="timeline-desc">
                  YAML üreteci, DAG bağımlılık planlayıcısı ve güvenlik denetçisi otomatik birim
                  testleriyle doğrulandı.
                </div>
              </div>
            </div>

            <div className="timeline-step">
              <div className="timeline-num">3</div>
              <div>
                <div className="timeline-title">Gerçek Tarayıcı ile Görsel Doğrulama</div>
                <div className="timeline-desc">
                  Uygulama uzak ortamda ayağa kaldırılıp yerleşik tarayıcı ajanı ile test edildi ve
                  ekran görüntüleri alındı.
                </div>
              </div>
            </div>

            <div className="timeline-step">
              <div className="timeline-num">4</div>
              <div>
                <div className="timeline-title">GitHub Push &amp; Otomatik Actions CI/CD</div>
                <div className="timeline-desc">
                  Kod <code>muskec06/actioncraft-demo</code> deposuna gönderildi; gerçek{' '}
                  <code>.github/workflows/ci.yml</code> her güncellemede lint, matris test ve
                  derlemeyi otomatik çalıştırır.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
