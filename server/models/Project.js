import mongoose from 'mongoose';

const plannedFileSchema = new mongoose.Schema(
  {
    path: { type: String, required: true },
    description: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'active', 'completed', 'failed'],
      default: 'pending',
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    type: {
      type: String,
      enum: ['text', 'plan', 'file', 'status', 'error', 'discuss', 'fix', 'voice'],
      default: 'text',
    },
    filePath: { type: String, default: null },
    filesTouched: { type: [String], default: [] },
    attachments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    versionNumber: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const versionSchema = new mongoose.Schema(
  {
    versionNumber: { type: Number, required: true },
    label: { type: String, required: true },
    prompt: { type: String, default: '' },
    files: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    prompt: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'generating', 'completed', 'failed'],
      default: 'pending',
    },
    errorMessage: {
      type: String,
      default: '',
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    files: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    plannedFiles: {
      type: [plannedFileSchema],
      default: [],
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
    versions: {
      type: [versionSchema],
      default: [],
    },
    currentVersion: {
      type: Number,
      default: 0,
    },
    providerUsed: {
      type: String,
      default: '',
    },
    theme: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        primaryColor: 'indigo',
        font: 'Plus Jakarta Sans',
        darkMode: false,
        radius: 'rounded',
      },
    },
    voiceWidget: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        enabled: false,
        assistantName: 'Site Concierge',
        greeting: 'Hi! Ask me anything about this website by voice or chat.',
        voiceName: 'Kore',
        language: 'en-US',
        accentColor: 'indigo',
        knowledgeBase: '',
        kbFileName: '',
        systemInstructions: '',
      },
    },
    analytics: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        totalViews: 0,
        uniqueSessions: [],
        voiceInteractions: 0,
        deviceCounts: { desktop: 0, tablet: 0, mobile: 0 },
        dailyViews: {},
        referrers: {},
        recentEvents: [],
      },
    },
    lastSecurityScan: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    deployments: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        githubUrl: '',
        vercelUrl: '',
        lastDeployedAt: null,
      },
    },
    seo: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        title: '',
        description: '',
        ogImage: '',
        favicon: '',
        robotsIndex: true,
        customDomain: '',
      },
    },
    integrations: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        supabaseUrl: '',
        supabaseAnonKey: '',
        stripePaymentLink: '',
        resendWebhookUrl: '',
        customWebhookUrl: '',
        envVars: [],
      },
    },
    appData: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    reviewSettings: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        enabled: true,
        allowVoiceNotes: true,
        welcomeNote: 'Click anywhere on the page to pin feedback directly to an element.',
        approvedBy: '',
        approvedVersion: null,
        approvedNote: '',
        approvedAt: null,
      },
    },
    reviewPins: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  { timestamps: true, minimize: false }
);

const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);
export default Project;
