import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-4-hydrogen';

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

function getClient() {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

function extractJson(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  return JSON.parse(candidate);
}

export async function analyzeImageWithGemini({ base64, mimeType, mode }) {
  const ai = getClient();
  const instruction =
    mode === 'basket'
      ? `Analyse cette photo de courses ou d'aliments. Liste uniquement les produits alimentaires visibles. Ne devine jamais une marque, un prix ou un allergène non lisible.`
      : `Analyse ce ticket de caisse alimentaire. Extrais chaque ligne produit sans inventer de marque ni de poids si absent.`;

  const prompt = `${instruction}
Réponds UNIQUEMENT en JSON valide (tableau d'objets) avec les clés :
- detectedName (string, texte exact lu ou description courte)
- matchedName (string, nom générique propre en français)
- quantity (number, > 0)
- unit ("g" | "kg" | "ml" | "L" | "pièces" | "sachets")
- suggestedZone ("fridge" | "freezer" | "cupboard" | "pantry" | "drawers" | "countertop")
- confidence ("high" | "medium" | "low")
- confidenceNote (string courte en français)`;

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: [
      { type: 'text', text: prompt },
      { type: 'image', data: base64, mime_type: mimeType || 'image/jpeg' },
    ],
  });

  const parsed = extractJson(interaction.output_text);
  const lines = Array.isArray(parsed) ? parsed : [];
  return lines.map((line, idx) => ({
    id: `gem-ocr-${Date.now()}-${idx}`,
    detectedName: String(line.detectedName || line.matchedName || 'Article'),
    matchedName: String(line.matchedName || line.detectedName || 'Article'),
    quantity: Math.max(0.1, Number(line.quantity) || 1),
    unit: ['g', 'kg', 'ml', 'L', 'pièces', 'sachets'].includes(line.unit)
      ? line.unit
      : 'pièces',
    suggestedZone: [
      'fridge',
      'freezer',
      'cupboard',
      'pantry',
      'drawers',
      'countertop',
    ].includes(line.suggestedZone)
      ? line.suggestedZone
      : 'cupboard',
    confidence: ['high', 'medium', 'low'].includes(line.confidence)
      ? line.confidence
      : 'medium',
    confidenceNote: line.confidenceNote
      ? String(line.confidenceNote)
      : 'Extrait par Gemini — à confirmer.',
  }));
}

export async function generateRecipeWithGemini({ inventory, preferences, servings }) {
  const ai = getClient();
  const activeStock = (inventory || [])
    .filter((i) => i.status !== 'empty' && i.remainingQuantity > 0)
    .map((i) => `${i.name}: ${i.remainingQuantity} ${i.unit}${i.expiryDate ? ` (DLC ${i.expiryDate})` : ''}`)
    .join('\n');

  const prompt = `Tu es un chef cuisinier domestique français pour l'application mijoté.
Inventaire disponible :
${activeStock || 'Inventaire vide'}

Contraintes :
- Nombre de personnes : ${servings || 2}
- Plaque de cuisson : ${preferences?.hobType || 'induction'}
- Allergies strictement exclues : ${(preferences?.allergies || []).join(', ') || 'aucune'}
- Régimes : ${(preferences?.dietaryExclusions || []).join(', ') || 'aucun'}

Propose UNE recette réaliste, simple et chaleureuse utilisant en priorité les ingrédients disponibles (et les dates proches si présentes).
Réponds UNIQUEMENT en JSON valide avec les clés :
{
  "title": string,
  "description": string,
  "defaultServings": number,
  "prepMinutes": number,
  "cookMinutes": number,
  "difficulty": "facile" | "moyen",
  "diets": string[],
  "utensils": string[],
  "ingredients": [{ "name": string, "quantity": number, "unit": "g"|"kg"|"ml"|"L"|"pièces"|"portions"|"c. à s."|"sachets", "optional": boolean, "approximate": boolean }],
  "steps": string[],
  "hobAdvice": { "induction": string, "vitroceramique": string, "electrique": string, "gaz": string },
  "knownAllergens": string[],
  "substitutions": [{ "forIngredient": string, "substitute": string, "effectExplanation": string }]
}`;

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: prompt,
  });

  const raw = extractJson(interaction.output_text);
  return {
    id: `gem-rec-${Date.now()}`,
    title: String(raw.title || 'Recette du jour'),
    description: String(raw.description || ''),
    image: '/assets/recipes/poelee-legumes.png',
    defaultServings: Number(raw.defaultServings) || servings || 2,
    prepMinutes: Number(raw.prepMinutes) || 10,
    cookMinutes: Number(raw.cookMinutes) || 15,
    difficulty: raw.difficulty === 'moyen' ? 'moyen' : 'facile',
    diets: Array.isArray(raw.diets) ? raw.diets : [],
    utensils: Array.isArray(raw.utensils) ? raw.utensils : ['Poêle'],
    ingredients: Array.isArray(raw.ingredients) ? raw.ingredients : [],
    steps: Array.isArray(raw.steps) ? raw.steps : [],
    hobAdvice: raw.hobAdvice || {
      induction: 'Puissance moyenne adaptée.',
      vitroceramique: 'Anticipez l’inertie de la plaque.',
      electrique: 'Préchauffez doucement.',
      gaz: 'Feu doux à moyen.',
    },
    knownAllergens: Array.isArray(raw.knownAllergens) ? raw.knownAllergens : [],
    substitutions: Array.isArray(raw.substitutions) ? raw.substitutions : [],
  };
}
