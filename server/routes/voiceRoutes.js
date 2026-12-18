import express from 'express';
import { protect } from '../middleware/auth.js';
import { projectStore } from '../repositories/store.js';
import {
  listAvailableVoices,
  mintLiveEphemeralToken,
  SUPPORTED_LANGUAGES,
} from '../services/voiceService.js';

const router = express.Router();

router.get('/voices', async (_req, res) => {
  try {
    const data = await listAvailableVoices();
    return res.json({ ...data, languages: SUPPORTED_LANGUAGES });
  } catch (err) {
    console.error('[VoiceRoutes] List voices error:', err);
    return res.status(500).json({ message: 'Failed to load voices.' });
  }
});

// Mint short-lived Gemini 4 Live ephemeral token for Builder Co-Pilot
router.post('/co-builder/token', protect, async (req, res) => {
  try {
    const { projectId, voiceName = 'Kore', languageCode = 'en-US' } = req.body || {};
    const project = projectId ? await projectStore.findById(projectId) : null;

    const systemInstruction = `You are the Voli Voice Co-Builder helping the user design and edit their React website "${
      project?.title || 'Website'
    }" in real time.
Speak concisely (1 to 2 sentences). Whenever the user asks to edit colors, text, layout, sections, or themes, call the "modify_website" tool immediately and confirm verbally what you are updating. You can also call "switch_viewport" (desktop/tablet/mobile) or "apply_theme" when asked.`;

    const tools = [
      {
        functionDeclarations: [
          {
            name: 'modify_website',
            description: 'Apply a code or visual edit to the user website using a clear prompt.',
            behavior: 'NON_BLOCKING',
            parameters: {
              type: 'OBJECT',
              properties: {
                instruction: {
                  type: 'STRING',
                  description: 'Clear editing instruction for the website builder agent.',
                },
              },
              required: ['instruction'],
            },
          },
          {
            name: 'switch_viewport',
            description: 'Switch the preview viewport to desktop, tablet, or mobile.',
            behavior: 'NON_BLOCKING',
            parameters: {
              type: 'OBJECT',
              properties: {
                viewport: {
                  type: 'STRING',
                  enum: ['desktop', 'tablet', 'mobile'],
                },
              },
              required: ['viewport'],
            },
          },
        ],
      },
    ];

    const tokenPayload = await mintLiveEphemeralToken({
      systemInstruction,
      voiceName,
      tools,
      languageCode,
    });

    return res.json(tokenPayload);
  } catch (err) {
    console.error('[VoiceRoutes] Co-builder token error:', err);
    return res.status(500).json({
      mode: 'browser-voice',
      geminiLiveReady: false,
      reason: err?.message || 'Could not mint Gemini Live token — using Browser Voice fallback.',
    });
  }
});

export default router;
