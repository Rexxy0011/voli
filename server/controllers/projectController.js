import crypto from 'node:crypto';
import { projectStore, userStore } from '../repositories/store.js';
import { getStorageMode } from '../config/db.js';
import { getActiveProviderInfo } from '../services/aiProvider.js';
import { CREDIT_COSTS } from '../services/billingService.js';
import {
  addPageToProject,
  applyGlobalThemeToProject,
  applyReviewPinFix,
  applyVisualElementEdit,
  cancelProjectBuild,
  configureVoiceWidgetOnProject,
  enhancePromptWithAI,
  fixSecurityFindingsWithAI,
  runAgentChatUpdate,
  runAutoFixError,
  runDiscussionChat,
  startProjectBuildInBackground,
} from '../services/projectGenerator.js';
import { scanProjectSecurity } from '../services/securityScanner.js';
import { deployProjectToVercel, pushProjectToGitHub } from '../services/deployService.js';
import { answerPublicAssistantQuestion } from '../services/voiceService.js';

function assertOwnership(project, userId) {
  if (!project) return { error: 404, message: 'Project not found.' };
  if (String(project.userId) !== String(userId)) {
    return { error: 403, message: 'You do not have access to this project.' };
  }
  return null;
}

function sanitizeIncomingAttachments(rawAttachments, legacyReferenceImage) {
  const out = [];
  if (Array.isArray(rawAttachments)) {
    for (const item of rawAttachments.slice(0, 6)) {
      if (!item || typeof item !== 'object') continue;
      const name = String(item.name || 'attachment').trim().slice(0, 120);
      const kind = item.kind === 'image' ? 'image' : 'file';
      const size = Math.max(0, Number(item.size) || 0);
      if (kind === 'image' && typeof item.dataUrl === 'string' && item.dataUrl.startsWith('data:image/')) {
        out.push({
          kind: 'image',
          name,
          mimeType: String(item.mimeType || 'image/jpeg').slice(0, 60),
          size,
          dataUrl: item.dataUrl.slice(0, 4_000_000),
        });
      } else if (kind === 'file' && typeof item.textContent === 'string') {
        out.push({
          kind: 'file',
          name,
          mimeType: String(item.mimeType || 'text/plain').slice(0, 60),
          size,
          textContent: item.textContent.slice(0, 80000),
        });
      }
    }
  }
  if (
    out.every((a) => a.kind !== 'image') &&
    typeof legacyReferenceImage === 'string' &&
    legacyReferenceImage.startsWith('data:image/')
  ) {
    out.unshift({
      kind: 'image',
      name: 'reference-screenshot.jpg',
      mimeType: 'image/jpeg',
      size: 0,
      dataUrl: legacyReferenceImage.slice(0, 4_000_000),
    });
  }
  return out;
}

function stripAttachmentBodies(attachments = []) {
  return attachments.map((a) => ({
    kind: a.kind,
    name: a.name,
    size: a.size || 0,
  }));
}

async function chargeUserCredits(res, userId, actionKey, { label, projectId } = {}) {
  const rule = CREDIT_COSTS[actionKey];
  if (!rule || rule.cost <= 0) return { ok: true, cost: 0, billing: null };
  const charge = await userStore.consumeCredits(userId, {
    action: actionKey,
    amount: rule.cost,
    label: label || rule.label,
    projectId,
  });
  if (!charge.ok) {
    res.status(402).json({
      code: 'INSUFFICIENT_CREDITS',
      message: `Not enough credits (needs ${rule.cost}, you have ${charge.currentCredits ?? 0}). Upgrade to Pro or top up credits to continue.`,
      requiredCredits: rule.cost,
      currentCredits: charge.currentCredits ?? 0,
      billing: charge.billing,
    });
    return { ok: false };
  }
  return { ok: true, cost: rule.cost, billing: charge.billing };
}

function assertProFeature(res, user, featureKey, featureLabel) {
  const billing = user?.billing;
  if (billing?.features?.[featureKey]) return true;
  res.status(402).json({
    code: 'PRO_FEATURE_REQUIRED',
    feature: featureLabel,
    message: `${featureLabel} is included on Voli Pro ($19/mo). Upgrade your plan to unlock it.`,
    billing,
  });
  return false;
}

export async function getSystemStatus(_req, res) {
  return res.json({
    storageMode: getStorageMode(),
    ai: getActiveProviderInfo(),
  });
}

export async function enhancePrompt(req, res) {
  let charged = false;
  let billing = null;
  try {
    const { prompt, provider, model } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ message: 'Prompt is required.' });
    }
    if (req.user) {
      const check = await chargeUserCredits(res, req.user._id, 'enhance_prompt');
      if (!check.ok) return;
      charged = true;
      billing = check.billing;
    }
    const enhanced = await enhancePromptWithAI(prompt, provider, model);
    return res.json({ enhanced, ...(billing ? { billing } : {}) });
  } catch (err) {
    if (charged && req.user) {
      await userStore.refundCredits(req.user._id, {
        action: 'enhance_prompt',
        amount: CREDIT_COSTS.enhance_prompt.cost,
        label: 'Refund: prompt refine failed',
      });
    }
    console.error('[Project] Enhance prompt error:', err);
    return res.status(500).json({ message: err?.message || 'Failed to enhance prompt.' });
  }
}

