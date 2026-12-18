import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { getStorageMode } from '../config/db.js';
import User from '../models/User.js';
import Project from '../models/Project.js';
import {
  buildPublicBillingSummary,
  createDefaultBilling,
  getPlanConfig,
  normalizeBillingState,
  TOPUP_PACKS,
} from '../services/billingService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.VERCEL
  ? '/tmp/voli-data'
  : path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let lockChain = Promise.resolve();
let memoryCache = null;

function generateObjectIdHex() {
  return crypto.randomBytes(12).toString('hex');
}

function withLock(fn) {
  const next = lockChain.then(fn, fn);
  lockChain = next.catch(() => {});
  return next;
}

async function readLocalDb() {
  if (memoryCache) return memoryCache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    memoryCache = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    };
  } catch {
    memoryCache = { users: [], projects: [] };
    await writeLocalDb(memoryCache);
  }
  return memoryCache;
}

async function writeLocalDb(db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmpFile, DB_FILE);
}

function clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  return {
    _id: String(obj._id),
    name: obj.name,
    email: obj.email,
    billing: buildPublicBillingSummary(obj.billing),
    createdAt: obj.createdAt,
  };
}

export function defaultTheme() {
  return {
    primaryColor: 'indigo',
    font: 'Plus Jakarta Sans',
    darkMode: false,
    radius: 'rounded',
  };
}

export function defaultVoiceWidget() {
  return {
    enabled: false,
    assistantName: 'Site Concierge',
    greeting: 'Hi! Ask me anything about this product by voice or chat.',
    voiceName: 'Kore',
    language: 'en-US',
    accentColor: 'indigo',
    knowledgeBase: '',
    kbFileName: '',
    systemInstructions: '',
  };
}

export function defaultAnalytics() {
  return {
    totalViews: 0,
    uniqueSessions: [],
    voiceInteractions: 0,
    deviceCounts: { desktop: 0, tablet: 0, mobile: 0 },
    dailyViews: {},
    referrers: {},
    recentEvents: [],
  };
}

export function defaultSeo() {
  return {
    title: '',
    description: '',
    ogImage: '',
    favicon: '',
    robotsIndex: true,
    customDomain: '',
  };
}

export function defaultIntegrations() {
  return {
    supabaseUrl: '',
    supabaseAnonKey: '',
    stripePaymentLink: '',
    resendWebhookUrl: '',
    customWebhookUrl: '',
    envVars: [],
  };
}

export function defaultReviewSettings() {
  return {
    enabled: true,
    allowVoiceNotes: true,
    welcomeNote: 'Click anywhere on the page to pin feedback directly to an element.',
    approvedBy: '',
    approvedVersion: null,
    approvedNote: '',
    approvedAt: null,
  };
}

function normalizeProject(projectDoc) {
  if (!projectDoc) return null;
  const obj = typeof projectDoc.toObject === 'function' ? projectDoc.toObject() : projectDoc;
  return {
    ...obj,
    _id: String(obj._id),
    userId: String(obj.userId),
    files: obj.files || {},
    plannedFiles: obj.plannedFiles || [],
    messages: obj.messages || [],
    versions: obj.versions || [],
    currentVersion: obj.currentVersion ?? 0,
    isPublished: Boolean(obj.isPublished),
    theme: { ...defaultTheme(), ...(obj.theme || {}) },
    voiceWidget: { ...defaultVoiceWidget(), ...(obj.voiceWidget || {}) },
    analytics: {
      ...defaultAnalytics(),
      ...(obj.analytics || {}),
      deviceCounts: {
        desktop: 0,
        tablet: 0,
        mobile: 0,
        ...(obj.analytics?.deviceCounts || {}),
      },
      uniqueSessions: Array.isArray(obj.analytics?.uniqueSessions)
        ? obj.analytics.uniqueSessions
        : [],
      dailyViews: obj.analytics?.dailyViews || {},
      referrers: obj.analytics?.referrers || {},
      recentEvents: Array.isArray(obj.analytics?.recentEvents)
        ? obj.analytics.recentEvents
        : [],
    },
    lastSecurityScan: obj.lastSecurityScan || null,
    deployments: {
      githubUrl: '',
      vercelUrl: '',
      lastDeployedAt: null,
      ...(obj.deployments || {}),
    },
    seo: { ...defaultSeo(), ...(obj.seo || {}) },
    integrations: {
      ...defaultIntegrations(),
      ...(obj.integrations || {}),
      envVars: Array.isArray(obj.integrations?.envVars) ? obj.integrations.envVars : [],
    },
    appData: obj.appData && typeof obj.appData === 'object' ? obj.appData : {},
    reviewSettings: {
      ...defaultReviewSettings(),
      ...(obj.reviewSettings || {}),
    },
    reviewPins: Array.isArray(obj.reviewPins) ? obj.reviewPins : [],
  };
}

