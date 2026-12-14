import type { GitHubRepoInfo, GitHubWorkflowRun } from './types'

export interface GitHubTelemetryResult {
  repo: GitHubRepoInfo | null
  runs: GitHubWorkflowRun[]
  source: 'live' | 'fallback'
  errorMessage?: string
}

interface RawRepoResponse {
  full_name: string
  description: string | null
  default_branch: string
  stargazers_count: number
  open_issues_count: number
  language: string | null
  html_url: string
  pushed_at: string
}

interface RawRunItem {
  id: number
  name: string | null
  status: string | null
  conclusion: string | null
  event: string
  head_branch: string | null
  head_sha: string
  head_commit?: {
    message?: string
  } | null
  created_at: string
  updated_at: string
  html_url: string
  run_number: number
}

interface RawRunsResponse {
  workflow_runs?: RawRunItem[]
}

export const FALLBACK_TELEMETRY: GitHubTelemetryResult = {
  source: 'fallback',
  repo: {
    fullName: 'muskec06/actioncraft-demo',
    description: 'ActionCraft — Remote Dev & GitHub Actions Studio (Antigravity Showcase)',
    defaultBranch: 'main',
    stargazersCount: 0,
    openIssuesCount: 0,
    language: 'TypeScript',
    htmlUrl: 'https://github.com/muskec06/actioncraft-demo',
    pushedAt: new Date().toISOString(),
  },
  runs: [
    {
      id: 1001,
      name: 'CI Pipeline — Test & Build',
      status: 'completed',
      conclusion: 'success',
      event: 'push',
      headBranch: 'main',
      headSha: 'a84f29c',
      commitMessage: 'feat: ActionCraft remote dev & GitHub Actions studio',
      createdAt: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
      updatedAt: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
      htmlUrl: 'https://github.com/muskec06/actioncraft-demo/actions',
      runNumber: 1,
    },
  ],
}

export async function fetchGitHubTelemetry(repoSlug: string): Promise<GitHubTelemetryResult> {
  const cleaned = repoSlug.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '')
  if (!/^[^/\s]+\/[^/\s]+$/.test(cleaned)) {
    return {
      ...FALLBACK_TELEMETRY,
      errorMessage: 'Geçerli bir repo formatı girin (ör. muskec06/actioncraft-demo).',
    }
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    }

    const [repoRes, runsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${cleaned}`, { headers }),
      fetch(`https://api.github.com/repos/${cleaned}/actions/runs?per_page=8`, { headers }),
    ])

    if (!repoRes.ok) {
      throw new Error(`GitHub API HTTP ${repoRes.status}`)
    }

    const rawRepo = (await repoRes.json()) as RawRepoResponse
    const rawRuns = runsRes.ok ? ((await runsRes.json()) as RawRunsResponse) : { workflow_runs: [] }

    const repo: GitHubRepoInfo = {
      fullName: rawRepo.full_name,
      description: rawRepo.description ?? 'Açıklama belirtilmemiş',
      defaultBranch: rawRepo.default_branch || 'main',
      stargazersCount: rawRepo.stargazers_count ?? 0,
      openIssuesCount: rawRepo.open_issues_count ?? 0,
      language: rawRepo.language ?? 'TypeScript',
      htmlUrl: rawRepo.html_url,
      pushedAt: rawRepo.pushed_at ?? new Date().toISOString(),
    }

    const runs: GitHubWorkflowRun[] = (rawRuns.workflow_runs ?? []).map((item) => ({
      id: item.id,
      name: item.name ?? 'Workflow Run',
      status: item.status ?? 'completed',
      conclusion: item.conclusion,
      event: item.event,
      headBranch: item.head_branch ?? repo.defaultBranch,
      headSha: item.head_sha.slice(0, 7),
      commitMessage: item.head_commit?.message?.split('\n')[0] ?? 'Commit güncellemesi',
      createdAt: item.created_at,
      updatedAt: item.updated_at,
      htmlUrl: item.html_url,
      runNumber: item.run_number,
    }))

    return { repo, runs, source: 'live' }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bağlantı hatası'
    return {
      ...FALLBACK_TELEMETRY,
      errorMessage: `Canlı GitHub API erişilemedi (${message}); örnek telemetri gösteriliyor.`,
    }
  }
}
