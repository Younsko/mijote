import 'dotenv/config';
import express from 'express';
import { getStorageMode, readState, writeState } from './db.mjs';
import {
  analyzeImageWithGemini,
  generateRecipeWithGemini,
  isGeminiConfigured,
} from './geminiService.mjs';
import { searchOpenFoodFacts } from './openFoodFacts.mjs';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json({ limit: '12mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    openFoodFactsReady: true,
    storageMode: getStorageMode(),
  });
});

app.get('/api/catalog/search', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const results = await searchOpenFoodFacts(q);
    res.json({ ok: true, results });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Open Food Facts',
    });
  }
});

app.post('/api/ocr/scan', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.json({
      ok: false,
      simulated: true,
      reason: 'GEMINI_API_KEY non configurée côté serveur.',
    });
  }
  try {
    const { base64, mimeType, mode } = req.body || {};
    if (!base64) {
      return res.status(400).json({ ok: false, error: 'Image base64 requise.' });
    }
    const candidates = await analyzeImageWithGemini({ base64, mimeType, mode });
    res.json({ ok: true, simulated: false, candidates });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Gemini OCR',
    });
  }
});

app.post('/api/ai/recipes', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.json({
      ok: false,
      configured: false,
      reason: 'GEMINI_API_KEY non configurée dans .env côté serveur.',
    });
  }
  try {
    const { inventory, preferences, servings } = req.body || {};
    const recipe = await generateRecipeWithGemini({
      inventory,
      preferences,
      servings,
    });
    res.json({ ok: true, configured: true, recipe });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur génération recette Gemini',
    });
  }
});

app.get('/api/state', async (_req, res) => {
  try {
    const state = await readState('default');
    res.json({ ok: true, storageMode: getStorageMode(), state });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur lecture base',
    });
  }
});

app.put('/api/state', async (req, res) => {
  try {
    const state = req.body;
    if (!state || typeof state !== 'object') {
      return res.status(400).json({ ok: false, error: 'État invalide.' });
    }
    const info = await writeState(state, 'default');
    res.json({ ok: true, ...info });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur écriture base',
    });
  }
});

app.listen(PORT, () => {
  console.log(
    `mijoté backend listening on http://localhost:${PORT} (storage=${getStorageMode()}, gemini=${isGeminiConfigured()})`,
  );
});