export const userStore = {
  async findByEmail(email) {
    const normalized = email.trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      return User.findOne({ email: normalized });
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const user = db.users.find((u) => u.email === normalized);
      return user ? clone(user) : null;
    });
  },

  async findById(id) {
    if (getStorageMode() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const u = await User.findById(id);
      if (!u) return null;
      const { billing, changed } = normalizeBillingState(u.billing);
      if (changed) {
        u.billing = billing;
        u.markModified('billing');
        await u.save();
      }
      return sanitizeUser(u);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const idx = db.users.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      const { billing, changed } = normalizeBillingState(db.users[idx].billing);
      if (changed) {
        db.users[idx].billing = billing;
        db.users[idx].updatedAt = new Date().toISOString();
        await writeLocalDb(db);
      }
      return sanitizeUser(db.users[idx]);
    });
  },

  async create({ name, email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const initialBilling = createDefaultBilling('free', 'annual');
    if (getStorageMode() === 'mongodb') {
      const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        billing: initialBilling,
      });
      return sanitizeUser(user);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      if (db.users.some((u) => u.email === normalizedEmail)) {
        const err = new Error('Email already registered');
        err.code = 11000;
        throw err;
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const now = new Date().toISOString();
      const user = {
        _id: generateObjectIdHex(),
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        billing: initialBilling,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      await writeLocalDb(db);
      return sanitizeUser(user);
    });
  },

  async mutateBilling(userId, mutator) {
    if (getStorageMode() === 'mongodb') {
      if (!mongoose.isValidObjectId(userId)) return null;
      return withLock(async () => {
        const doc = await User.findById(userId);
        if (!doc) return null;
        const { billing } = normalizeBillingState(doc.billing);
        const result = mutator(billing);
        doc.billing = billing;
        doc.markModified('billing');
        await doc.save();
        return {
          user: sanitizeUser(doc),
          billing: buildPublicBillingSummary(doc.billing),
          result,
        };
      });
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const idx = db.users.findIndex((u) => String(u._id) === String(userId));
      if (idx === -1) return null;
      const { billing } = normalizeBillingState(db.users[idx].billing);
      const result = mutator(billing);
      db.users[idx].billing = billing;
      db.users[idx].updatedAt = new Date().toISOString();
      await writeLocalDb(db);
      return {
        user: sanitizeUser(db.users[idx]),
        billing: buildPublicBillingSummary(billing),
        result,
      };
    });
  },

  async consumeCredits(userId, { action, amount, label, projectId = null }) {
    const cost = Math.max(0, Math.floor(Number(amount) || 0));
    const outcome = await this.mutateBilling(userId, (billing) => {
      if (cost === 0) return { ok: true, spent: 0 };
      if (billing.credits < cost) {
        return {
          ok: false,
          currentCredits: billing.credits,
          requiredCredits: cost,
        };
      }
      billing.credits -= cost;
      const tx = {
        id: crypto.randomUUID(),
        type: 'spend',
        action: action || 'ai_action',
        amount: -cost,
        balanceAfter: billing.credits,
        label: label || 'AI generation',
        projectId: projectId ? String(projectId) : null,
        createdAt: new Date().toISOString(),
      };
      billing.transactions.unshift(tx);
      if (billing.transactions.length > 60) {
        billing.transactions = billing.transactions.slice(0, 60);
      }
      return { ok: true, spent: cost, transaction: tx };
    });

    if (!outcome) return { ok: false, notFound: true };
    return {
      ...outcome.result,
      billing: outcome.billing,
      user: outcome.user,
    };
  },

  async refundCredits(userId, { action, amount, label, projectId = null }) {
    const refund = Math.max(0, Math.floor(Number(amount) || 0));
    if (refund <= 0) return null;
    const outcome = await this.mutateBilling(userId, (billing) => {
      billing.credits += refund;
      const tx = {
        id: crypto.randomUUID(),
        type: 'refund',
        action: action || 'refund',
        amount: refund,
        balanceAfter: billing.credits,
        label: label || 'Automatic refund for failed request',
        projectId: projectId ? String(projectId) : null,
        createdAt: new Date().toISOString(),
      };
      billing.transactions.unshift(tx);
      if (billing.transactions.length > 60) {
        billing.transactions = billing.transactions.slice(0, 60);
      }
      return { ok: true, refunded: refund, transaction: tx };
    });
    return outcome ? { billing: outcome.billing, user: outcome.user } : null;
  },

  async changePlan(userId, { planId, billingCycle = 'annual' }) {
    const targetPlan = getPlanConfig(planId);
    const cleanCycle = billingCycle === 'monthly' ? 'monthly' : 'annual';
    const outcome = await this.mutateBilling(userId, (billing) => {
      const prevPlan = getPlanConfig(billing.plan);
      const isUpgrade = targetPlan.monthlyCredits > prevPlan.monthlyCredits;
      billing.plan = targetPlan.id;
      billing.billingCycle = cleanCycle;
      billing.monthlyAllowance = targetPlan.monthlyCredits;
      billing.cycleResetAt = new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000
      ).toISOString();

      let delta = 0;
      if (isUpgrade && billing.credits < targetPlan.monthlyCredits) {
        delta = targetPlan.monthlyCredits - billing.credits;
        billing.credits = targetPlan.monthlyCredits;
      }

      billing.transactions.unshift({
        id: crypto.randomUUID(),
        type: isUpgrade ? 'upgrade' : 'grant',
        action: `plan_${targetPlan.id}`,
        amount: delta,
        balanceAfter: billing.credits,
        label: isUpgrade
          ? `Upgraded to ${targetPlan.name} (${cleanCycle})`
          : `Switched to ${targetPlan.name} (${cleanCycle})`,
        projectId: null,
        createdAt: new Date().toISOString(),
      });
      if (billing.transactions.length > 60) {
        billing.transactions = billing.transactions.slice(0, 60);
      }
      return { ok: true, plan: targetPlan.id, delta };
    });
    return outcome;
  },

  async addTopupCredits(userId, packId) {
    const pack = TOPUP_PACKS.find((p) => p.id === packId);
    if (!pack) return null;
    const outcome = await this.mutateBilling(userId, (billing) => {
      billing.credits += pack.credits;
      billing.transactions.unshift({
        id: crypto.randomUUID(),
        type: 'topup',
        action: pack.id,
        amount: pack.credits,
        balanceAfter: billing.credits,
        label: `Added ${pack.name} (+${pack.credits} credits)`,
        projectId: null,
        createdAt: new Date().toISOString(),
      });
      if (billing.transactions.length > 60) {
        billing.transactions = billing.transactions.slice(0, 60);
      }
      return { ok: true, pack };
    });
    return outcome;
  },

  async verifyPassword(userRecord, candidatePassword) {
    if (!userRecord) return false;
    if (typeof userRecord.comparePassword === 'function') {
      return userRecord.comparePassword(candidatePassword);
    }
    return bcrypt.compare(candidatePassword, userRecord.password);
  },

  sanitize: sanitizeUser,
};