export async function createProject(req, res) {
  let charged = false;
  try {
    const { prompt, provider, model, referenceImage, attachments: rawAttachments } = req.body || {};
    const attachments = sanitizeIncomingAttachments(rawAttachments, referenceImage);

    if ((!prompt || typeof prompt !== 'string' || !prompt.trim()) && attachments.length === 0) {
      return res.status(400).json({ message: 'Prompt or attached file is required.' });
    }

    // Enforce plan project limit (e.g., 3 projects on Free, unlimited on Pro/Scale)
    const maxProjects = req.user?.billing?.maxProjects;
    if (typeof maxProjects === 'number') {
      const existingProjects = await projectStore.findByUserId(req.user._id);
      if (existingProjects.length >= maxProjects) {
        return res.status(402).json({
          code: 'PROJECT_LIMIT_REACHED',
          message: `Your ${req.user.billing.planName} plan includes up to ${maxProjects} projects. Upgrade to Voli Pro for unlimited projects.`,
          maxProjects,
          currentProjects: existingProjects.length,
          billing: req.user.billing,
        });
      }
    }

    const firstSpecLine =
      attachments
        .find((a) => a.kind === 'file' && a.textContent)
        ?.textContent.split(/\r?\n/)
        .map((l) => l.replace(/^[#=\-*>\s]+/, '').trim())
        .find((l) => l.length >= 6) || '';
    const cleanPrompt =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim()
        : `Follow the attached specification (${attachments
            .map((a) => a.name)
            .join(', ')}) completely and build every section, visual token, layout, animation, and interactive control described.`;
    const titleSeed =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim()
        : firstSpecLine || attachments[0]?.name || 'New Project';
    const initialTitle =
      titleSeed.length > 42 ? `${titleSeed.slice(0, 42).trim()}...` : titleSeed;
    const providerInfo = getActiveProviderInfo(provider, model);

    const check = await chargeUserCredits(res, req.user._id, 'create_project', {
      label: `New build: ${initialTitle}`,
    });
    if (!check.ok) return;
    charged = true;

    const project = await projectStore.create({
      userId: req.user._id,
      title: initialTitle,
      prompt: cleanPrompt,
      status: 'pending',
      isPublished: false,
      files: {},
      plannedFiles: [],
      messages: [
        {
          id: crypto.randomUUID(),
          role: 'user',
          content: cleanPrompt,
          attachments: stripAttachmentBodies(attachments),
          type: 'text',
          createdAt: new Date().toISOString(),
        },
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content:
            attachments.length > 0
              ? `Voli is reviewing ${attachments.length} attached ${
                  attachments.length === 1 ? 'item' : 'items'
                } and planning your build...`
              : 'Voli is planning your application architecture and file structure...',
          type: 'status',
          createdAt: new Date().toISOString(),
        },
      ],
      versions: [],
      currentVersion: 0,
      providerUsed: providerInfo.isDemo
        ? 'demo (built-in template engine)'
        : `${providerInfo.provider} (${providerInfo.model})`,
    });

    startProjectBuildInBackground(project._id, cleanPrompt, provider, referenceImage, {
      attachments,
      overrideModel: model,
      userId: req.user._id,
      creditsCharged: check.cost,
      refundAction: 'create_project',
    });

    return res.status(201).json({ project, billing: check.billing });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'create_project',
        amount: CREDIT_COSTS.create_project.cost,
        label: 'Refund: build failed to initialize',
      });
    }
    console.error('[Project] Create error:', err);
    return res.status(500).json({ message: 'Failed to create project.' });
  }
}

export async function getProjects(req, res) {
  try {
    const projects = await projectStore.findByUserId(req.user._id);
    return res.json({ projects });
  } catch (err) {
    console.error('[Project] List error:', err);
    return res.status(500).json({ message: 'Failed to load projects.' });
  }
}

export async function getProjectById(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });
    return res.json({ project });
  } catch (err) {
    console.error('[Project] Get error:', err);
    return res.status(500).json({ message: 'Failed to load project.' });
  }
}

export async function updateProjectFiles(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const { files, title, createSnapshot, snapshotLabel } = req.body || {};

    if (!files || typeof files !== 'object' || Array.isArray(files)) {
      return res.status(400).json({ message: 'Valid files map is required.' });
    }

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.files = { ...files };
      if (typeof title === 'string' && title.trim()) {
        p.title = title.trim();
      }
      if (createSnapshot) {
        const nextVersion = (p.versions?.length || 0) + 1;
        p.currentVersion = nextVersion;
        p.versions.push({
          versionNumber: nextVersion,
          label: snapshotLabel || `v${nextVersion}: Manual Snapshot`,
          prompt: 'Manual code edit snapshot',
          files: { ...p.files },
          createdAt: new Date().toISOString(),
        });
      }
    });

    return res.json({ project: updated });
  } catch (err) {
    console.error('[Project] Update files error:', err);
    return res.status(500).json({ message: 'Failed to save files.' });
  }
}

export async function chatUpdateProject(req, res) {
  let charged = false;
  try {
    const { prompt, provider, model, referenceImage, attachments: rawAttachments, source } =
      req.body || {};
    const attachments = sanitizeIncomingAttachments(rawAttachments, referenceImage);
    const cleanPrompt =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim()
        : attachments.length > 0
        ? `Update this product using the attached ${attachments.map((a) => a.name).join(', ')}.`
        : '';
    if (!cleanPrompt) {
      return res.status(400).json({ message: 'Prompt or attachment is required.' });
    }

    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const check = await chargeUserCredits(res, req.user._id, 'chat_update', {
      label: `AI edit: ${project.title}`,
      projectId: project._id,
    });
    if (!check.ok) return;
    charged = true;

    const updated = await runAgentChatUpdate(req.params.id, cleanPrompt, provider, {
      referenceImage,
      attachments,
      source,
      overrideModel: model,
    });
    return res.json({ project: updated, billing: check.billing });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'chat_update',
        amount: CREDIT_COSTS.chat_update.cost,
        label: 'Refund: AI edit failed',
        projectId: req.params.id,
      });
    }
    console.error('[Project] Chat update error:', err);
    return res.status(500).json({
      message: err?.message || 'AI agent failed to apply update.',
    });
  }
}

export async function discussProject(req, res) {
  let charged = false;
  try {
    const { prompt, provider, model, attachments: rawAttachments } = req.body || {};
    const attachments = sanitizeIncomingAttachments(rawAttachments, null);
    const cleanPrompt =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim()
        : attachments.length > 0
        ? `Review the attached ${attachments.map((a) => a.name).join(', ')} and outline a clear implementation plan.`
        : '';
    if (!cleanPrompt) {
      return res.status(400).json({ message: 'Question or attached file is required.' });
    }
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const check = await chargeUserCredits(res, req.user._id, 'discuss', {
      label: `Discuss: ${project.title}`,
      projectId: project._id,
    });
    if (!check.ok) return;
    charged = true;

    const updated = await runDiscussionChat(req.params.id, cleanPrompt, provider, model, {
      attachments,
    });
    return res.json({ project: updated, billing: check.billing });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'discuss',
        amount: CREDIT_COSTS.discuss.cost,
        label: 'Refund: discussion failed',
        projectId: req.params.id,
      });
    }
    console.error('[Project] Discuss error:', err);
    return res.status(500).json({ message: err?.message || 'Discussion request failed.' });
  }
}

