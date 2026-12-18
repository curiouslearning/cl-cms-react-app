import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseWorkflowYaml } from '@/test/workflowYaml'

/**
 * The GitHub Actions workflows' structure (specs/014-env-pipeline; the design: cl-cms-infra-tofu docs/ENV-PIPELINE.md).
 * Checked statically: GitHub isn't reachable from a test run. actionlint and zizmor check syntax and security in the
 * `workflows` job. Mirrors cl-cms-express-api src/shared/runtime/__tests__/workflows.service.feature.
 */
interface Step {
  name?: string
  uses?: string
  run?: string
  with?: Record<string, string | number | boolean>
  env?: Record<string, string>
}

interface Job {
  needs?: string | string[]
  if?: string
  environment?: string | { name: string }
  permissions?: Record<string, string>
  concurrency?: { group: string; 'cancel-in-progress'?: boolean }
  env?: Record<string, string>
  steps?: Step[]
}

interface Workflow {
  on: Record<string, unknown>
  permissions?: Record<string, string>
  concurrency?: { group: string; 'cancel-in-progress'?: boolean | string }
  jobs: Record<string, Job>
}

const root = process.cwd()
const WORKFLOWS = join(root, '.github/workflows')
const readWorkflow = (file: string) => parseWorkflowYaml(readFileSync(join(WORKFLOWS, file), 'utf8')) as unknown as Workflow
const workflowFiles = readdirSync(WORKFLOWS).filter((file) => /\.ya?ml$/.test(file))
const all: Record<string, Workflow> = Object.fromEntries(workflowFiles.map((file) => [file, readWorkflow(file)]))

const ci = all['ci.yml'] as Workflow
const job = (name: string): Job => {
  const found = ci.jobs[name]
  if (found === undefined) throw new Error(`ci.yml has no job ${name}`)
  return found
}
const needsOf = (value: Job) => [...(Array.isArray(value.needs) ? value.needs : value.needs === undefined ? [] : [value.needs])].sort()
const environmentOf = (value: Job) => (typeof value.environment === 'string' ? value.environment : value.environment?.name)
const ON_PUSH_TO_MAIN = "github.event_name == 'push' && github.ref == 'refs/heads/main'"

/** Every `<file>:<job>` whose job matches. */
const jobsWhere = (match: (value: Job) => boolean) =>
  Object.entries(all).flatMap(([file, workflow]) =>
    Object.entries(workflow.jobs)
      .filter(([, value]) => match(value))
      .map(([name]) => `${file}:${name}`),
  )
const usesAction = (value: Job, action: string) => (value.steps ?? []).some((step) => step.uses?.startsWith(`${action}@`) === true)

