export type RunnerOS = 'ubuntu-latest' | 'macos-latest' | 'windows-latest'

export interface WorkflowTriggers {
  push: boolean
  pushBranches: string[]
  pullRequest: boolean
  workflowDispatch: boolean
  schedule: boolean
  cronExpression: string
}

export interface JobStep {
  id: string
  name: string
  uses?: string
  with?: Record<string, string | number | boolean>
  run?: string
  estimatedSeconds: number
  sampleLogs: string[]
}

export interface WorkflowJob {
  id: string
  name: string
  enabled: boolean
  runsOn: RunnerOS
  needs: string[]
  timeoutMinutes?: number
  matrixVersions?: string[]
  matrixKey?: string
  steps: JobStep[]
}

export interface WorkflowConfig {
  id: string
  name: string
  fileName: string
  description: string
  triggers: WorkflowTriggers
  leastPrivilegePermissions: boolean
  cancelInProgress: boolean
  enableDependencyCache: boolean
  defaultTimeoutMinutes: number | null
  jobs: WorkflowJob[]
}

export type AuditSeverity = 'error' | 'warning' | 'info'
export type AuditCategory = 'security' | 'performance' | 'reliability' | 'structure'

export interface AuditIssue {
  id: string
  severity: AuditSeverity
  category: AuditCategory
  title: string
  detail: string
  fixable: boolean
}

export interface AuditReport {
  score: number
  grade: 'A+' | 'A' | 'B' | 'C' | 'D'
  passedChecks: number
  totalChecks: number
  issues: AuditIssue[]
}

export type SimJobStatus = 'idle' | 'queued' | 'running' | 'success' | 'failed' | 'skipped'

export interface SimulationLogLine {
  timestamp: string
  jobId: string
  stepName: string
  message: string
  level: 'info' | 'cmd' | 'success' | 'error'
}

export interface GitHubWorkflowRun {
  id: number
  name: string
  status: string
  conclusion: string | null
  event: string
  headBranch: string
  headSha: string
  commitMessage: string
  createdAt: string
  updatedAt: string
  htmlUrl: string
  runNumber: number
}

export interface GitHubRepoInfo {
  fullName: string
  description: string
  defaultBranch: string
  stargazersCount: number
  openIssuesCount: number
  language: string
  htmlUrl: string
  pushedAt: string
}