export async function fixProjectError(req, res) {
  let charged = false;
  try {
    const { errorMessage, filePath, provider, model } = req.body || {};
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const check = await chargeUserCredits(res, req.user._id, 'auto_fix', {
      label: `Auto-fix: ${project.title}`,
      projectId: project._id,
    });
    if (!check.ok) return;
    charged = true;

    const updated = await runAutoFixError(req.params.id, {
      errorMessage,
      filePath,
      overrideProvider: provider,
      overrideModel: model,
    });
    return res.json({ project: updated, billing: check.billing });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'auto_fix',
        amount: CREDIT_COSTS.auto_fix.cost,
        label: 'Refund: auto-fix failed',
        projectId: req.params.id,
      });
    }
    console.error('[Project] Auto-fix error:', err);
    return res.status(500).json({ message: err?.message || 'Auto-fix failed.' });
  }
}

export async function updateTheme(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const updated = await applyGlobalThemeToProject(req.params.id, req.body || {});
    return res.json({ project: updated });
  } catch (err) {
    console.error('[Project] Theme update error:', err);
    return res.status(500).json({ message: err?.message || 'Theme update failed.' });
  }
}

export async function visualEditElement(req, res) {
  let charged = false;
  let billing = null;
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const usesAI = Boolean(req.body?.aiPrompt && String(req.body.aiPrompt).trim());
    if (usesAI) {
      const check = await chargeUserCredits(res, req.user._id, 'visual_edit_ai', {
        label: `Visual AI edit: ${project.title}`,
        projectId: project._id,
      });
      if (!check.ok) return;
      charged = true;
      billing = check.billing;
    }

    const updated = await applyVisualElementEdit(req.params.id, req.body || {});
    return res.json({ project: updated, ...(billing ? { billing } : {}) });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'visual_edit_ai',
        amount: CREDIT_COSTS.visual_edit_ai.cost,
        label: 'Refund: visual AI edit failed',
        projectId: req.params.id,
      });
    }
    console.error('[Project] Visual edit error:', err);
    return res.status(400).json({ message: err?.message || 'Visual edit failed.' });
  }
}

export async function addPage(req, res) {
  let charged = false;
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const check = await chargeUserCredits(res, req.user._id, 'add_page', {
      label: `Add page: ${req.body?.pageName || 'New page'}`,
      projectId: project._id,
    });
    if (!check.ok) return;
    charged = true;

    const updated = await addPageToProject(req.params.id, req.body || {});
    return res.json({ project: updated, billing: check.billing });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'add_page',
        amount: CREDIT_COSTS.add_page.cost,
        label: 'Refund: page creation failed',
        projectId: req.params.id,
      });
    }
    console.error('[Project] Add page error:', err);
    return res.status(400).json({ message: err?.message || 'Failed to add page.' });
  }
}

export async function updateVoiceWidget(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    if (req.body?.enabled === true) {
      if (!assertProFeature(res, req.user, 'voiceWidget', 'Embeddable Gemini voice & FAQ widgets')) {
        return;
      }
    }

    const updated = await configureVoiceWidgetOnProject(req.params.id, req.body || {});
    return res.json({ project: updated });
  } catch (err) {
    console.error('[Project] Voice widget update error:', err);
    return res.status(500).json({ message: err?.message || 'Failed to update voice widget.' });
  }
}

export async function runSecurityScan(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const scan = scanProjectSecurity(project.files || {});
    const updated = await projectStore.updateFields(req.params.id, {
      lastSecurityScan: scan,
    });
    return res.json({ scan, project: updated });
  } catch (err) {
    console.error('[Project] Security scan error:', err);
    return res.status(500).json({ message: 'Failed to run security scan.' });
  }
}

export async function autoFixSecurity(req, res) {
  let charged = false;
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    if (!assertProFeature(res, req.user, 'securityAutoFix', 'AI Security Auto-Fix')) {
      return;
    }

    const check = await chargeUserCredits(res, req.user._id, 'security_fix', {
      label: `Security auto-fix: ${project.title}`,
      projectId: project._id,
    });
    if (!check.ok) return;
    charged = true;

    const scan = scanProjectSecurity(project.files || {});
    const updated = await fixSecurityFindingsWithAI(
      req.params.id,
      scan.findings,
      req.body?.provider
    );
    const rescan = scanProjectSecurity(updated.files || {});
    const finalProj = await projectStore.updateFields(req.params.id, {
      lastSecurityScan: rescan,
    });
    return res.json({ scan: rescan, project: finalProj, billing: check.billing });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'security_fix',
        amount: CREDIT_COSTS.security_fix.cost,
        label: 'Refund: security auto-fix failed',
        projectId: req.params.id,
      });
    }
    console.error('[Project] Security auto-fix error:', err);
    return res.status(500).json({ message: err?.message || 'Security auto-fix failed.' });
  }
}

export async function githubPush(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const { token, repoName, isPrivate, commitMessage, sandbox } = req.body || {};
    const result = await pushProjectToGitHub({
      project,
      token,
      repoName,
      isPrivate,
      commitMessage,
      sandbox: Boolean(sandbox),
    });

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.deployments = {
        ...(p.deployments || {}),
        githubUrl: result.repoUrl || result.repoLabel || '',
        githubMode: result.mode || 'live',
        lastDeployedAt: new Date().toISOString(),
      };
    });

    return res.json({ result, project: updated });
  } catch (err) {
    console.error('[Project] GitHub push error:', err);
    return res.status(400).json({ message: err?.message || 'GitHub push failed.' });
  }
}

export async function vercelDeploy(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    if (!assertProFeature(res, req.user, 'customDeploy', '1-Click Vercel Deploy')) {
      return;
    }

    const { token, projectName, origin, sandbox } = req.body || {};
    const result = await deployProjectToVercel({
      project,
      token,
      projectName,
      origin,
      sandbox: Boolean(sandbox),
    });

    const updated = await projectStore.mutate(req.params.id, (p) => {
      if (result.mode === 'sandbox') {
        p.isPublished = true;
      }
      p.deployments = {
        ...(p.deployments || {}),
        vercelUrl: result.url,
        vercelMode: result.mode || 'live',
        lastDeployedAt: new Date().toISOString(),
      };
    });

    return res.json({ result, project: updated });
  } catch (err) {
    console.error('[Project] Vercel deploy error:', err);
    return res.status(400).json({ message: err?.message || 'Vercel deployment failed.' });
  }
}

