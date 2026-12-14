import type { WorkflowConfig } from './types'

export const WORKFLOW_PRESETS: WorkflowConfig[] = [
  {
    id: 'node-ci',
    name: 'CI Pipeline — Test & Build',
    fileName: 'ci.yml',
    description:
      'Paralel lint, çoklu Node.js matris testi ve üretim paketlemesi içeren modern web CI hattı.',
    triggers: {
      push: true,
      pushBranches: ['main'],
      pullRequest: true,
      workflowDispatch: true,
      schedule: false,
      cronExpression: '0 6 * * 1',
    },
    leastPrivilegePermissions: true,
    cancelInProgress: true,
    enableDependencyCache: true,
    defaultTimeoutMinutes: 15,
    jobs: [
      {
        id: 'quality',
        name: 'Kod Kalitesi & Tip Kontrolü',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: [],
        steps: [
          {
            id: 'checkout',
            name: 'Depoyu indir',
            uses: 'actions/checkout@v4',
            estimatedSeconds: 2,
            sampleLogs: [
              'Syncing repository: muskec06/actioncraft-demo',
              'Checking out ref: refs/heads/main (depth=1)',
            ],
          },
          {
            id: 'setup-node',
            name: 'Node.js ortamını kur',
            uses: 'actions/setup-node@v4',
            with: { 'node-version': '22' },
            estimatedSeconds: 2,
            sampleLogs: [
              'Found in cache @ /opt/hostedtoolcache/node/22.23.5/x64',
              'Restored npm dependency cache (hit: primary-key)',
            ],
          },
          {
            id: 'install',
            name: 'Bağımlılıkları yükle',
            run: 'npm ci',
            estimatedSeconds: 3,
            sampleLogs: [
              '$ npm ci',
              'added 213 packages in 2.4s — 0 vulnerabilities',
            ],
          },
          {
            id: 'lint-typecheck',
            name: 'ESLint & TypeScript kontrolü',
            run: 'npm run lint && npm run typecheck',
            estimatedSeconds: 3,
            sampleLogs: [
              '$ npm run lint && npm run typecheck',
              'ESLint: 0 errors, 0 warnings',
              'tsc --noEmit: Type check passed cleanly',
            ],
          },
        ],
      },
      {
        id: 'test',
        name: 'Birim Testleri (Matrix)',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: [],
        matrixKey: 'node-version',
        matrixVersions: ['20', '22'],
        steps: [
          {
            id: 'checkout-test',
            name: 'Depoyu indir',
            uses: 'actions/checkout@v4',
            estimatedSeconds: 2,
            sampleLogs: ['Checked out commit HEAD on ubuntu-24.04 runner'],
          },
          {
            id: 'setup-matrix',
            name: 'Node ${{ matrix.node-version }} kur',
            uses: 'actions/setup-node@v4',
            with: { 'node-version': '${{ matrix.node-version }}' },
            estimatedSeconds: 2,
            sampleLogs: [
              'Matrix runner active: Node v20.x & Node v22.x',
              'Environment verified cleanly',
            ],
          },
          {
            id: 'run-vitest',
            name: 'Vitest kapsam raporu ile çalıştır',
            run: 'npm ci && npm run test:coverage',
            estimatedSeconds: 4,
            sampleLogs: [
              '$ npm run test:coverage',
              '✓ src/engine/__tests__/workflowEngine.test.ts (14 tests) 38ms',
              'All files | 96.4% Stmts | 93.1% Branch | 100% Funcs',
            ],
          },
        ],
      },
      {
        id: 'security',
        name: 'Bağımlılık Güvenlik Denetimi',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: [],
        steps: [
          {
            id: 'checkout-sec',
            name: 'Depoyu indir',
            uses: 'actions/checkout@v4',
            estimatedSeconds: 1,
            sampleLogs: ['Repository snapshot ready for audit'],
          },
          {
            id: 'npm-audit',
            name: 'npm audit (high+)',
            run: 'npm audit --audit-level=high',
            estimatedSeconds: 2,
            sampleLogs: [
              '$ npm audit --audit-level=high',
              'found 0 high or critical vulnerabilities',
            ],
          },
        ],
      },
      {
        id: 'build',
        name: 'Üretim Derlemesi & Artifact',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: ['quality', 'test', 'security'],
        steps: [
          {
            id: 'checkout-build',
            name: 'Depoyu indir',
            uses: 'actions/checkout@v4',
            estimatedSeconds: 1,
            sampleLogs: ['All upstream gates passed — starting production build'],
          },
          {
            id: 'setup-build-node',
            name: 'Node.js 22 kur',
            uses: 'actions/setup-node@v4',
            with: { 'node-version': '22' },
            estimatedSeconds: 1,
            sampleLogs: ['Using cached Node.js v22.23.5'],
          },
          {
            id: 'vite-build',
            name: 'Vite production build',
            run: 'npm ci && npm run build',
            estimatedSeconds: 3,
            sampleLogs: [
              '$ npm run build',
              'dist/index.html                0.92 kB │ gzip:  0.48 kB',
              'dist/assets/index.css         14.80 kB │ gzip:  3.62 kB',
              'dist/assets/index.js         218.40 kB │ gzip: 67.15 kB',
              '✓ built in 1.18s',
            ],
          },
          {
            id: 'upload-artifact',
            name: 'dist/ paketini artifact olarak yükle',
            uses: 'actions/upload-artifact@v4',
            with: { name: 'production-dist', path: 'dist/', 'retention-days': 7 },
            estimatedSeconds: 2,
            sampleLogs: [
              'Uploading 4 files to GitHub Actions artifact storage...',
              'Artifact production-dist uploaded (74.2 KB compressed)',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'gh-pages',
    name: 'GitHub Pages Otomatik Yayın',
    fileName: 'pages.yml',
    description:
      'Testleri geçen her main güncellemesini otomatik derleyip GitHub Pages üzerinde canlıya alır.',
    triggers: {
      push: true,
      pushBranches: ['main'],
      pullRequest: false,
      workflowDispatch: true,
      schedule: false,
      cronExpression: '0 0 * * *',
    },
    leastPrivilegePermissions: true,
    cancelInProgress: true,
    enableDependencyCache: true,
    defaultTimeoutMinutes: 10,
    jobs: [
      {
        id: 'verify',
        name: 'Test & Doğrulama',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: [],
        steps: [
          {
            id: 'p-checkout',
            name: 'Depoyu indir',
            uses: 'actions/checkout@v4',
            estimatedSeconds: 1,
            sampleLogs: ['Checked out main branch cleanly'],
          },
          {
            id: 'p-test',
            name: 'Test & Derleme',
            run: 'npm ci && npm test && npm run build',
            estimatedSeconds: 4,
            sampleLogs: [
              '$ npm ci && npm test && npm run build',
              '✓ 14 unit tests passed',
              '✓ dist/ bundle ready for GitHub Pages',
            ],
          },
          {
            id: 'p-upload',
            name: 'Pages artifact hazırla',
            uses: 'actions/upload-pages-artifact@v3',
            with: { path: './dist' },
            estimatedSeconds: 2,
            sampleLogs: ['Packed ./dist into github-pages tarball'],
          },
        ],
      },
      {
        id: 'deploy',
        name: 'GitHub Pages Dağıtımı',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: ['verify'],
        steps: [
          {
            id: 'p-deploy',
            name: 'Canlı ortama yayınla',
            uses: 'actions/deploy-pages@v4',
            estimatedSeconds: 3,
            sampleLogs: [
              'Deploying artifact to environment: github-pages',
              'Live URL ready: https://muskec06.github.io/actioncraft-demo/',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'docker-release',
    name: 'Docker Build & GHCR Yayın',
    fileName: 'docker-release.yml',
    description:
      'Uygulamayı doğruladıktan sonra konteyner imajı derler ve GitHub Container Registry (GHCR) üzerine hazırlar.',
    triggers: {
      push: true,
      pushBranches: ['main'],
      pullRequest: true,
      workflowDispatch: true,
      schedule: false,
      cronExpression: '0 3 * * 0',
    },
    leastPrivilegePermissions: false,
    cancelInProgress: false,
    enableDependencyCache: false,
    defaultTimeoutMinutes: null,
    jobs: [
      {
        id: 'lint-test',
        name: 'Lint & Test Kapısı',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: [],
        steps: [
          {
            id: 'd-co',
            name: 'Depoyu indir',
            uses: 'actions/checkout@v4',
            estimatedSeconds: 2,
            sampleLogs: ['Source tree ready'],
          },
          {
            id: 'd-test',
            name: 'Testleri çalıştır',
            run: 'npm ci && npm test',
            estimatedSeconds: 3,
            sampleLogs: ['$ npm test', '✓ All suites green'],
          },
        ],
      },
      {
        id: 'container',
        name: 'Multi-Arch Docker Build',
        enabled: true,
        runsOn: 'ubuntu-latest',
        needs: ['lint-test'],
        steps: [
          {
            id: 'd-buildx',
            name: 'Docker Buildx kur',
            uses: 'docker/setup-buildx-action@v3',
            estimatedSeconds: 2,
            sampleLogs: ['Buildx driver initialized (linux/amd64, linux/arm64)'],
          },
          {
            id: 'd-build',
            name: 'İmajı derle ve doğrula',
            uses: 'docker/build-push-action@v6',
            with: { context: '.', push: false, tags: 'ghcr.io/muskec06/actioncraft-demo:latest' },
            estimatedSeconds: 4,
            sampleLogs: [
              'Building multi-stage Alpine image...',
              'Image digest sha256:8f4e...c91a built cleanly (42 MB)',
            ],
          },
        ],
      },
    ],
  },
]

export function clonePreset(presetId: string): WorkflowConfig {
  const found = WORKFLOW_PRESETS.find((p) => p.id === presetId) ?? WORKFLOW_PRESETS[0]
  return structuredClone(found)
}
