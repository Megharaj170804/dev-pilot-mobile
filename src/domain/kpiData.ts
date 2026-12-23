import { DEFAULT_REDMINE_URL } from '../constants/config';

export interface KpiContext {
  start: string;
  end: string;
  project?: string;
  userId?: string;
}

export interface KpiStats {
  userId: number;
  userName: string;
  issues: number;
  tasks: number;
  closed: number;
  closedOnTime: number;
  closedWithDueDate: number;
  tasksWithDescription: number;
  withTargetVersion: number;
  bugs: number;
  hours: number;
  projects: string[];
  activities: Record<string, number>;
  subjects: string[];
  prs: Array<{ url: string; subject: string }>;
}

export interface KpiSubDefinition {
  id: string;
  kpiId?: string;
  kpiName?: string;
  weight?: number;
  name: string;
  guideline: string;
  notes: string[];
  rating: string;
  contextHint?: string;
  example: string;
  links: Array<'spentTime' | 'issuesByProject' | 'currentStatus' | 'tasks' | 'bugs' | 'reportedBugs'>;
  evidenceHint?: string;
}

export interface KpiGroup {
  id: string;
  name: string;
  weight: number;
  subs: KpiSubDefinition[];
}

export type KpiRoleId = 'frontend' | 'fullstack' | 'backend' | 'tester' | 'ai-engineer';

export interface KpiRoleDefinition {
  id: KpiRoleId;
  label: string;
  kpis: KpiGroup[];
  comingSoon: boolean;
}

const ISSUE_COLUMNS = [
  'tracker', 'subject', 'status', 'assigned_to', 'fixed_version', 'agile_sprint',
  'start_date', 'due_date', 'estimated_hours', 'spent_hours', 'parent',
];

const KPI_CYCLE_START_DAY = 21;
const KPI_CYCLE_END_DAY = 20;
const DECEMBER_MONTH = 12;
const JANUARY_MONTH = 1;
const PAD_WIDTH = 2;

const DIR_CRITICAL_THRESHOLD = 5;
const DIR_HIGH_THRESHOLD = 2;
const DIR_MEDIUM_THRESHOLD = 1;
const DIR_RATING_CRITICAL = 0;
const DIR_RATING_HIGH = 1;
const DIR_RATING_MEDIUM = 2;
const DIR_RATING_BOUNDARY = 3;
const DIR_RATING_EXCELLENT = 4;
const DIR_PERCENT_STEP = 25;

const ROUND_PRECISION = 100;
const PERCENT_SCALE = 100;
const PERCENT_ROUND_SCALE = 10000;
const SUBJECT_PREVIEW_LIMIT = 6;
const TASK_TRACKER_ID = '2';
const BUG_TRACKER_ID = '1';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PLACEHOLDER_NOTE_RE = /^(?:n\s*\/?\s*a|none|nil|null|nothing|same|done|ok|100%?|-+|\.+)$/i;

export const KPI_COMMENT_RULE = 'State concrete deliverables and verifiable evidence justifying your self-rating % — marking NA with 100% cannot be validated by the reviewer.';

export function isPlaceholderKpiNote(text: string): boolean {
  return PLACEHOLDER_NOTE_RE.test(String(text || '').trim());
}

function pad(n: number): string {
  return String(n).padStart(PAD_WIDTH, '0');
}