export async function togglePublish(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const desiredState =
      typeof req.body?.isPublished === 'boolean'
        ? req.body.isPublished
        : !project.isPublished;

    const scan = desiredState ? scanProjectSecurity(project.files || {}) : project.lastSecurityScan;

    const updated = await projectStore.updateFields(req.params.id, {
      isPublished: desiredState,
      lastSecurityScan: scan,
    });

    return res.json({ project: updated, scan });
  } catch (err) {
    console.error('[Project] Publish toggle error:', err);
    return res.status(500).json({ message: 'Failed to update publish state.' });
  }
}

export async function getPublishedProject(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project || !project.isPublished) {
      return res.status(404).json({ message: 'Published website not found.' });
    }

    return res.json({
      project: {
        _id: project._id,
        title: project.title,
        files: project.files,
        currentVersion: project.currentVersion,
        isPublished: project.isPublished,
        seo: project.seo || null,
        integrations: project.integrations
          ? {
              supabaseUrl: project.integrations.supabaseUrl || '',
              supabaseAnonKey: project.integrations.supabaseAnonKey || '',
              stripePaymentLink: project.integrations.stripePaymentLink || '',
              customWebhookUrl: project.integrations.customWebhookUrl || '',
            }
          : null,
        voiceWidget: project.voiceWidget
          ? {
              enabled: project.voiceWidget.enabled,
              assistantName: project.voiceWidget.assistantName,
              voiceName: project.voiceWidget.voiceName,
            }
          : null,
        updatedAt: project.updatedAt,
      },
    });
  } catch (err) {
    console.error('[Project] Public fetch error:', err);
    return res.status(500).json({ message: 'Failed to load published website.' });
  }
}

// Public Analytics Tracking Beacon for /publish/:id
export async function trackPublicAnalytics(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project || !project.isPublished) {
      return res.status(404).json({ message: 'Not found' });
    }

    const { device = 'desktop', referrer = 'Direct', path: visitedPath = '/', sessionId } =
      req.body || {};
    const validDevice = ['desktop', 'tablet', 'mobile'].includes(device) ? device : 'desktop';
    const dayKey = new Date().toISOString().slice(0, 10);
    const cleanRef = (referrer || 'Direct').slice(0, 120);
    const sid = (sessionId || crypto.randomUUID()).slice(0, 64);

    await projectStore.mutate(req.params.id, (p) => {
      p.analytics.totalViews = (p.analytics.totalViews || 0) + 1;
      p.analytics.deviceCounts[validDevice] =
        (p.analytics.deviceCounts[validDevice] || 0) + 1;
      p.analytics.dailyViews[dayKey] = (p.analytics.dailyViews[dayKey] || 0) + 1;
      p.analytics.referrers[cleanRef] = (p.analytics.referrers[cleanRef] || 0) + 1;
      if (!p.analytics.uniqueSessions.includes(sid)) {
        p.analytics.uniqueSessions.push(sid);
        if (p.analytics.uniqueSessions.length > 1000) {
          p.analytics.uniqueSessions = p.analytics.uniqueSessions.slice(-1000);
        }
      }
      p.analytics.recentEvents.unshift({
        path: visitedPath,
        device: validDevice,
        referrer: cleanRef,
        sessionId: sid,
        timestamp: new Date().toISOString(),
      });
      if (p.analytics.recentEvents.length > 50) {
        p.analytics.recentEvents = p.analytics.recentEvents.slice(0, 50);
      }
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error('[Analytics] Track error:', err);
    return res.status(500).json({ ok: false });
  }
}

// Public Embedded Voice & Chat Assistant Q&A Endpoint
export async function handlePublicAssistant(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Website not found.' });
    }

    const { message, history } = req.body || {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ message: 'Message is required.' });
    }

    const reply = await answerPublicAssistantQuestion({
      project,
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
    });

    // Track voice/chat assistant interaction in analytics
    await projectStore.mutate(req.params.id, (p) => {
      p.analytics.voiceInteractions = (p.analytics.voiceInteractions || 0) + 1;
    });

    return res.json({ reply });
  } catch (err) {
    console.error('[Assistant] Public Q&A error:', err);
    return res.status(500).json({ reply: 'Sorry, I had trouble answering that. Please try again!' });
  }
}

