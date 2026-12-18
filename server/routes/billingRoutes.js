import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  getMyBilling,
  getPlans,
  subscribePlan,
  topupCredits,
} from '../controllers/billingController.js';

const router = Router();

router.get('/plans', getPlans);
router.get('/me', protect, getMyBilling);
router.post('/subscribe', protect, subscribePlan);
router.post('/topup', protect, topupCredits);

export default router;
