/** Token counts for one model, summed over the session's requests. */
export type Bucket = {
  requests: number
  input: number
  output: number
  cacheRead: number
  cacheWrite5m: number
  cacheWrite1h: number
}

export type Identity = {
  repoId: string
  taskId: string
  experimentId: string
  attemptId: string
}

/** One session's measurements, written to $.store as `run:<id>`. */
export type RunRecord = Partial<Identity> & {
  id: string
  startedAt: number
  phase: string
  cwd: string
  branch: string
  steps: number
  mainSteps: number
  /** Keyed by model id; Haiku 5.5 requests over 100k tokens go under `<id>>100k`. */
  models: Record<string, Bucket>
  advisorConfigured?: boolean
  reviewCalls?: number
  reviewApproved?: number
  reviewRevised?: number
  reviewBlocked?: number
  reviewLast?: string
  reviewDirty?: boolean
  reviewReason?: string
  reviewStarted?: number
  reviewMs?: number
  advisorCalls: number
  agentAdvisorCalls: number
  peakContext: number
  repeatFailures: number
  loopsBlocked: number
  readDenials: number
  guardAsks: number
  rejectedFindings: number
  haikuOver100k: number
  engineCostUsd: number | null
  agentCalls?: number
  observedAgents?: string[]
  missingAgentUsage?: boolean
  unknownWriteTokens?: number
  alerts: string[]
  lastWarnPercent: number
}

/** What the guards remember within a session. */
export type GuardState = {
  /** Normalized path -> ms when this session last read or wrote it. */
  seen: Record<string, number>
  /** Normalized paths this session created (deleting them doesn't ask). */
  created: string[]
  /** Normalized command -> consecutive failures. */
  fails: Record<string, number>
}

/** Decisions a rule settled in code, and those it left to the model. */
export type Tally = { code: number; model: number }

export type SwarmAgent = { type: string; description: string; status: 'running' | 'done' | 'failed'; at: number }

export type DashEntry = { at: number; lane: 'rules' | 'review' | 'advisor' | 'swarm' | 'guard'; text: string }

/** What the dashboard pane draws, beside RunRecord. */
export type Dash = {
  lastEdit?: number
  grade?: 'unknown' | 'stale' | 'passed' | 'failed'
  log: DashEntry[]
  swarm: Record<string, SwarmAgent>
  file: Tally
  tool: Tally
  retry: Tally
  colors?: Record<'sonnet' | 'opus' | 'haiku' | 'rules' | 'error', string>
  advisorRead: number
  lastAdvisorAt: number
  /** The main loop's model and effort, from its last request. */
  lead: { model: string; effort: string }
}

declare module 'claude-code' {
  interface PluginState {
    'lean-planes': {
      run: Shaped<RunRecord>
      guard: Shaped<GuardState>
      dash: Shaped<Dash>
    }
  }
}