describe('GitHub Actions workflows (specs/014-env-pipeline)', () => {
  it('has exactly ci.yml and dev.yml', () => {
    expect(workflowFiles.sort()).toEqual(['ci.yml', 'dev.yml'])
  })

  describe('ci.yml', () => {
    it('runs on pull requests into main or develop and pushes to main, and grants nothing at the workflow level', () => {
      expect(ci.on).toEqual({ pull_request: { branches: ['main', 'develop'] }, push: { branches: ['main'] } })
      expect(ci.permissions).toEqual({})
    })

    it('cancels an older run of the same pull request, never a run on main', () => {
      expect(ci.concurrency).toEqual({
        group: 'ci-${{ github.event_name }}-${{ github.event.pull_request.number || github.sha }}',
        'cancel-in-progress': "${{ github.event_name == 'pull_request' }}",
      })
    })

    it('runs the required checks on every event, with contents: read only', () => {
      for (const name of ['verify', 'ci-scripts', 'workflows', 'image']) {
        expect({ name, if: job(name).if, permissions: job(name).permissions }).toEqual({
          name,
          if: undefined,
          permissions: { contents: 'read' },
        })
      }
    })

    it('checks the spec documents in verify before npm run verify: against the base, and every fragment stamped into main and on a push to main (Git Issue #137)', () => {
      const steps = job('verify').steps ?? []
      const at = steps.findIndex((step) => step.run?.includes('npm run specs:check') === true)
      expect(at).toBeGreaterThan(-1)
      expect(at).toBeLessThan(steps.findIndex((step) => step.run === 'npm run verify'))
      const step = steps[at]
      expect(step?.env).toEqual({ BASE_REF: '${{ github.base_ref }}' })
      expect(step?.run?.split('\n').map((line) => line.trim())).toEqual([
        'case "$BASE_REF" in',
        'main) git fetch --no-tags --depth=1 origin main && npm run specs:check -- --base FETCH_HEAD --require-stamped ;;',
        "'') npm run specs:check -- --require-stamped ;;",
        '*) git fetch --no-tags --depth=1 origin "$BASE_REF" && npm run specs:check -- --base FETCH_HEAD ;;',
        'esac',
        '',
      ])
    })
  })

  describe('publish-image (US1)', () => {
    it('needs every required check: verify, ci-scripts, workflows and image (US1-1)', () => {
      expect(needsOf(job('publish-image'))).toEqual(['ci-scripts', 'image', 'verify', 'workflows'])
    })

    it('runs only on a push to main, never on a pull request (US1-1, US1-2)', () => {
      expect(job('publish-image').if).toBe(ON_PUSH_TO_MAIN)
    })

    it('runs in the Environment test (US1-1)', () => {
      expect(environmentOf(job('publish-image'))).toBe('test')
    })

    it('has only contents: read and id-token: write (US1-1)', () => {
      expect(job('publish-image').permissions).toEqual({ contents: 'read', 'id-token': 'write' })
    })

    it('logs in with google-github-actions/auth, then runs scripts/ci/publish-image.sh (US1-1)', () => {
      const steps = job('publish-image').steps ?? []
      const login = steps.findIndex((step) => step.uses?.startsWith('google-github-actions/auth@') === true)
      const publish = steps.findIndex((step) => step.run?.includes('bash scripts/ci/publish-image.sh') === true)
      expect({ login: login >= 0, publishAfterLogin: publish > login }).toEqual({ login: true, publishAfterLogin: true })
    })

    it('logs in as the publisher service account, the registry writer only (US1-1, T011)', () => {
      const login = (job('publish-image').steps ?? []).find((step) => step.uses?.startsWith('google-github-actions/auth@') === true)
      expect(login?.with?.['service_account']).toBe('${{ vars.GCP_PUBLISHER_SERVICE_ACCOUNT }}')
    })
  })

  describe('request-test-deploy (US2)', () => {
    it('needs publish-image only (US2-1)', () => {
      expect(needsOf(job('request-test-deploy'))).toEqual(['publish-image'])
    })

    it('runs only on a push to main (US1-2, US2-1)', () => {
      expect(job('request-test-deploy').if).toBe(ON_PUSH_TO_MAIN)
    })

    it('has contents: read only and runs in the test Environment (US2-1)', () => {
      expect(job('request-test-deploy').permissions).toEqual({ contents: 'read' })
      expect(environmentOf(job('request-test-deploy'))).toBe('test')
    })

    it('runs one at a time in the concurrency group pin-test, never cancelled (US2-1)', () => {
      expect(job('request-test-deploy').concurrency).toEqual({ group: 'pin-test', 'cancel-in-progress': false })
    })

    it("runs scripts/ci/request-test-deploy.sh with publish-image's image-ref (US2-1)", () => {
      expect(job('request-test-deploy').env?.['IMAGE_REF']).toBe('${{ needs.publish-image.outputs.image-ref }}')
      expect((job('request-test-deploy').steps ?? []).some((step) => step.run?.includes('bash scripts/ci/request-test-deploy.sh') === true)).toBe(true)
    })

    it("gives propose-pin.sh the full history and the run's read-only GITHUB_TOKEN (US2-1, T011)", () => {
      const value = job('request-test-deploy')
      const checkout = (value.steps ?? []).find((step) => step.uses?.startsWith('actions/checkout@') === true)
      expect(checkout?.with).toEqual({ 'persist-credentials': false, 'fetch-depth': 0 })
      expect(value.env?.['GITHUB_TOKEN']).toBe('${{ github.token }}')
      expect(value.permissions).toEqual({ contents: 'read' })
    })
  })

  describe('dev.yml, the dev placeholder (US3)', () => {
    const dev = all['dev.yml'] as Workflow

    it('runs only by hand (US3-1)', () => {
      expect(Object.keys(dev.on)).toEqual(['workflow_dispatch'])
    })

    it('grants no permissions, at the workflow or any job (US3-1)', () => {
      expect(dev.permissions).toEqual({})
      for (const [name, value] of Object.entries(dev.jobs)) {
        expect({ name, permissions: value.permissions, environment: value.environment }).toEqual({
          name,
          permissions: undefined,
          environment: undefined,
        })
      }
    })

    it('only runs steps that print an error and exit 1, and uses no action (US3-1)', () => {
      const jobs = Object.values(dev.jobs)
      expect(jobs.length).toBeGreaterThan(0)
      for (const value of jobs) {
        const steps = value.steps ?? []
        expect(steps.length).toBeGreaterThan(0)
        for (const step of steps) {
          expect(step.uses).toBeUndefined()
          expect(step.run).toContain('::error::')
          expect(step.run?.trim().endsWith('exit 1')).toBe(true)
        }
      }
    })
  })

  describe('every workflow (US3-2)', () => {
    it('only publish-image in ci.yml uses google-github-actions/auth', () => {
      expect(jobsWhere((value) => usesAction(value, 'google-github-actions/auth'))).toEqual(['ci.yml:publish-image'])
    })

    it('only publish-image in ci.yml asks for id-token: write, and no workflow does at the top level', () => {
      for (const [file, workflow] of Object.entries(all)) {
        expect({ file, idToken: workflow.permissions?.['id-token'] }).toEqual({ file, idToken: undefined })
      }
      expect(jobsWhere((value) => value.permissions?.['id-token'] === 'write')).toEqual(['ci.yml:publish-image'])
    })
  })

  describe('Firebase Hosting and CircleCI are retired (US4)', () => {
    it.each(['.circleci', 'firebase.json', '.firebaserc', '.github/workflows/deploy.yml', '.github/workflows/release.yml', '.github/workflows/develop.yml'])(
      '%s is gone (US4-1)',
      (path) => {
        expect(existsSync(join(root, path))).toBe(false)
      },
    )

    it('no step uses a Firebase action or runs the Firebase CLI (US4-2)', () => {
      const firebase = Object.entries(all).flatMap(([file, workflow]) =>
        Object.entries(workflow.jobs).flatMap(([name, value]) =>
          (value.steps ?? [])
            .filter((step) => /firebase/i.test(step.uses ?? '') || /\bfirebase\b|firebase-tools/i.test(step.run ?? ''))
            .map(() => `${file}:${name}`),
        ),
      )
      expect(firebase).toEqual([])
    })
  })
})