export async function restoreVersion(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const versionNumber = parseInt(req.params.versionNumber, 10);
    const target = (project.versions || []).find(
      (v) => v.versionNumber === versionNumber
    );

    if (!target) {
      return res.status(404).json({ message: `Version v${versionNumber} not found.` });
    }

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.files = { ...target.files };
      p.currentVersion = versionNumber;
      p.messages.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Restored project to ${target.label}.`,
        type: 'status',
        createdAt: new Date().toISOString(),
      });
    });

    return res.json({ project: updated });
  } catch (err) {
    console.error('[Project] Restore version error:', err);
    return res.status(500).json({ message: 'Failed to restore version.' });
  }
}

export async function retryProjectBuild(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const check = await chargeUserCredits(res, req.user._id, 'retry_build', {
      label: `Retry build: ${project.title}`,
      projectId: project._id,
    });
    if (!check.ok) return;

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.status = 'pending';
      p.errorMessage = '';
      p.files = {};
      p.plannedFiles = [];
      p.messages.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Retrying build...',
        type: 'status',
        createdAt: new Date().toISOString(),
      });
    });

    startProjectBuildInBackground(project._id, project.prompt, req.body?.provider, undefined, {
      overrideModel: req.body?.model,
      userId: req.user._id,
      creditsCharged: check.cost,
      refundAction: 'retry_build',
    });
    return res.json({ project: updated, billing: check.billing });
  } catch (err) {
    console.error('[Project] Retry build error:', err);
    return res.status(500).json({ message: 'Failed to retry build.' });
  }
}

export async function cancelBuild(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const aborted = cancelProjectBuild(project._id);
    if (!aborted && (project.status === 'pending' || project.status === 'generating')) {
      const updated = await projectStore.mutate(project._id, (p) => {
        p.status = 'failed';
        p.errorMessage = 'Build stopped by user.';
        p.messages.push({
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'Build stopped by user.',
          type: 'error',
          createdAt: new Date().toISOString(),
        });
      });
      return res.json({ cancelled: true, project: updated });
    }
    const latest = await projectStore.findById(project._id);
    return res.json({ cancelled: aborted, project: latest });
  } catch (err) {
    console.error('[Project] Cancel build error:', err);
    return res.status(500).json({ message: 'Failed to stop build.' });
  }
}

export async function renameProject(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const nextTitle = String(req.body?.title || '').trim();
    if (!nextTitle) {
      return res.status(400).json({ message: 'Project title is required.' });
    }

    const updated = await projectStore.updateFields(req.params.id, {
      title: nextTitle.slice(0, 80),
    });
    return res.json({ project: updated });
  } catch (err) {
    console.error('[Project] Rename error:', err);
    return res.status(500).json({ message: 'Failed to rename project.' });
  }
}

export async function duplicateProject(req, res) {
  try {
    const source = await projectStore.findById(req.params.id);
    const guard = assertOwnership(source, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const maxProjects = req.user?.billing?.maxProjects;
    if (typeof maxProjects === 'number') {
      const existingProjects = await projectStore.findByUserId(req.user._id);
      if (existingProjects.length >= maxProjects) {
        return res.status(402).json({
          code: 'PROJECT_LIMIT_REACHED',
          message: `Your ${req.user.billing.planName} plan includes up to ${maxProjects} projects. Upgrade to Voli Pro for unlimited projects.`,
          maxProjects,
          currentProjects: existingProjects.length,
          billing: req.user.billing,
        });
      }
    }

    const copyTitle = `${source.title} (Copy)`.slice(0, 80);
    const cloned = await projectStore.create({
      userId: req.user._id,
      title: copyTitle,
      prompt: source.prompt,
      status: 'completed',
      isPublished: false,
      files: { ...(source.files || {}) },
      plannedFiles: Array.isArray(source.plannedFiles) ? source.plannedFiles : [],
      messages: [
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Duplicated from **${source.title}**. Ready for edits and iterations.`,
          type: 'status',
          createdAt: new Date().toISOString(),
        },
      ],
      versions: [
        {
          versionNumber: 1,
          label: `v1: Cloned from ${source.title}`,
          prompt: source.prompt,
          files: { ...(source.files || {}) },
          createdAt: new Date().toISOString(),
        },
      ],
      currentVersion: 1,
      providerUsed: source.providerUsed || '',
      theme: source.theme || undefined,
      seo: { ...(source.seo || {}), title: copyTitle, customDomain: '' },
      integrations: source.integrations || undefined,
      appData: source.appData || {},
    });

    return res.status(201).json({ project: cloned });
  } catch (err) {
    console.error('[Project] Duplicate error:', err);
    return res.status(500).json({ message: 'Failed to duplicate project.' });
  }
}

export async function updateSeoSettings(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const body = req.body || {};
    const nextSeo = {
      title: String(body.title ?? project.seo?.title ?? '').trim().slice(0, 90),
      description: String(body.description ?? project.seo?.description ?? '').trim().slice(0, 260),
      ogImage: String(body.ogImage ?? project.seo?.ogImage ?? '').trim().slice(0, 500),
      favicon: String(body.favicon ?? project.seo?.favicon ?? '').trim().slice(0, 500),
      robotsIndex:
        typeof body.robotsIndex === 'boolean'
          ? body.robotsIndex
          : project.seo?.robotsIndex !== false,
      customDomain: String(body.customDomain ?? project.seo?.customDomain ?? '')
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, '')
        .slice(0, 120),
      domainVerified:
        typeof body.domainVerified === 'boolean'
          ? body.domainVerified
          : Boolean(project.seo?.domainVerified),
    };

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.seo = nextSeo;
    });
    return res.json({ project: updated, seo: nextSeo });
  } catch (err) {
    console.error('[Project] SEO update error:', err);
    return res.status(500).json({ message: 'Failed to save SEO settings.' });
  }
}

export async function updateIntegrations(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const body = req.body || {};
    const rawEnv = Array.isArray(body.envVars) ? body.envVars : project.integrations?.envVars || [];
    const cleanEnv = rawEnv
      .filter((item) => item && typeof item.key === 'string' && item.key.trim())
      .slice(0, 25)
      .map((item) => ({
        key: item.key
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_]/g, '_')
          .slice(0, 64),
        value: String(item.value ?? '').trim().slice(0, 500),
      }));

    const nextIntegrations = {
      supabaseUrl: String(body.supabaseUrl ?? project.integrations?.supabaseUrl ?? '').trim().slice(0, 300),
      supabaseAnonKey: String(body.supabaseAnonKey ?? project.integrations?.supabaseAnonKey ?? '').trim().slice(0, 500),
      stripePaymentLink: String(body.stripePaymentLink ?? project.integrations?.stripePaymentLink ?? '').trim().slice(0, 300),
      resendWebhookUrl: String(body.resendWebhookUrl ?? project.integrations?.resendWebhookUrl ?? '').trim().slice(0, 300),
      customWebhookUrl: String(body.customWebhookUrl ?? project.integrations?.customWebhookUrl ?? '').trim().slice(0, 300),
      envVars: cleanEnv,
    };

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.integrations = nextIntegrations;
    });
    return res.json({ project: updated, integrations: nextIntegrations });
  } catch (err) {
    console.error('[Project] Integrations update error:', err);
    return res.status(500).json({ message: 'Failed to save integrations.' });
  }
}

function sanitizeCollectionName(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 48);
}

function sanitizeRecordPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  const clean = {};
  const entries = Object.entries(body).slice(0, 30);
  for (const [k, v] of entries) {
    if (k === 'id' || k === 'createdAt' || k === 'updatedAt' || k === '__proto__' || k === 'constructor') continue;
    const cleanKey = String(k).trim().slice(0, 48);
    if (!cleanKey) continue;
    if (typeof v === 'string') clean[cleanKey] = v.slice(0, 1500);
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) clean[cleanKey] = v;
    else clean[cleanKey] = JSON.stringify(v).slice(0, 1500);
  }
  return clean;
}

// Studio App Data API (Owner)
export async function getAppData(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });
    return res.json({ appData: project.appData || {} });
  } catch (err) {
    console.error('[AppData] Fetch error:', err);
    return res.status(500).json({ message: 'Failed to load app data.' });
  }
}

