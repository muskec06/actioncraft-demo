import { describe, expect, it } from 'vitest'
import { clonePreset, WORKFLOW_PRESETS } from '../presets'
import { applyAllAuditFixes, applyAuditFix, auditWorkflow } from '../workflowAuditor'
import { computeExecutionStages, generateWorkflowYaml } from '../yamlGenerator'

describe('Workflow YAML Generator', () => {
  it('generates valid triggers, permissions, concurrency, matrix, and cache', () => {
    const config = clonePreset('node-ci')
    const yaml = generateWorkflowYaml(config)

    expect(yaml).toContain("name: 'CI Pipeline — Test & Build'")
    expect(yaml).toContain('permissions:\n  contents: read')
    expect(yaml).toContain('cancel-in-progress: true')
    expect(yaml).toContain("node-version: ['20', '22']")
    expect(yaml).toContain('cache: npm')
    expect(yaml).toContain('needs: [quality, test, security]')
  })

  it('includes schedule cron when enabled and omits disabled jobs', () => {
    const config = clonePreset('node-ci')
    config.triggers.schedule = true
    config.triggers.cronExpression = '30 7 * * 1-5'
    config.jobs.find((j) => j.id === 'security')!.enabled = false

    const yaml = generateWorkflowYaml(config)

    expect(yaml).toContain("cron: '30 7 * * 1-5'")
    expect(yaml).not.toContain('\n  security:')
    expect(yaml).toContain('needs: [quality, test]')
  })

  it('adds pages permissions for GitHub Pages preset', () => {
    const config = clonePreset('gh-pages')
    const yaml = generateWorkflowYaml(config)

    expect(yaml).toContain('pages: write')
    expect(yaml).toContain('id-token: write')
    expect(yaml).toContain('uses: actions/deploy-pages@v4')
  })
})

describe('DAG Execution Stage Planner', () => {
  it('groups independent jobs into stage 0 and dependent jobs into later stages', () => {
    const config = clonePreset('node-ci')
    const result = computeExecutionStages(config.jobs)

    expect(result.hasCycle).toBe(false)
    expect(result.stages).toHaveLength(2)
    expect(result.stages[0].map((j) => j.id)).toEqual(['quality', 'test', 'security'])
    expect(result.stages[1].map((j) => j.id)).toEqual(['build'])
  })

  it('detects circular job dependencies cleanly', () => {
    const config = clonePreset('gh-pages')
    config.jobs[0].needs = ['deploy']

    const result = computeExecutionStages(config.jobs)

    expect(result.hasCycle).toBe(true)
    expect(result.cycleJobIds).toContain('verify')
    expect(result.cycleJobIds).toContain('deploy')
  })
})

describe('Workflow Security & Performance Auditor', () => {
  it('gives an A+ score to a fully hardened preset', () => {
    const config = clonePreset('node-ci')
    const report = auditWorkflow(config)

    expect(report.score).toBe(100)
    expect(report.grade).toBe('A+')
    expect(report.issues).toHaveLength(0)
  })

  it('flags missing guardrails on docker preset and resolves them via auto-fix', () => {
    const rawDocker = clonePreset('docker-release')
    const initial = auditWorkflow(rawDocker)

    expect(initial.score).toBeLessThan(60)
    expect(initial.issues.map((i) => i.id)).toEqual(
      expect.arrayContaining([
        'missing-permissions',
        'missing-concurrency',
        'missing-cache',
        'missing-timeout',
      ]),
    )

    const partial = applyAuditFix(rawDocker, 'missing-permissions')
    expect(partial.leastPrivilegePermissions).toBe(true)

    const hardened = applyAllAuditFixes(rawDocker)
    const after = auditWorkflow(hardened)
    expect(after.score).toBe(100)
    expect(after.grade).toBe('A+')
    expect(after.issues).toHaveLength(0)
  })

  it('ships at least 3 distinct presets', () => {
    expect(WORKFLOW_PRESETS.length).toBeGreaterThanOrEqual(3)
  })
})