function ymd(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function defaultKpiPeriod(today = new Date()): { start: string; end: string } {
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  const d = today.getDate();
  const start = d >= KPI_CYCLE_START_DAY
    ? { y, m }
    : m === JANUARY_MONTH ? { y: y - 1, m: DECEMBER_MONTH } : { y, m: m - 1 };
  const end = start.m === DECEMBER_MONTH
    ? { y: start.y + 1, m: JANUARY_MONTH }
    : { y: start.y, m: start.m + 1 };
  return {
    start: ymd(start.y, start.m, KPI_CYCLE_START_DAY),
    end: ymd(end.y, end.m, KPI_CYCLE_END_DAY),
  };
}

export function normalizeKpiPeriod(start?: string, end?: string, today = new Date()): { start: string; end: string } {
  if (!start || !end || !ISO_DATE_RE.test(start) || !ISO_DATE_RE.test(end) || start > end) {
    return defaultKpiPeriod(today);
  }
  return { start, end };
}

function query(pairs: Array<[string, string]>): string {
  return pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

function issuesUrl(ctx: KpiContext, extraPairs: Array<[string, string]>, trackerBase = DEFAULT_REDMINE_URL): string {
  const base = ctx.project
    ? `${trackerBase}/projects/${encodeURIComponent(ctx.project)}/issues`
    : `${trackerBase}/issues`;
  return `${base}?${query(extraPairs)}`;
}

function columns(): Array<[string, string]> {
  return ISSUE_COLUMNS.map(c => ['c[]', c]);
}

function assigneeFilter(ctx: KpiContext): Array<[string, string]> {
  return [['f[]', 'assigned_to_id'], ['op[assigned_to_id]', '='], ['v[assigned_to_id][]', ctx.userId || 'me']];
}

function dateFilter(field: string, ctx: KpiContext): Array<[string, string]> {
  const [from, to] = ctx.start && ctx.end && ctx.start > ctx.end
    ? [ctx.end, ctx.start]
    : [ctx.start, ctx.end];
  return [['f[]', field], [`op[${field}]`, '><'], [`v[${field}][]`, from], [`v[${field}][]`, to]];
}

export const KPI_LINKS: Record<
  'spentTime' | 'issuesByProject' | 'currentStatus' | 'tasks' | 'bugs' | 'reportedBugs',
  (ctx: KpiContext, trackerBase?: string) => { label: string; url: string }
> = {
  spentTime: (ctx, base = DEFAULT_REDMINE_URL) => ({
    label: 'Spent time by activity',
    url: `${base}/time_entries/report?${query([
      ['utf8', '✓'], ['set_filter', '1'], ['sort', 'spent_on:desc'],
      ...dateFilter('spent_on', ctx),
      ['f[]', 'user_id'], ['op[user_id]', '='], ['v[user_id][]', ctx.userId || 'me'],
      ['columns', 'month'], ['criteria[]', 'project'], ['criteria[]', 'activity'], ['criteria[]', 'issue'], ['t[]', 'hours'],
    ])}`,
  }),
  issuesByProject: (ctx, base = DEFAULT_REDMINE_URL) => ({
    label: 'Work completed in given / estimated time',
    url: issuesUrl(ctx, [
      ['utf8', '✓'], ['set_filter', '1'], ['sort', 'start_date,id:desc'],
      ...assigneeFilter(ctx), ...dateFilter('start_date', ctx), ['group_by', 'project'], ...columns(),
      ['t[]', 'estimated_hours'], ['t[]', 'spent_hours'],
    ], base),
  }),
  currentStatus: (ctx, base = DEFAULT_REDMINE_URL) => ({
    label: 'Per Project link of current Status of issues assigned to you',
    url: issuesUrl(ctx, [
      ['utf8', '✓'], ['set_filter', '1'], ['sort', 'start_date,id:desc'],
      ...assigneeFilter(ctx), ...columns(), ['t[]', 'estimated_hours'], ['t[]', 'spent_hours'],
    ], base),
  }),
  tasks: (ctx, base = DEFAULT_REDMINE_URL) => ({
    label: 'Tasks by assignee',
    url: issuesUrl(ctx, [
      ['utf8', '✓'], ['set_filter', '1'], ['sort', 'priority'],
      ...assigneeFilter(ctx), ...dateFilter('start_date', ctx),
      ['f[]', 'tracker_id'], ['op[tracker_id]', '='], ['v[tracker_id][]', TASK_TRACKER_ID],
      ['group_by', 'status'], ...columns(), ['t[]', 'estimated_hours'], ['t[]', 'spent_hours'],
    ], base),
  }),
  bugs: (ctx, base = DEFAULT_REDMINE_URL) => ({
    label: 'Bugs by the original assignee',
    url: issuesUrl(ctx, [
      ['utf8', '✓'], ['set_filter', '1'], ['sort', 'tracker,parent:desc,start_date'],
      ['f[]', 'cf_22'], ['op[cf_22]', '='], ['v[cf_22][]', ctx.userId || 'me'],
      ...dateFilter('created_on', ctx),
      ['f[]', 'tracker_id'], ['op[tracker_id]', '='], ['v[tracker_id][]', BUG_TRACKER_ID],
      ['group_by', 'project'], ...columns(), ['t[]', 'estimated_hours'], ['t[]', 'spent_hours'],
    ], base),
  }),
  reportedBugs: (ctx, base = DEFAULT_REDMINE_URL) => ({
    label: 'Bugs reported by you',
    url: issuesUrl(ctx, [
      ['utf8', '✓'], ['set_filter', '1'], ['sort', 'tracker,parent:desc,start_date'],
      ['f[]', 'author_id'], ['op[author_id]', '='], ['v[author_id][]', ctx.userId || 'me'],
      ...dateFilter('created_on', ctx),
      ['f[]', 'tracker_id'], ['op[tracker_id]', '='], ['v[tracker_id][]', BUG_TRACKER_ID],
      ['group_by', 'project'], ...columns(), ['t[]', 'estimated_hours'], ['t[]', 'spent_hours'],
    ], base),
  }),
};

export function dirRating(defects: number, tasks: number): { dir: number; rating: number; percent: number } | null {
  if (!(defects >= 0) || !(tasks > 0)) return null;
  const dir = defects / tasks;
  const rating = dir >= DIR_CRITICAL_THRESHOLD ? DIR_RATING_CRITICAL
    : dir > DIR_HIGH_THRESHOLD ? DIR_RATING_HIGH
      : dir > DIR_MEDIUM_THRESHOLD ? DIR_RATING_MEDIUM
        : dir === DIR_MEDIUM_THRESHOLD ? DIR_RATING_BOUNDARY
          : DIR_RATING_EXCELLENT;
  return { dir, rating, percent: rating * DIR_PERCENT_STEP };
}

export function standardsRating(followed: number, total: number): { ratio: number; percent: number } | null {
  if (!(followed >= 0) || !(total > 0) || followed > total) return null;
  return {
    ratio: followed / total,
    percent: Math.round((followed / total) * PERCENT_ROUND_SCALE) / PERCENT_SCALE,
  };
}

const fmt = (n: number) => String(Math.round(n * ROUND_PRECISION) / ROUND_PRECISION);

const SHARED_RETENTION_KRA: KpiGroup = {
  id: '1',
  name: 'Retention',
  weight: 30,
  subs: [
    {
      id: '1.1',
      name: 'Delivery Predictability',
      guideline: 'Valid commitments delivered as committed, as defined in the company framework.',
      notes: ['Subjective to PM/TL/KPI reviewer based on planned vs actual delivery dates, time logs, and Redmine issue hygiene.'],
      rating: 'Weight 30% · Subjective to PM/TL/KPI reviewer — auto-populated from Redmine.',
      contextHint: 'Valid commitments delivered on time, hours logged & Redmine tracker hygiene',
      example: 'Delivered 14 of 15 valid sprint commitments on or before target due dates within estimated hours (1 shifted by 1 day, communicated early). All Redmine issues carry assignee, target version, status, user stories, and acceptance criteria.',
      links: ['spentTime', 'issuesByProject', 'currentStatus', 'tasks'],
    },
  ],
};

const SHARED_AI_KRA: KpiGroup = {
  id: '5',
  name: 'Common AI Contribution',
  weight: 10,
  subs: [
    {
      id: '5.1',
      name: 'Common AI Contribution',
      guideline: 'Reusable AI contributions at project or company level (custom AI skills, agent rules, prompt libraries, automation workflows, internal AI demos/trainings) OR completing AI programmes/certifications and applying those learnings in project workflows.',
      notes: ['1 or more AI contributions / demos / completed AI programmes -> rating 10 out of 10; 0 -> rating 0%.'],
      rating: 'Weight 10% · >= 1 AI contribution / demo / programme -> 10 / 10; none -> 0 / 10.',
      contextHint: 'AI skills, rules, automations, demos shared, or AI programmes/courses completed',
      example: 'Contributed shared .agents/rules PR review skills and conducted an internal AI workflow demo for teammates (links attached).',
      links: [],
    },
  ],
};

const FRONTEND_KPIS: KpiGroup[] = [
  SHARED_RETENTION_KRA,
  {
    id: '2',
    name: 'Quality NPS',
    weight: 30,
    subs: [
      {
        id: '2.1',
        name: 'UI Quality and Defect Prevention',
        guideline: 'Attributable defects by severity; match to approved design; responsive, cross-browser and accessibility checks; Lighthouse performance score.',
        notes: ['If DIR >= 5 -> 0 (0%); >2 and <5 -> 1 (25%); >1 and <=2 -> 2 (50%); =1 -> 3 (75%); <1 -> 4 (100%).'],
        rating: 'Weight 30% · DIR -> rating 0-4 -> OKR % (0/25/50/75/100) + design, responsive, a11y & Lighthouse checks.',
        contextHint: 'Attributable defects by severity, Figma design match, responsive/a11y checks & Lighthouse score',
        example: 'DIR 0.14 (5 bugs / 35 tasks -> Rating 4; 0 Critical, 0 High, 2 Medium, 3 Low). Verified Figma parity, responsive/cross-browser/a11y checks, and Lighthouse > 85%.',
        links: ['tasks', 'bugs'],
        evidenceHint: 'Link to Figma parity notes, .agents/rules, or Lighthouse/accessibility report.',
      },
    ],
  },
  {
    id: '3',
    name: 'Customer NPS',
    weight: 20,
    subs: [
      {
        id: '3.1',
        name: 'User and Customer Experience',
        guideline: 'Usability feedback from customer testing; turnaround on UI feedback rounds.',
        notes: ['Subjective to PM/TL/KPI reviewer based on customer/UAT usability feedback, UI feedback turnaround speed, client demos, and communication SLA.'],
        rating: 'Weight 20% · Subjective to PM/TL/KPI reviewer.',
        contextHint: 'Usability feedback from customer testing & turnaround on UI feedback rounds',
        example: 'Addressed all 8 customer UAT usability items across 2 rounds within < 24h turnaround and represented the team in weekly client demos.',
        links: [],
      },
    ],
  },
  {
    id: '4',
    name: 'Profitability (effort)',
    weight: 10,
    subs: [
      {
        id: '4.1',
        name: 'Reusable Components and Improvement',
        guideline: 'Components added to the shared UI library or design system; productivity gained with AI tools; knowledge sharing.',
        notes: ['Evaluated by TL/PM based on shared UI library/design system contributions, measurable AI productivity gains, and knowledge sharing across the team.'],
        rating: 'Weight 10% · Subjective to TL/PM reviewer.',
        contextHint: 'Shared UI library/design system components, AI productivity gains & knowledge sharing',
        example: 'Added DataTable and FilterBar to the shared UI library, used AI tools to cut build effort by ~30%, and shared React/ESLint patterns with teammates.',
        links: [],
      },
    ],
  },
  SHARED_AI_KRA,
];

const FULLSTACK_KPIS: KpiGroup[] = [
  SHARED_RETENTION_KRA,
  {
    id: '2',
    name: 'Quality NPS',
    weight: 30,
    subs: [
      {
        id: '2.1',
        name: 'Code and API Quality',
        guideline: 'Code and API quality standards followed across frontend and backend, unit/integration test coverage, low defect injection rate (DIR < 1), and attributable defects by severity.',
        notes: ['If DIR >= 5 -> 0 (0%); >2 and <5 -> 1 (25%); >1 and <=2 -> 2 (50%); =1 -> 3 (75%); <1 -> 4 (100%).'],
        rating: 'Weight 30% · DIR -> rating 0-4 -> OKR % (0/25/50/75/100) + code/API quality standards.',
        contextHint: 'Code & API quality checks, unit/integration tests, security/schema validation & DIR stats',
        example: 'DIR 0.14 (5 bugs / 35 tasks -> Rating 4; 0 Critical, 0 High, 2 Medium, 3 Low). Followed TypeScript, ESLint/Prettier, layered service architecture, schema validation, and unit/API tests.',
        links: ['tasks', 'bugs'],
        evidenceHint: 'Link to .agents/rules, API test reports, or PR quality checks.',
      },
    ],
  },
  {
    id: '3',
    name: 'Retention, Customer NPS',
    weight: 20,
    subs: [
      {
        id: '3.1',
        name: 'Production Reliability and Support',
        guideline: 'API response times vs agreed targets; production incidents caused by their code; support tickets resolved within SLA.',
        notes: ['Subjective to PM/TL/KPI reviewer based on API latency targets, production incident impact, and SLA support resolution.'],
        rating: 'Weight 20% · Subjective to PM/TL/KPI reviewer.',
        contextHint: 'API response times vs agreed targets, production incidents caused & support tickets resolved within SLA',
        example: 'Maintained API p95 response times under agreed target (< 300ms); 0 P0/P1 production incidents caused; resolved 6/6 support tickets within SLA.',
        links: [],
      },
    ],
  },
  {
    id: '4',
    name: 'Profitability (effort)',
    weight: 10,
    subs: [
      {
        id: '4.1',
        name: 'Continuous Improvement',
        guideline: 'Automation, reusable services and knowledge sharing, as defined in the company framework.',
        notes: ['Evaluated by TL/PM based on workflow/build automation, reusable backend/frontend services, and knowledge sharing across the team.'],
        rating: 'Weight 10% · Subjective to TL/PM reviewer.',
        contextHint: 'Automation, reusable services & knowledge sharing',
        example: 'Automated PR/tracker sync workflows (~3h/week saved), extracted shared backend service helpers and query hooks, and conducted team architecture walkthroughs.',
        links: [],
      },
    ],
  },
  SHARED_AI_KRA,
];

const TESTER_KPIS: KpiGroup[] = [
  {
    id: '1',
    name: 'Quality NPS, Customer NPS',
    weight: 35,
    subs: [
      {
        id: '1.1',
        name: 'Defect Leakage Prevention',
        guideline: 'Share of valid defects caught in QA rather than in UAT or production, weighted by severity.',
        notes: ['Track valid bugs caught in QA vs bugs leaked to UAT/Production, grouped by severity.'],
        rating: 'Weight 35% · Subjective to QA Lead/PM reviewer — weighted by defect severity.',
        contextHint: 'Valid defects caught in QA vs UAT/prod escapes, weighted by severity',
        example: 'Caught 28 valid defects in QA (2 Critical, 6 High, 14 Medium, 6 Low) vs 1 Low UAT issue and 0 production escapes (96.6% QA containment).',
        links: ['reportedBugs'],
      },
    ],
  },
  {
    id: '2',
    name: 'Quality NPS',
    weight: 25,
    subs: [
      {
        id: '2.1',
        name: 'Test Coverage and Release Readiness',
        guideline: 'Acceptance criteria covered by test cases; test plans ready before development completes; regression run before every release.',
        notes: ['Verify 100% AC test-case mapping, pre-dev-freeze test plans, and pre-release regression execution.'],
        rating: 'Weight 25% · Subjective to QA Lead/PM reviewer.',
        contextHint: 'AC test-case coverage %, pre-dev test plans & pre-release regression runs',
        example: 'Covered 100% of sprint AC with test cases (142 executed), signed off test plans prior to dev freeze, and ran full regression before every release.',
        links: [],
      },
    ],
  },
  {
    id: '3',
    name: 'Retention',
    weight: 15,
    subs: [
      {
        id: '3.1',
        name: 'Test Cycle Predictability',
        guideline: 'QA cycles and release sign-offs completed within the sprint plan.',
        notes: ['Track on-time QA cycle execution and release sign-offs within sprint timelines.'],
        rating: 'Weight 15% · Subjective to QA Lead/PM reviewer.',
        contextHint: 'QA cycles & release sign-offs completed on schedule within sprint plan',
        example: 'Completed all 4 planned QA cycles and 2 release sign-offs on schedule within sprint plan with zero delays.',
        links: ['spentTime', 'currentStatus'],
      },
    ],
  },
  {
    id: '4',
    name: 'Profitability (effort)',
    weight: 15,
    subs: [
      {
        id: '4.1',
        name: 'Automation and Efficiency',
        guideline: '% of regression suite automated; regression cycle time; quality of defect reports (reproducible, correctly classified).',
        notes: ['Track regression automation %, cycle-time reduction, and defect report quality.'],
        rating: 'Weight 15% · Subjective to QA Lead/PM reviewer.',
        contextHint: 'Regression automation %, cycle time improvement & defect report quality',
        example: 'Automated 18 Playwright tests (65% suite coverage, cycle time cut from 6h to 2.5h) and logged 100% reproducible, properly classified bug reports.',
        links: ['reportedBugs'],
      },
    ],
  },
  SHARED_AI_KRA,
];

export const AI_ENGINEER_KPIS: KpiGroup[] = [
  {
    id: '1',
    name: 'Retention',
    weight: 25,
    subs: [
      {
        id: '1.1',
        name: 'Delivery Predictability',
        guideline: 'Valid commitments delivered as committed; "done" includes passing the agreed evaluation set.',
        notes: [
          'Keep tasks updated in Redmine (description/acceptance criteria, target version, assignee, status) and log accurate hours.',
          'Attach passing evaluation-set results alongside Redmine Tasks & PR links.',
        ],
        rating: 'Weight 25% · Auto-populated from Redmine & GitHub PRs; verify passing evaluation-set evidence before submitting.',
        contextHint: 'Valid commitments delivered on time, hours logged, Redmine hygiene & passing evaluation set',
        example: 'Worked on 12 issue(s) in this period (9 tasks); 11 closed; 9 of 9 closed issues with a due date were closed on or before it; 162 hours logged. All deliverables passed the agreed RAG & agent evaluation benchmark (100% of release gates green; eval PR & Redmine links attached).',
        links: ['tasks', 'spentTime', 'currentStatus'],
      },
    ],
  },
  {
    id: '2',
    name: 'Quality NPS, Customer NPS',
    weight: 25,
    subs: [
      {
        id: '2.1',
        name: 'AI Output Quality and Safety',
        guideline: 'Pass rate on a fixed set of reference questions and expected answers; accuracy and made-up-answer rate; guardrail compliance; attributable defects; prompts and evaluation results under version control.',
        notes: ['Include benchmark pass rate, accuracy/hallucination rate, guardrail compliance, attributable bugs, and versioned prompt/eval links.'],
        rating: 'Weight 25% · Subjective to Tech Lead / PM reviewer.',
        contextHint: 'Eval pass rate on reference Q&A set, hallucination rate, guardrail compliance, attributable bugs & versioned prompts/evals',
        example: 'Achieved 94% pass rate (47/50) on the versioned reference Q&A benchmark with <2% made-up-answer rate and 100% guardrail compliance. Attributable defects kept to 1 minor bug; prompts and evals version-controlled in Git.',
        links: ['tasks', 'bugs'],
        evidenceHint: 'Reference eval suite run link, prompt/eval Git PR link, and Redmine bug links.',
      },
    ],
  },
  {
    id: '3',
    name: 'Profitability (tokens, not ₹), Retention',
    weight: 15,
    subs: [
      {
        id: '3.1',
        name: 'AI Performance and Efficiency',
        guideline: 'Response time and tokens per request vs agreed budget; share of requests resolved without a human stepping in; production reliability.',
        notes: ['Cite p95/avg latency vs target, average tokens per request vs budget, autonomous resolution %, and production reliability.'],
        rating: 'Weight 15% · Subjective to Tech Lead / PM reviewer.',
        contextHint: 'Latency & tokens/request vs budget, autonomous resolution % without human escalation, & production reliability',
        example: 'Maintained p95 latency at 1.8s (<2.5s target) and 1,420 tokens/request (21% under budget). 88% of requests resolved autonomously with 99.6% production reliability.',
        links: ['spentTime', 'currentStatus'],
      },
    ],
  },
  {
    id: '4',
    name: 'Profitability (effort), Growth Assist',
    weight: 15,
    subs: [
      {
        id: '4.1',
        name: 'AI Enablement and Reuse',
        guideline: 'Reusable prompts, agents, evaluation sets and tools adopted across projects; AI ways of working adopted by the team; demos and proofs of concept for bids.',
        notes: ['Highlight reusable prompts/agents/evals/tools adopted across projects, team AI workflows, and bid demos/PoCs.'],
        rating: 'Weight 15% · Subjective to Tech Lead / PM reviewer.',
        contextHint: 'Reusable prompts/agents/evals/tools adopted, team AI workflows & bid demos/PoCs',
        example: 'Published 3 reusable MCP tool adapters and a shared RAG evaluation harness adopted by 2 squads, plus team AI workflows and 2 client bid PoC demos.',
        links: ['tasks'],
      },
    ],
  },
  {
    id: '5',
    name: 'Explainability of the AI output',
    weight: 20,
    subs: [
      {
        id: '5.1',
        name: 'Explainability of the AI output',
        guideline: 'Grounded citations/source references, retrieval or tool-call trace logs, and confidence/reasoning visibility so users and reviewers can verify how outputs were produced.',
        notes: ['Document how AI responses expose source citations, retrieval/tool trace logs, confidence scores, or fallback signals for reviewer verification.'],
        rating: 'Weight 20% · Subjective to Tech Lead / PM reviewer.',
        contextHint: 'Source citations, retrieval/tool trace logs & reasoning visibility for AI outputs',
        example: 'Implemented inline source citations with chunk IDs, structured tool-execution traces, and low-confidence fallbacks across 100% of production RAG answers.',
        links: ['tasks', 'currentStatus'],
      },
    ],
  },
];

export const KPI_ROLES: KpiRoleDefinition[] = [
  { id: 'frontend', label: 'Frontend Developer', kpis: FRONTEND_KPIS, comingSoon: false },
  { id: 'fullstack', label: 'Full Stack Developer', kpis: FULLSTACK_KPIS, comingSoon: false },
  { id: 'backend', label: 'Backend Developer', kpis: [], comingSoon: true },
  { id: 'tester', label: 'Tester', kpis: TESTER_KPIS, comingSoon: false },
  { id: 'ai-engineer', label: 'AI Engineer', kpis: AI_ENGINEER_KPIS, comingSoon: false },
];

export function getKpiRole(roleId?: string): KpiRoleDefinition {
  return KPI_ROLES.find(r => r.id === roleId) || KPI_ROLES[0];
}

export function getKpisForRole(roleId: KpiRoleId = 'frontend'): KpiGroup[] {
  return getKpiRole(roleId).kpis;
}

export const KPIS: KpiGroup[] = FRONTEND_KPIS;

export const KPI_SUBS: KpiSubDefinition[] = KPIS.flatMap(k =>
  k.subs.map(s => ({ ...s, kpiId: k.id, kpiName: k.name, weight: k.weight }))
);

export const KPI_CONTEXT_HINTS: Record<string, string> = {
  '1.1': 'Valid commitments delivered on time, hours logged & Redmine tracker hygiene',
  '2.1': 'Attributable defects by severity, Figma design match, responsive/a11y checks & Lighthouse score',
  '3.1': 'Usability feedback from customer testing & turnaround on UI feedback rounds',
  '4.1': 'Shared UI library/design system components, AI productivity gains & knowledge sharing',
  '5.1': 'Reusable AI skills, agent rules, prompts, automations or AI demos shared',
};

export function getKpiContextHint(sub: KpiSubDefinition): string {
  return sub.contextHint || KPI_CONTEXT_HINTS[sub.id] || sub.guideline;
}

export function kpiNeedsContext(id: string, roleId: KpiRoleId = 'frontend'): boolean {
  if (roleId === 'tester') return true;
  if (roleId === 'ai-engineer') return id !== '1.1';
  return id === '3.1' || id === '4.1' || id === '5.1';
}

export function entryLinks(
  sub: KpiSubDefinition,
  ctx: KpiContext,
  stats: KpiStats | null,
  trackerBase = DEFAULT_REDMINE_URL
): Array<{ label: string; url: string }> {
  const prs =
    sub.id === '1.1' && sub.name === 'Delivery Predictability' && stats
      ? (stats.prs || []).map(p => ({ label: `PR: ${p.subject || p.url}`, url: p.url }))
      : [];
  return sub.links.map(k => KPI_LINKS[k](ctx, trackerBase)).concat(prs);
}

export function linksText(links: Array<{ label: string; url: string }>): string {
  return links.map(l => `${l.label}\n${l.url}`).join('\n\n');
}

export function factsForKpi(stats: KpiStats | null): string {
  if (!stats) return '';
  const suffix = stats.subjects?.length ? `; task titles: ${stats.subjects.slice(0, SUBJECT_PREVIEW_LIMIT).join(' | ')}` : '';
  return `${stats.issues} issues (${stats.tasks} tasks) in period, ${stats.closed} closed, ${stats.hours} hours logged${suffix}`;
}

export function buildTrackerKpiEntry(
  sub: KpiSubDefinition,
  ctx: KpiContext,
  stats: KpiStats | null,
  trackerBase = DEFAULT_REDMINE_URL,
  roleId: KpiRoleId = 'frontend'
): { comment: string; linksText: string; notes: string; rating: string } | null {
  if (!stats || roleId === 'tester') return null;
  const lt = linksText(entryLinks(sub, ctx, stats, trackerBase));
  const period = sub.links.length ? `Tracker period: ${ctx.start} to ${ctx.end}` : '';

  switch (sub.id) {
    case '1.1': {
      const parts = [`Worked on ${stats.issues} issue(s) in this period (${stats.tasks} tasks); ${stats.closed} closed`];
      if (stats.closedWithDueDate) {
        parts.push(`${stats.closedOnTime} of ${stats.closedWithDueDate} closed issues with a due date were closed on or before it`);
      }
      parts.push(`${stats.hours} hours logged`);
      const acts = Object.entries(stats.activities || {}).map(([n, h]) => `${n} ${h}h`).join(', ');
      const comment = parts.join('; ') + '.' + (acts ? ` Time by activity: ${acts}.` : '');
      const descPart = stats.tasks
        ? `${stats.tasksWithDescription} of ${stats.tasks} tasks have description / acceptance criteria`
        : '0 tasks in period';
      const hygiene = `Tracker hygiene: ${stats.withTargetVersion} of ${stats.issues} issues have a target version set; ${descPart}; all carry assignee and status.`;
      return { comment, linksText: lt, notes: [hygiene, period].filter(Boolean).join('\n'), rating: '' };
    }
    case '2.1': {
      if (roleId === 'ai-engineer' || !stats.tasks) return null;
      const r = dirRating(stats.bugs, stats.tasks);
      if (!r) return null;
      return {
        comment: `DIR ${fmt(r.dir)} = ${stats.bugs} bugs / ${stats.tasks} tasks`,
        linksText: lt,
        notes: period,
        rating: `DIR ${fmt(r.dir)}, so rating ${r.rating} and OKR % is ${r.percent}%`,
      };
    }
    default:
      return null;
  }
}

export function formatCompleteKpiText(
  sub: KpiSubDefinition,
  entry: { comment: string; linksText: string; notes: string; rating: string }
): string {
  const weightTag = sub.weight ? ` (${sub.weight}%)` : '';
  const out = [`${sub.id} ${sub.name}${weightTag}`, '', entry.comment.trim()];
  const lt = entry.linksText.trim();
  const nt = entry.notes.trim();
  const rt = entry.rating.trim();
  if (lt) out.push('', 'Tracker Links:', lt);
  if (nt) out.push('', 'Notes / Evidence:', nt);
  if (rt) out.push('', `Rating: ${rt}`);
  return out.join('\n');
}