export async function createAppDataRecord(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const col = sanitizeCollectionName(req.params.collection);
    if (!col) return res.status(400).json({ message: 'Valid collection name is required.' });

    const createEmptyOnly = Boolean(req.body?.__initCollectionOnly);
    let createdRecord = null;

    const updated = await projectStore.mutate(req.params.id, (p) => {
      if (!p.appData || typeof p.appData !== 'object') p.appData = {};
      if (!Array.isArray(p.appData[col])) {
        if (Object.keys(p.appData).length >= 25) {
          throw new Error('Maximum of 25 collections per project reached.');
        }
        p.appData[col] = [];
      }
      if (!createEmptyOnly) {
        const fields = sanitizeRecordPayload(req.body);
        const now = new Date().toISOString();
        createdRecord = {
          id: crypto.randomUUID(),
          ...fields,
          createdAt: now,
          updatedAt: now,
        };
        p.appData[col].unshift(createdRecord);
        if (p.appData[col].length > 500) {
          p.appData[col] = p.appData[col].slice(0, 500);
        }
      }
    });

    return res.status(201).json({
      collection: col,
      record: createdRecord,
      appData: updated.appData,
      project: updated,
    });
  } catch (err) {
    console.error('[AppData] Create error:', err);
    return res.status(400).json({ message: err?.message || 'Failed to save record.' });
  }
}

export async function deleteAppDataRecord(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const col = sanitizeCollectionName(req.params.collection);
    const recordId = String(req.params.recordId || '');
    const updated = await projectStore.mutate(req.params.id, (p) => {
      if (Array.isArray(p.appData?.[col])) {
        p.appData[col] = p.appData[col].filter((r) => String(r.id) !== recordId);
      }
    });
    return res.json({ appData: updated.appData, project: updated });
  } catch (err) {
    console.error('[AppData] Delete record error:', err);
    return res.status(500).json({ message: 'Failed to delete record.' });
  }
}

export async function deleteAppDataCollection(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const col = sanitizeCollectionName(req.params.collection);
    const updated = await projectStore.mutate(req.params.id, (p) => {
      if (p.appData && Object.prototype.hasOwnProperty.call(p.appData, col)) {
        delete p.appData[col];
      }
    });
    return res.json({ appData: updated.appData, project: updated });
  } catch (err) {
    console.error('[AppData] Delete collection error:', err);
    return res.status(500).json({ message: 'Failed to delete collection.' });
  }
}

// Public App Data Endpoints for Generated Apps (Live Preview + /publish/:id)
export async function publicListAppData(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'App not found.' });
    const col = sanitizeCollectionName(req.params.collection);
    const records = Array.isArray(project.appData?.[col]) ? project.appData[col] : [];
    return res.json({ collection: col, records });
  } catch (err) {
    console.error('[PublicAppData] List error:', err);
    return res.status(500).json({ message: 'Failed to load records.' });
  }
}

export async function publicCreateAppData(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'App not found.' });
    const col = sanitizeCollectionName(req.params.collection);
    if (!col) return res.status(400).json({ message: 'Invalid collection.' });

    const fields = sanitizeRecordPayload(req.body);
    const now = new Date().toISOString();
    const record = { id: crypto.randomUUID(), ...fields, createdAt: now, updatedAt: now };

    await projectStore.mutate(req.params.id, (p) => {
      if (!p.appData || typeof p.appData !== 'object') p.appData = {};
      if (!Array.isArray(p.appData[col])) {
        if (Object.keys(p.appData).length >= 25) {
          throw new Error('Collection limit reached');
        }
        p.appData[col] = [];
      }
      p.appData[col].unshift(record);
      if (p.appData[col].length > 500) {
        p.appData[col] = p.appData[col].slice(0, 500);
      }
    });

    return res.status(201).json({ collection: col, record });
  } catch (err) {
    console.error('[PublicAppData] Create error:', err);
    return res.status(400).json({ message: err?.message || 'Could not create record.' });
  }
}

export async function publicUpdateAppData(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'App not found.' });
    const col = sanitizeCollectionName(req.params.collection);
    const recordId = String(req.params.recordId || '');
    const patch = sanitizeRecordPayload(req.body);
    let updatedRecord = null;

    await projectStore.mutate(req.params.id, (p) => {
      const list = p.appData?.[col];
      if (!Array.isArray(list)) return;
      const idx = list.findIndex((r) => String(r.id) === recordId);
      if (idx === -1) return;
      updatedRecord = {
        ...list[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      list[idx] = updatedRecord;
    });

    if (!updatedRecord) return res.status(404).json({ message: 'Record not found.' });
    return res.json({ collection: col, record: updatedRecord });
  } catch (err) {
    console.error('[PublicAppData] Update error:', err);
    return res.status(400).json({ message: 'Could not update record.' });
  }
}

export async function publicDeleteAppData(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'App not found.' });
    const col = sanitizeCollectionName(req.params.collection);
    const recordId = String(req.params.recordId || '');

    await projectStore.mutate(req.params.id, (p) => {
      if (Array.isArray(p.appData?.[col])) {
        p.appData[col] = p.appData[col].filter((r) => String(r.id) !== recordId);
      }
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[PublicAppData] Delete error:', err);
    return res.status(500).json({ message: 'Could not delete record.' });
  }
}

export async function deleteProject(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    cancelProjectBuild(project._id);
    await projectStore.deleteById(req.params.id);
    return res.json({ message: 'Project deleted.' });
  } catch (err) {
    console.error('[Project] Delete error:', err);
    return res.status(500).json({ message: 'Failed to delete project.' });
  }
}

// --- Client Pin-to-Code Review Portal (/review/:id) ---

function sanitizeReviewElement(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    tag: String(raw.tag || 'div').toLowerCase().slice(0, 24),
    text: String(raw.text || '').trim().slice(0, 220),
    className: String(raw.className || '').trim().slice(0, 280),
    id: String(raw.id || '').trim().slice(0, 80),
    sectionHint: String(raw.sectionHint || '').trim().slice(0, 60),
    selectorHint: String(raw.selectorHint || '').trim().slice(0, 120),
  };
}

