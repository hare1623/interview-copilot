export interface LandingStat {
  label: string;
}

export interface LandingFeature {
  title: string;
  description: string;
}

export interface LandingWorkflowStep {
  step: number;
  title: string;
  description: string;
}

export interface EvaluationStrength {
  text: string;
}

export const LANDING_TAGLINE = 'Adaptive AI interviews, tailored to your experience.';

export const LANDING_HERO = {
  badge: 'AI-Powered Interview Intelligence',
  headline: 'Practice Technical Interviews With Adaptive AI',
  subheadline:
    'Upload your resume, generate personalized interview sessions, and receive real-time AI feedback powered by semantic retrieval and local AI models.',
  primaryCta: 'Upload Resume',
  secondaryCta: 'View Demo',
} as const;

export const LANDING_STATS: LandingStat[] = [
  { label: 'Semantic Retrieval' },
  { label: 'AI Evaluation' },
  { label: 'Session Tracking' },
];

export const LANDING_FEATURES: LandingFeature[] = [
  {
    title: 'AI Resume Analysis',
    description:
      'Extract skills, experience, and role fit from your resume to shape every question with context-aware precision.',
  },
  {
    title: 'Semantic Interview Generation',
    description:
      'Generate role-specific technical questions using vector search over curated knowledge and your profile.',
  },
  {
    title: 'Real-Time AI Evaluation',
    description:
      'Receive structured scoring, strengths, and improvement guidance as you answer — like a senior interviewer on demand.',
  },
  {
    title: 'Interview Session History',
    description:
      'Track sessions, scores, and progress over time to see measurable improvement across practice runs.',
  },
];

export const LANDING_WORKFLOW: LandingWorkflowStep[] = [
  {
    step: 1,
    title: 'Upload Resume',
    description: 'Import your resume and target role to personalize the interview context.',
  },
  {
    step: 2,
    title: 'Generate Interview',
    description: 'AI builds a tailored question set from semantic retrieval and your background.',
  },
  {
    step: 3,
    title: 'Answer Questions',
    description: 'Practice in a focused workspace with session tracking and live progress.',
  },
  {
    step: 4,
    title: 'Receive AI Feedback',
    description: 'Get scores, strengths, weaknesses, and actionable suggestions instantly.',
  },
];

export const LANDING_EVALUATION = {
  question:
    'Explain how you would design a caching layer for a high-traffic API. What trade-offs would you consider between Redis and in-memory caches?',
  answer:
    'I would start with a cache-aside pattern, use Redis for shared state across instances, and reserve in-memory caches for hot keys with TTL-based eviction…',
  score: 87,
  strengths: ['Clear trade-off analysis', 'Mentions cache-aside pattern', 'Considers horizontal scaling'],
  weaknesses: ['Could expand on cache invalidation strategies'],
  suggestions: [
    'Discuss stampede protection and TTL jitter',
    'Compare write-through vs write-behind for your consistency needs',
  ],
} as const;

export const LANDING_FOOTER_LINKS = [
  { label: 'Features', fragment: 'features' },
  { label: 'Workflow', fragment: 'workflow' },
  { label: 'History', route: '/history' },
  { label: 'Upload', route: '/upload' },
] as const;
