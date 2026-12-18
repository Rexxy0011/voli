import express from 'express';
import { optionalAuth, protect } from '../middleware/auth.js';
import {
  addPage,
  applyAllReviewPins,
  applyReviewPin,
  approvePublicReviewBuild,
  autoFixSecurity,
  cancelBuild,
  chatUpdateProject,
  createAppDataRecord,
  createProject,
  createPublicReviewPin,
  deleteAppDataCollection,
  deleteAppDataRecord,
  deleteProject,
  deleteReviewPin,
  discussProject,
  duplicateProject,
  enhancePrompt,
  fixProjectError,
  getAppData,
  getProjectById,
  getProjects,
  getPublicReviewProject,
  getPublishedProject,
  getSystemStatus,
  githubPush,
  handlePublicAssistant,
  publicCreateAppData,
  publicDeleteAppData,
  publicListAppData,
  publicUpdateAppData,
  renameProject,
  replyToPublicReviewPin,
  restoreVersion,
  retryProjectBuild,
  runSecurityScan,
  togglePublish,
  trackPublicAnalytics,
  updateIntegrations,
  updateProjectFiles,
  updateReviewPin,
  updateReviewSettings,
  updateSeoSettings,
  updateTheme,
  updateVoiceWidget,
  vercelDeploy,
  visualEditElement,
} from '../controllers/projectController.js';

const router = express.Router();

// Public routes
router.get('/system/status', getSystemStatus);
router.post('/enhance-prompt', optionalAuth, enhancePrompt);
router.get('/public/:id', getPublishedProject);
router.post('/public/:id/track', trackPublicAnalytics);
router.post('/public/:id/assistant', handlePublicAssistant);
router.get('/public/:id/data/:collection', publicListAppData);
router.post('/public/:id/data/:collection', publicCreateAppData);
router.patch('/public/:id/data/:collection/:recordId', publicUpdateAppData);
router.delete('/public/:id/data/:collection/:recordId', publicDeleteAppData);

// Public Client Review Portal routes (no login required for reviewers)
router.get('/public/:id/review', getPublicReviewProject);
router.post('/public/:id/review/pins', createPublicReviewPin);
router.post('/public/:id/review/pins/:pinId/reply', replyToPublicReviewPin);
router.post('/public/:id/review/approve', approvePublicReviewBuild);

// Protected routes
router.use(protect);
router.get('/', getProjects);
router.post('/', createProject);
router.get('/:id', getProjectById);
router.patch('/:id', renameProject);
router.post('/:id/duplicate', duplicateProject);
router.post('/:id/cancel', cancelBuild);
router.put('/:id/files', updateProjectFiles);
router.put('/:id/seo', updateSeoSettings);
router.put('/:id/integrations', updateIntegrations);
router.put('/:id/review/settings', updateReviewSettings);
router.patch('/:id/review/pins/:pinId', updateReviewPin);
router.delete('/:id/review/pins/:pinId', deleteReviewPin);
router.post('/:id/review/pins/:pinId/apply', applyReviewPin);
router.post('/:id/review/apply-all', applyAllReviewPins);
router.get('/:id/data', getAppData);
router.post('/:id/data/:collection', createAppDataRecord);
router.delete('/:id/data/:collection/:recordId', deleteAppDataRecord);
router.delete('/:id/data/:collection', deleteAppDataCollection);
router.post('/:id/chat', chatUpdateProject);
router.post('/:id/discuss', discussProject);
router.post('/:id/fix-error', fixProjectError);
router.post('/:id/theme', updateTheme);
router.post('/:id/visual-edit', visualEditElement);
router.post('/:id/pages', addPage);
router.post('/:id/voice-widget', updateVoiceWidget);
router.post('/:id/security-scan', runSecurityScan);
router.post('/:id/security-fix', autoFixSecurity);
router.post('/:id/github-push', githubPush);
router.post('/:id/vercel-deploy', vercelDeploy);
router.post('/:id/publish', togglePublish);
router.post('/:id/retry', retryProjectBuild);
router.post('/:id/versions/:versionNumber/restore', restoreVersion);
router.delete('/:id', deleteProject);

export default router;