function buildPublicReviewPayload(project) {
  return {
    _id: project._id,
    title: project.title,
    files: project.files,
    currentVersion: project.currentVersion,
    isPublished: project.isPublished,
    seo: project.seo || null,
    integrations: project.integrations
      ? {
          supabaseUrl: project.integrations.supabaseUrl || '',
          supabaseAnonKey: project.integrations.supabaseAnonKey || '',
          stripePaymentLink: project.integrations.stripePaymentLink || '',
          customWebhookUrl: project.integrations.customWebhookUrl || '',
        }
      : null,
    reviewSettings: project.reviewSettings || {
      enabled: true,
      allowVoiceNotes: true,
      welcomeNote: 'Click anywhere on the page to pin feedback directly to an element.',
      approvedBy: '',
      approvedVersion: null,
      approvedNote: '',
      approvedAt: null,
    },
    reviewPins: Array.isArray(project.reviewPins) ? project.reviewPins : [],
    updatedAt: project.updatedAt,
  };
}

export async function getPublicReviewProject(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project || project.status !== 'completed') {
      return res.status(404).json({ message: 'Review build not found.' });
    }
    if (project.reviewSettings?.enabled === false) {
      return res.status(403).json({
        code: 'REVIEW_DISABLED',
        message: 'Client review link is currently paused by the project owner.',
      });
    }
    return res.json({ project: buildPublicReviewPayload(project) });
  } catch (err) {
    console.error('[Review] Public fetch error:', err);
    return res.status(500).json({ message: 'Failed to load review link.' });
  }
}

export async function createPublicReviewPin(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project || project.status !== 'completed') {
      return res.status(404).json({ message: 'Review build not found.' });
    }
    if (project.reviewSettings?.enabled === false) {
      return res.status(403).json({ message: 'Client review link is currently paused.' });
    }

    const {
      authorName = 'Client Reviewer',
      authorRole = 'Client',
      comment = '',
      voiceTranscript = '',
      category = 'design',
      priority = 'normal',
      page = 'home',
      viewport = 'desktop',
      xPct = 50,
      yPx = 120,
      element = null,
    } = req.body || {};

    const cleanComment = String(comment || '').trim().slice(0, 1200);
    const cleanVoice = String(voiceTranscript || '').trim().slice(0, 1200);
    if (!cleanComment && !cleanVoice) {
      return res.status(400).json({ message: 'Add a comment or voice note before posting.' });
    }

    const validCategories = ['copy', 'design', 'bug', 'feature'];
    const validPriorities = ['low', 'normal', 'urgent'];
    const validRoles = ['Client', 'Designer', 'Stakeholder', 'Creator'];
    const validViewports = ['desktop', 'tablet', 'mobile'];

    let createdPin = null;
    const updated = await projectStore.mutate(req.params.id, (p) => {
      if (!Array.isArray(p.reviewPins)) p.reviewPins = [];
      if (p.reviewPins.length >= 150) {
        throw new Error('Pin limit reached for this review link.');
      }
      const maxNum = p.reviewPins.reduce((acc, item) => Math.max(acc, Number(item.number) || 0), 0);
      createdPin = {
        id: crypto.randomUUID(),
        number: maxNum + 1,
        authorName: String(authorName || 'Client Reviewer').trim().slice(0, 60) || 'Client Reviewer',
        authorRole: validRoles.includes(authorRole) ? authorRole : 'Client',
        comment: cleanComment || cleanVoice,
        voiceTranscript: cleanVoice,
        category: validCategories.includes(category) ? category : 'design',
        priority: validPriorities.includes(priority) ? priority : 'normal',
        status: 'open',
        page: String(page || 'home').slice(0, 60),
        viewport: validViewports.includes(viewport) ? viewport : 'desktop',
        xPct: Math.max(1, Math.min(99, Number(xPct) || 50)),
        yPx: Math.max(8, Math.min(40000, Math.round(Number(yPx) || 120))),
        element: sanitizeReviewElement(element),
        replies: [],
        resolvedAt: null,
        resolvedBy: '',
        resolvedVersion: null,
        resolutionSummary: '',
        createdAt: new Date().toISOString(),
      };
      p.reviewPins.push(createdPin);
    });

    return res.status(201).json({
      pin: createdPin,
      reviewPins: updated.reviewPins,
    });
  } catch (err) {
    console.error('[Review] Create pin error:', err);
    return res.status(400).json({ message: err?.message || 'Could not post review pin.' });
  }
}

export async function replyToPublicReviewPin(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project || project.status !== 'completed') {
      return res.status(404).json({ message: 'Review build not found.' });
    }
    if (project.reviewSettings?.enabled === false) {
      return res.status(403).json({ message: 'Client review link is currently paused.' });
    }

    const text = String(req.body?.text || '').trim().slice(0, 1000);
    if (!text) return res.status(400).json({ message: 'Reply message is required.' });
    const authorName =
      String(req.body?.authorName || 'Client Reviewer').trim().slice(0, 60) || 'Client Reviewer';
    const authorRole = ['Client', 'Designer', 'Stakeholder', 'Creator'].includes(req.body?.authorRole)
      ? req.body.authorRole
      : 'Client';

    let found = false;
    let targetPin = null;
    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.reviewPins = (p.reviewPins || []).map((pin) => {
        if (String(pin.id) !== String(req.params.pinId)) return pin;
        found = true;
        const replies = Array.isArray(pin.replies) ? [...pin.replies] : [];
        replies.push({
          id: crypto.randomUUID(),
          authorName,
          authorRole,
          text,
          createdAt: new Date().toISOString(),
        });
        targetPin = { ...pin, replies };
        return targetPin;
      });
    });

    if (!found) return res.status(404).json({ message: 'Review pin not found.' });
    return res.json({ pin: targetPin, reviewPins: updated.reviewPins });
  } catch (err) {
    console.error('[Review] Reply error:', err);
    return res.status(500).json({ message: 'Failed to post reply.' });
  }
}