export const projectStore = {
  async create(data) {
    if (getStorageMode() === 'mongodb') {
      const doc = await Project.create(data);
      return normalizeProject(doc);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const now = new Date().toISOString();
      const project = {
        _id: generateObjectIdHex(),
        userId: String(data.userId),
        title: data.title,
        prompt: data.prompt,
        status: data.status || 'pending',
        errorMessage: data.errorMessage || '',
        isPublished: Boolean(data.isPublished),
        files: data.files || {},
        plannedFiles: data.plannedFiles || [],
        messages: data.messages || [],
        versions: data.versions || [],
        currentVersion: data.currentVersion ?? 0,
        providerUsed: data.providerUsed || '',
        theme: { ...defaultTheme(), ...(data.theme || {}) },
        voiceWidget: { ...defaultVoiceWidget(), ...(data.voiceWidget || {}) },
        analytics: defaultAnalytics(),
        lastSecurityScan: null,
        deployments: { githubUrl: '', vercelUrl: '', lastDeployedAt: null },
        reviewSettings: { ...defaultReviewSettings(), ...(data.reviewSettings || {}) },
        reviewPins: Array.isArray(data.reviewPins) ? data.reviewPins : [],
        createdAt: now,
        updatedAt: now,
      };
      db.projects.push(project);
      await writeLocalDb(db);
      return normalizeProject(clone(project));
    });
  },

  async findByUserId(userId) {
    if (getStorageMode() === 'mongodb') {
      const docs = await Project.find({ userId }).sort({ updatedAt: -1 });
      return docs.map(normalizeProject);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const list = db.projects
        .filter((p) => String(p.userId) === String(userId))
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      return list.map((p) => normalizeProject(clone(p)));
    });
  },

  async findById(id) {
    if (getStorageMode() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await Project.findById(id);
      return normalizeProject(doc);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const project = db.projects.find((p) => String(p._id) === String(id));
      return project ? normalizeProject(clone(project)) : null;
    });
  },

  async updateFields(id, updates) {
    if (getStorageMode() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await Project.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true }
      );
      return normalizeProject(doc);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const idx = db.projects.findIndex((p) => String(p._id) === String(id));
      if (idx === -1) return null;
      db.projects[idx] = {
        ...db.projects[idx],
        ...clone(updates),
        updatedAt: new Date().toISOString(),
      };
      await writeLocalDb(db);
      return normalizeProject(clone(db.projects[idx]));
    });
  },

  async mutate(id, mutator) {
    if (getStorageMode() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      return withLock(async () => {
        const doc = await Project.findById(id);
        if (!doc) return null;
        const plain = normalizeProject(doc);
        mutator(plain);
        doc.title = plain.title;
        doc.status = plain.status;
        doc.errorMessage = plain.errorMessage;
        doc.isPublished = plain.isPublished;
        doc.files = plain.files;
        doc.plannedFiles = plain.plannedFiles;
        doc.messages = plain.messages;
        doc.versions = plain.versions;
        doc.currentVersion = plain.currentVersion;
        doc.providerUsed = plain.providerUsed;
        doc.theme = plain.theme;
        doc.voiceWidget = plain.voiceWidget;
        doc.analytics = plain.analytics;
        doc.lastSecurityScan = plain.lastSecurityScan;
        doc.deployments = plain.deployments;
        doc.seo = plain.seo;
        doc.integrations = plain.integrations;
        doc.appData = plain.appData;
        doc.reviewSettings = plain.reviewSettings;
        doc.reviewPins = plain.reviewPins;
        doc.markModified('files');
        doc.markModified('plannedFiles');
        doc.markModified('messages');
        doc.markModified('versions');
        doc.markModified('theme');
        doc.markModified('voiceWidget');
        doc.markModified('analytics');
        doc.markModified('lastSecurityScan');
        doc.markModified('deployments');
        doc.markModified('seo');
        doc.markModified('integrations');
        doc.markModified('appData');
        doc.markModified('reviewSettings');
        doc.markModified('reviewPins');
        await doc.save();
        return normalizeProject(doc);
      });
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const idx = db.projects.findIndex((p) => String(p._id) === String(id));
      if (idx === -1) return null;
      const target = normalizeProject(db.projects[idx]);
      mutator(target);
      target.updatedAt = new Date().toISOString();
      db.projects[idx] = target;
      await writeLocalDb(db);
      return normalizeProject(clone(db.projects[idx]));
    });
  },

  async deleteById(id) {
    if (getStorageMode() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await Project.findByIdAndDelete(id);
      return Boolean(res);
    }
    return withLock(async () => {
      const db = await readLocalDb();
      const before = db.projects.length;
      db.projects = db.projects.filter((p) => String(p._id) !== String(id));
      if (db.projects.length === before) return false;
      await writeLocalDb(db);
      return true;
    });
  },
};
