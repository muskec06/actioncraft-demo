import type { AuditIssue, AuditReport, WorkflowConfig } from './types'
import { computeExecutionStages } from './yamlGenerator'

/**
 * Evaluates a workflow against GitHub Actions security, speed, and reliability best practices.
 */
export function auditWorkflow(config: WorkflowConfig): AuditReport {
  const issues: AuditIssue[] = []
  const enabledJobs = config.jobs.filter((j) => j.enabled)
  const totalChecks = 6
  let score = 100

  if (enabledJobs.length === 0) {
    score -= 40
    issues.push({
      id: 'no-active-jobs',
      severity: 'error',
      category: 'structure',
      title: 'Aktif job bulunamadı',
      detail: 'Workflow çalışabilmesi için en az bir job etkinleştirilmelidir.',
      fixable: true,
    })
  }

  const dag = computeExecutionStages(config.jobs)
  if (dag.hasCycle) {
    score -= 35
    issues.push({
      id: 'dependency-cycle',
      severity: 'error',
      category: 'structure',
      title: 'Döngüsel job bağımlılığı tespit edildi',
      detail: `Şu job'lar birbirini döngüsel bekliyor: ${dag.cycleJobIds.join(', ')}.`,
      fixable: false,
    })
  }

  if (!config.leastPrivilegePermissions) {
    score -= 20
    issues.push({
      id: 'missing-permissions',
      severity: 'warning',
      category: 'security',
      title: 'En az yetki (permissions) tanımlı değil',
      detail:
        'Varsayılan GITHUB_TOKEN gereğinden fazla yazma yetkisi alabilir. contents: read ekleyin.',
      fixable: true,
    })
  }

  if (!config.cancelInProgress) {
    score -= 15
    issues.push({
      id: 'missing-concurrency',
      severity: 'warning',
      category: 'performance',
      title: 'Eski çalışma iptali (concurrency) kapalı',
      detail:
        'Aynı dalda art arda push yapıldığında eski runner çalışmaya devam ederek kota harcar.',
      fixable: true,
    })
  }

  if (!config.enableDependencyCache) {
    score -= 12
    issues.push({
      id: 'missing-cache',
      severity: 'info',
      category: 'performance',
      title: 'Bağımlılık önbelleği (cache: npm) pasif',
      detail: 'npm önbelleklemesini açmak tipik CI süresini %40–60 oranında hızlandırır.',
      fixable: true,
    })
  }

  if (config.defaultTimeoutMinutes === null || config.defaultTimeoutMinutes <= 0) {
    score -= 10
    issues.push({
      id: 'missing-timeout',
      severity: 'info',
      category: 'reliability',
      title: 'Job zaman aşımı (timeout-minutes) belirtilmemiş',
      detail:
        'Takılı kalan bir test GitHub Actions varsayılanında 360 dakika boyunca runner tüketebilir.',
      fixable: true,
    })
  }

  const clampedScore = Math.max(0, Math.min(100, score))
  const grade: AuditReport['grade'] =
    clampedScore >= 95
      ? 'A+'
      : clampedScore >= 85
        ? 'A'
        : clampedScore >= 70
          ? 'B'
          : clampedScore >= 55
            ? 'C'
            : 'D'

  return {
    score: clampedScore,
    grade,
    passedChecks: Math.max(0, totalChecks - issues.length),
    totalChecks,
    issues,
  }
}

/**
 * Applies a one-click automated fix for a fixable audit finding.
 */
export function applyAuditFix(config: WorkflowConfig, issueId: string): WorkflowConfig {
  const next = structuredClone(config)
  switch (issueId) {
    case 'missing-permissions':
      next.leastPrivilegePermissions = true
      break
    case 'missing-concurrency':
      next.cancelInProgress = true
      break
    case 'missing-cache':
      next.enableDependencyCache = true
      break
    case 'missing-timeout':
      next.defaultTimeoutMinutes = 15
      break
    case 'no-active-jobs':
      if (next.jobs.length > 0) {
        next.jobs[0].enabled = true
      }
      break
    default:
      break
  }
  return next
}

export function applyAllAuditFixes(config: WorkflowConfig): WorkflowConfig {
  const report = auditWorkflow(config)
  return report.issues.reduce(
    (acc, issue) => (issue.fixable ? applyAuditFix(acc, issue.id) : acc),
    config,
  )
}
