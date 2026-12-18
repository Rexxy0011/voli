import { projectStore, userStore } from '../repositories/store.js';
import {
  CREDIT_COSTS,
  PLANS,
  TOPUP_PACKS,
} from '../services/billingService.js';

export async function getPlans(_req, res) {
  return res.json({
    plans: Object.values(PLANS),
    topupPacks: TOPUP_PACKS,
    creditCosts: CREDIT_COSTS,
  });
}

export async function getMyBilling(req, res) {
  try {
    const user = await userStore.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const projects = await projectStore.findByUserId(req.user._id);
    return res.json({
      billing: user.billing,
      projectCount: projects.length,
      plans: Object.values(PLANS),
      topupPacks: TOPUP_PACKS,
      creditCosts: CREDIT_COSTS,
    });
  } catch (err) {
    console.error('[Billing] Get status error:', err);
    return res.status(500).json({ message: 'Failed to load billing status.' });
  }
}

export async function subscribePlan(req, res) {
  try {
    const { plan, billingCycle = 'annual' } = req.body || {};
    if (!plan || !PLANS[plan]) {
      return res.status(400).json({
        message: 'Valid plan is required (free, pro, or scale).',
      });
    }

    const outcome = await userStore.changePlan(req.user._id, {
      planId: plan,
      billingCycle,
    });
    if (!outcome) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const projects = await projectStore.findByUserId(req.user._id);
    return res.json({
      user: outcome.user,
      billing: outcome.billing,
      projectCount: projects.length,
      message: `Plan updated to Voli ${PLANS[plan].name}.`,
    });
  } catch (err) {
    console.error('[Billing] Subscribe error:', err);
    return res.status(500).json({ message: 'Failed to update subscription plan.' });
  }
}

export async function topupCredits(req, res) {
  try {
    const { packId } = req.body || {};
    const pack = TOPUP_PACKS.find((p) => p.id === packId);
    if (!pack) {
      return res.status(400).json({ message: 'Valid credit top-up packId is required.' });
    }

    const outcome = await userStore.addTopupCredits(req.user._id, packId);
    if (!outcome) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({
      user: outcome.user,
      billing: outcome.billing,
      pack,
      message: `Added ${pack.credits} credits to your Voli workspace.`,
    });
  } catch (err) {
    console.error('[Billing] Top-up error:', err);
    return res.status(500).json({ message: 'Failed to top up credits.' });
  }
}
