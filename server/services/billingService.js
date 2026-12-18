import crypto from 'node:crypto';

export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Build for free',
    monthlyPrice: 0,
    annualPrice: 0,
    monthlyCredits: 25,
    maxProjects: 3,
    features: {
      voiceWidget: false,
      customDeploy: false,
      securityAutoFix: false,
      multiPage: true,
    },
    perks: [
      '25 monthly credits · up to 3 projects',
      'Prompt, voice & screenshot builds',
      'Click-to-edit visual inspector',
      'Version history & instant Voli links',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'Pro plans from',
    monthlyPrice: 24,
    annualPrice: 19,
    monthlyCredits: 250,
    maxProjects: null, // unlimited
    features: {
      voiceWidget: true,
      customDeploy: true,
      securityAutoFix: true,
      multiPage: true,
    },
    perks: [
      '250 monthly credits · unlimited projects',
      'Custom domains & 1-click Vercel deploy',
      'Embeddable Gemini voice & FAQ widgets',
      'Pre-publish security scans & analytics',
    ],
  },
  scale: {
    id: 'scale',
    name: 'Scale',
    tagline: 'High-volume teams',
    monthlyPrice: 59,
    annualPrice: 49,
    monthlyCredits: 800,
    maxProjects: null,
    features: {
      voiceWidget: true,
      customDeploy: true,
      securityAutoFix: true,
      multiPage: true,
    },
    perks: [
      '800 monthly credits · unlimited projects',
      'Priority multi-provider AI throughput',
      'All Pro deploy, voice & security tools',
      'Dedicated workspace credit top-ups',
    ],
  },
};

export const TOPUP_PACKS = [
  {
    id: 'pack_50',
    name: 'Starter Pack',
    credits: 50,
    price: 7,
    description: 'Great for 10 fresh builds or 25 AI iterations',
  },
  {
    id: 'pack_200',
    name: 'Builder Pack',
    credits: 200,
    price: 22,
    description: 'Best value top-up. Unused credits roll over every month.',
  },
];

export const CREDIT_COSTS = {
  create_project: { cost: 5, label: 'New AI product build' },
  chat_update: { cost: 2, label: 'AI builder update' },
  add_page: { cost: 2, label: 'Generate new page' },
  security_fix: { cost: 2, label: 'AI security auto-fix' },
  enhance_prompt: { cost: 1, label: 'Refine prompt spec' },
  discuss: { cost: 1, label: 'Architecture discussion' },
  auto_fix: { cost: 1, label: '1-Click Fix with AI' },
  visual_edit_ai: { cost: 1, label: 'AI visual element edit' },
  review_pin_fix: { cost: 1, label: 'Apply client review pin' },
  retry_build: { cost: 2, label: 'Retry project build' },
};

const CYCLE_MS = 30 * 24 * 60 * 60 * 1000;

export function getPlanConfig(planId) {
  return PLANS[planId] || PLANS.free;
}

export function createDefaultBilling(planId = 'free', billingCycle = 'annual') {
  const plan = getPlanConfig(planId);
  const now = new Date();
  const resetAt = new Date(now.getTime() + CYCLE_MS).toISOString();
  return {
    plan: plan.id,
    billingCycle: billingCycle === 'monthly' ? 'monthly' : 'annual',
    credits: plan.monthlyCredits,
    monthlyAllowance: plan.monthlyCredits,
    cycleResetAt: resetAt,
    transactions: [
      {
        id: crypto.randomUUID(),
        type: 'grant',
        action: 'monthly_grant',
        amount: plan.monthlyCredits,
        balanceAfter: plan.monthlyCredits,
        label: `${plan.name} plan starting credits`,
        projectId: null,
        createdAt: now.toISOString(),
      },
    ],
  };
}

/**
 * Normalizes a user's billing state and performs automatic 30-day cycle reset
 * if cycleResetAt has elapsed (never shrinking bonus/rolled-over balances below allowance).
 */
export function normalizeBillingState(rawBilling) {
  if (!rawBilling || typeof rawBilling !== 'object') {
    return { billing: createDefaultBilling('free', 'annual'), changed: true };
  }

  const plan = getPlanConfig(rawBilling.plan);
  const billingCycle = rawBilling.billingCycle === 'monthly' ? 'monthly' : 'annual';
  const monthlyAllowance =
    typeof rawBilling.monthlyAllowance === 'number' && rawBilling.monthlyAllowance > 0
      ? rawBilling.monthlyAllowance
      : plan.monthlyCredits;
  let credits =
    typeof rawBilling.credits === 'number' && Number.isFinite(rawBilling.credits)
      ? Math.max(0, Math.floor(rawBilling.credits))
      : plan.monthlyCredits;

  let cycleResetAt = rawBilling.cycleResetAt;
  const transactions = Array.isArray(rawBilling.transactions)
    ? [...rawBilling.transactions]
    : [];

  let changed = !rawBilling.plan || typeof rawBilling.credits !== 'number';
  const now = Date.now();
  const resetMs = cycleResetAt ? new Date(cycleResetAt).getTime() : 0;

  if (!resetMs || Number.isNaN(resetMs)) {
    cycleResetAt = new Date(now + CYCLE_MS).toISOString();
    changed = true;
  } else if (now >= resetMs) {
    // Monthly refill: top back up to at least the plan's monthly allowance
    const nextBalance = Math.max(credits, plan.monthlyCredits);
    const delta = nextBalance - credits;
    credits = nextBalance;
    cycleResetAt = new Date(now + CYCLE_MS).toISOString();
    if (delta > 0) {
      transactions.unshift({
        id: crypto.randomUUID(),
        type: 'grant',
        action: 'cycle_reset',
        amount: delta,
        balanceAfter: credits,
        label: `${plan.name} monthly credit refill`,
        projectId: null,
        createdAt: new Date(now).toISOString(),
      });
    }
    changed = true;
  }

  return {
    billing: {
      plan: plan.id,
      billingCycle,
      credits,
      monthlyAllowance,
      cycleResetAt,
      transactions: transactions.slice(0, 60),
    },
    changed,
  };
}

export function buildPublicBillingSummary(billing) {
  const { billing: norm } = normalizeBillingState(billing);
  const plan = getPlanConfig(norm.plan);
  return {
    plan: norm.plan,
    planName: plan.name,
    billingCycle: norm.billingCycle,
    credits: norm.credits,
    monthlyAllowance: norm.monthlyAllowance,
    maxProjects: plan.maxProjects,
    features: plan.features,
    cycleResetAt: norm.cycleResetAt,
    transactions: norm.transactions.slice(0, 30),
  };
}