export async function approvePublicReviewBuild(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    if (!project || project.status !== 'completed') {
      return res.status(404).json({ message: 'Review build not found.' });
    }
    if (project.reviewSettings?.enabled === false) {
      return res.status(403).json({ message: 'Client review link is currently paused.' });
    }

    const approvedBy =
      String(req.body?.authorName || 'Client Reviewer').trim().slice(0, 60) || 'Client Reviewer';
    const approvedNote = String(req.body?.note || '').trim().slice(0, 400);
    const now = new Date().toISOString();

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.reviewSettings = {
        ...(p.reviewSettings || {}),
        approvedBy,
        approvedVersion: p.currentVersion || 1,
        approvedNote,
        approvedAt: now,
      };
      p.messages.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Client approval signed off by **${approvedBy}** on v${p.currentVersion || 1}${
          approvedNote ? `: "${approvedNote}"` : '.'
        }`,
        type: 'status',
        createdAt: now,
      });
    });

    return res.json({
      approved: true,
      reviewSettings: updated.reviewSettings,
    });
  } catch (err) {
    console.error('[Review] Approve error:', err);
    return res.status(500).json({ message: 'Failed to record approval.' });
  }
}

export async function updateReviewSettings(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const body = req.body || {};
    const updated = await projectStore.mutate(req.params.id, (p) => {
      const next = { ...(p.reviewSettings || {}) };
      if (typeof body.enabled === 'boolean') next.enabled = body.enabled;
      if (typeof body.allowVoiceNotes === 'boolean') next.allowVoiceNotes = body.allowVoiceNotes;
      if (typeof body.welcomeNote === 'string') {
        next.welcomeNote = body.welcomeNote.trim().slice(0, 220);
      }
      if (body.resetApproval === true) {
        next.approvedBy = '';
        next.approvedVersion = null;
        next.approvedNote = '';
        next.approvedAt = null;
      }
      p.reviewSettings = next;
    });

    return res.json({ project: updated });
  } catch (err) {
    console.error('[Review] Update settings error:', err);
    return res.status(500).json({ message: 'Failed to update review settings.' });
  }
}

export async function updateReviewPin(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const { status, replyText } = req.body || {};
    let found = false;
    const now = new Date().toISOString();

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.reviewPins = (p.reviewPins || []).map((pin) => {
        if (String(pin.id) !== String(req.params.pinId)) return pin;
        found = true;
        const next = { ...pin };
        if (status === 'resolved') {
          next.status = 'resolved';
          next.resolvedAt = now;
          next.resolvedBy = req.user.name || 'Creator';
          next.resolvedVersion = p.currentVersion || null;
        } else if (status === 'open') {
          next.status = 'open';
          next.resolvedAt = null;
          next.resolvedBy = '';
          next.resolvedVersion = null;
        }
        if (typeof replyText === 'string' && replyText.trim()) {
          const replies = Array.isArray(next.replies) ? [...next.replies] : [];
          replies.push({
            id: crypto.randomUUID(),
            authorName: req.user.name || 'Creator',
            authorRole: 'Creator',
            text: replyText.trim().slice(0, 1000),
            createdAt: now,
          });
          next.replies = replies;
        }
        return next;
      });
    });

    if (!found) return res.status(404).json({ message: 'Review pin not found.' });
    return res.json({ project: updated });
  } catch (err) {
    console.error('[Review] Update pin error:', err);
    return res.status(500).json({ message: 'Failed to update pin.' });
  }
}

export async function deleteReviewPin(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const updated = await projectStore.mutate(req.params.id, (p) => {
      p.reviewPins = (p.reviewPins || []).filter(
        (pin) => String(pin.id) !== String(req.params.pinId)
      );
    });
    return res.json({ project: updated });
  } catch (err) {
    console.error('[Review] Delete pin error:', err);
    return res.status(500).json({ message: 'Failed to delete pin.' });
  }
}

export async function applyReviewPin(req, res) {
  let charged = false;
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const pin = (project.reviewPins || []).find(
      (item) => String(item.id) === String(req.params.pinId)
    );
    if (!pin) return res.status(404).json({ message: 'Review pin not found.' });

    const check = await chargeUserCredits(res, req.user._id, 'review_pin_fix', {
      label: `Apply Client Pin #${pin.number}: ${project.title}`,
      projectId: project._id,
    });
    if (!check.ok) return;
    charged = true;

    const result = await applyReviewPinFix(req.params.id, req.params.pinId, {
      overrideProvider: req.body?.provider,
      overrideModel: req.body?.model,
    });

    return res.json({
      project: result.project,
      summary: result.summary,
      filesTouched: result.filesTouched,
      billing: check.billing,
    });
  } catch (err) {
    if (charged) {
      await userStore.refundCredits(req.user._id, {
        action: 'review_pin_fix',
        amount: CREDIT_COSTS.review_pin_fix.cost,
        label: 'Refund: client pin fix failed',
        projectId: req.params.id,
      });
    }
    console.error('[Review] Apply pin error:', err);
    return res.status(500).json({ message: err?.message || 'Could not apply review pin.' });
  }
}

export async function applyAllReviewPins(req, res) {
  try {
    const project = await projectStore.findById(req.params.id);
    const guard = assertOwnership(project, req.user._id);
    if (guard) return res.status(guard.error).json({ message: guard.message });

    const openPins = (project.reviewPins || []).filter((p) => p.status !== 'resolved').slice(0, 6);
    if (openPins.length === 0) {
      return res.json({ project, appliedCount: 0, summaries: [] });
    }

    let latestProject = project;
    let latestBilling = null;
    const summaries = [];

    for (const pin of openPins) {
      const check = await chargeUserCredits(res, req.user._id, 'review_pin_fix', {
        label: `Apply Client Pin #${pin.number}: ${project.title}`,
        projectId: project._id,
      });
      if (!check.ok) return;
      latestBilling = check.billing;
      try {
        const result = await applyReviewPinFix(req.params.id, pin.id, {
          overrideProvider: req.body?.provider,
          overrideModel: req.body?.model,
        });
        latestProject = result.project;
        summaries.push(result.summary);
      } catch (err) {
        await userStore.refundCredits(req.user._id, {
          action: 'review_pin_fix',
          amount: CREDIT_COSTS.review_pin_fix.cost,
          label: `Refund: Pin #${pin.number} failed`,
          projectId: req.params.id,
        });
        console.error(`[Review] Batch pin #${pin.number} failed:`, err);
      }
    }

    return res.json({
      project: latestProject,
      appliedCount: summaries.length,
      summaries,
      billing: latestBilling,
    });
  } catch (err) {
    console.error('[Review] Apply all pins error:', err);
    return res.status(500).json({ message: 'Failed to apply open pins.' });
  }
}