describe('workflow YAML reader (src/test/workflowYaml.ts)', () => {
  it('reads mappings, sequences, item mappings, block scalars, flow lists, {} and scalars, without comments', () => {
    const source = [
      '# a comment',
      'name: CI # trailing',
      'on:',
      '  push:',
      '    branches: [main, "dev"]',
      'permissions: {}',
      'jobs:',
      '  a:',
      '    needs: [b]',
      "    if: github.ref == 'refs/heads/main'",
      '    timeout-minutes: 20',
      '    concurrency:',
      '      cancel-in-progress: false',
      '    steps:',
      '      - uses: actions/checkout@abc # v7',
      '        with:',
      '          persist-credentials: false',
      "      - name: 'it''s # not a comment'",
      '        run: |',
      '          echo one',
      '',
      '          # kept: inside the script',
      '          exit 1',
      '      - plain don\'t # cut',
      'list:',
      '- x',
      '- y',
    ].join('\n')
    expect(parseWorkflowYaml(source)).toEqual({
      name: 'CI',
      on: { push: { branches: ['main', 'dev'] } },
      permissions: {},
      jobs: {
        a: {
          needs: ['b'],
          if: "github.ref == 'refs/heads/main'",
          'timeout-minutes': 20,
          concurrency: { 'cancel-in-progress': false },
          steps: [
            { uses: 'actions/checkout@abc', with: { 'persist-credentials': false } },
            { name: "it's # not a comment", run: 'echo one\n\n# kept: inside the script\nexit 1\n' },
            "plain don't",
          ],
        },
      },
      list: ['x', 'y'],
    })
  })

  it.each([
    ['an anchor', 'a: &x 1'],
    ['an alias', 'a: *x'],
    ['a tag', 'a: !!str 1'],
    ['a folded scalar', 'a: >\n  text'],
    ['a flow map', 'a: {b: 1}'],
    ['a document marker', '---\na: 1'],
    ['a tab in the indentation', 'a:\n\tb: 1'],
    ['a duplicate key', 'a: 1\na: 2'],
    ['odd indentation', 'a:\n    b: 1\n  c: 2'],
    ['a line that is not "key: value"', 'a: 1\njust text'],
    ['an unterminated string', 'a: "open'],
  ])('throws on %s', (_case, source) => {
    expect(() => parseWorkflowYaml(source)).toThrow(/workflow YAML, line \d+/)
  })
})
