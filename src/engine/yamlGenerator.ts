import type { WorkflowConfig, WorkflowJob } from './types'

export interface ExecutionStageResult {
  stages: WorkflowJob[][]
  hasCycle: boolean
  cycleJobIds: string[]
}

/**
 * Computes topological execution stages for all enabled jobs.
 * Jobs in the same stage have satisfied dependencies and run in parallel.
 */
export function computeExecutionStages(jobs: WorkflowJob[]): ExecutionStageResult {
  const enabledJobs = jobs.filter((job) => job.enabled)
  const enabledIds = new Set(enabledJobs.map((j) => j.id))
  const remaining = new Map<string, WorkflowJob>(enabledJobs.map((j) => [j.id, j]))
  const resolved = new Set<string>()
  const stages: WorkflowJob[][] = []

  while (remaining.size > 0) {
    const ready: WorkflowJob[] = []
    for (const job of remaining.values()) {
      const activeNeeds = job.needs.filter((dep) => enabledIds.has(dep))
      if (activeNeeds.every((dep) => resolved.has(dep))) {
        ready.push(job)
      }
    }

    if (ready.length === 0) {
      return {
        stages,
        hasCycle: true,
        cycleJobIds: Array.from(remaining.keys()),
      }
    }

    stages.push(ready)
    for (const job of ready) {
      resolved.add(job.id)
      remaining.delete(job.id)
    }
  }

  return { stages, hasCycle: false, cycleJobIds: [] }
}

function escapeYamlString(value: string): string {
  if (/[:#{}[\],&*!|>'"%@`]/.test(value) || value.trim() !== value) {
    return `'${value.replace(/'/g, "''")}'`
  }
  return value
}

/**
 * Serializes a WorkflowConfig into a valid, production-ready GitHub Actions YAML file.
 */
export function generateWorkflowYaml(config: WorkflowConfig): string {
  const lines: string[] = []
  lines.push(`name: ${escapeYamlString(config.name)}`)
  lines.push('')
  lines.push('on:')

  const branches = config.triggers.pushBranches.length > 0 ? config.triggers.pushBranches : ['main']
  const formattedBranches = `[${branches.map((b) => escapeYamlString(b)).join(', ')}]`

  if (config.triggers.push) {
    lines.push('  push:')
    lines.push(`    branches: ${formattedBranches}`)
  }

  if (config.triggers.pullRequest) {
    lines.push('  pull_request:')
    lines.push(`    branches: ${formattedBranches}`)
  }

  if (config.triggers.schedule) {
    lines.push('  schedule:')
    lines.push(`    - cron: '${config.triggers.cronExpression || '0 6 * * 1'}'`)
  }

  if (config.triggers.workflowDispatch) {
    lines.push('  workflow_dispatch:')
  }

  if (
    !config.triggers.push &&
    !config.triggers.pullRequest &&
    !config.triggers.schedule &&
    !config.triggers.workflowDispatch
  ) {
    lines.push('  workflow_dispatch:')
  }

  if (config.leastPrivilegePermissions) {
    lines.push('')
    lines.push('permissions:')
    lines.push('  contents: read')
    if (config.id === 'gh-pages') {
      lines.push('  pages: write')
      lines.push('  id-token: write')
    }
  }

  if (config.cancelInProgress) {
    lines.push('')
    lines.push('concurrency:')
    lines.push('  group: ${{ github.workflow }}-${{ github.ref }}')
    lines.push('  cancel-in-progress: true')
  }

  lines.push('')
  lines.push('jobs:')

  const enabledJobs = config.jobs.filter((j) => j.enabled)
  const enabledIds = new Set(enabledJobs.map((j) => j.id))

  if (enabledJobs.length === 0) {
    lines.push('  # En az bir job aktif edin')
    return lines.join('\n')
  }

  for (const job of enabledJobs) {
    lines.push(`  ${job.id}:`)
    lines.push(`    name: ${escapeYamlString(job.name)}`)
    lines.push(`    runs-on: ${job.runsOn}`)

    const activeNeeds = job.needs.filter((dep) => enabledIds.has(dep))
    if (activeNeeds.length === 1) {
      lines.push(`    needs: ${activeNeeds[0]}`)
    } else if (activeNeeds.length > 1) {
      lines.push(`    needs: [${activeNeeds.join(', ')}]`)
    }

    const effectiveTimeout = job.timeoutMinutes ?? config.defaultTimeoutMinutes
    if (effectiveTimeout !== null && effectiveTimeout > 0) {
      lines.push(`    timeout-minutes: ${effectiveTimeout}`)
    }

    if (job.matrixKey && job.matrixVersions && job.matrixVersions.length > 0) {
      lines.push('    strategy:')
      lines.push('      fail-fast: false')
      lines.push('      matrix:')
      lines.push(
        `        ${job.matrixKey}: [${job.matrixVersions.map((v) => `'${v}'`).join(', ')}]`,
      )
    }

    lines.push('    steps:')
    for (const step of job.steps) {
      lines.push(`      - name: ${escapeYamlString(step.name)}`)
      if (step.uses) {
        lines.push(`        uses: ${step.uses}`)
        const mergedWith: Record<string, string | number | boolean> = {
          ...(step.with ?? {}),
        }
        if (config.enableDependencyCache && step.uses.startsWith('actions/setup-node')) {
          mergedWith.cache = 'npm'
        }
        const entries = Object.entries(mergedWith)
        if (entries.length > 0) {
          lines.push('        with:')
          for (const [k, v] of entries) {
            const val = typeof v === 'string' ? escapeYamlString(v) : String(v)
            lines.push(`          ${k}: ${val}`)
          }
        }
      }
      if (step.run) {
        lines.push(`        run: ${step.run}`)
      }
    }
    lines.push('')
  }

  return lines.join('\n').trimEnd() + '\n'
}
