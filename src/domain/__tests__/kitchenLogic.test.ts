import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, RECIPES } from '../demoData';
import type { InventoryItem, OcrLineCandidate } from '../models';
import { scaleQuantity } from '../units';
import { aiAssistant } from '../../services/aiAssistantService';
import { parseTextListToCandidates } from '../../services/ocrImportService';
import { applyValidatedOcrImport } from '../../store/KitchenContext';
// @ts-expect-error ESM server helper tested directly
import { normalizeOpenFoodFactsProduct } from '../../../server/openFoodFacts.mjs';

describe('mijoté domain & AI logic', () => {
  it('scales recipe quantities proportionally by servings', () => {
    // 220g for 2 servings -> 440g for 4 servings
    expect(scaleQuantity(220, 2, 4, 'g')).toBe(440);
    // 4 pieces for 2 servings -> 6 pieces for 3 servings
    expect(scaleQuantity(4, 2, 3, 'pièces')).toBe(6);
  });

  it('keeps remainingQuantity and initialPackageSize separate and never overwrites manual entries silently on OCR import', () => {
    const manualItem: InventoryItem = {
      id: 'manual-penne',
      genericProductId: 'gp-penne',
      name: 'Penne',
      remainingQuantity: 200,
      initialPackageSize: 500,
      unit: 'g',
      location: 'cupboard',
      status: 'started',
      allergens: [{ name: 'Gluten', certainty: 'confirmed' }],
      provenance: 'manual',
      confidence: 1,
      manualCorrections: [],
      updatedAt: new Date().toISOString(),
    };

    const ocrCandidate: OcrLineCandidate = {
      id: 'ocr-1',
      detectedName: 'PATES PENNE 500G',
      genericProductId: 'gp-penne',
      matchedName: 'Penne',
      quantity: 500,
      unit: 'g',
      suggestedZone: 'cupboard',
      confidence: 'high',
      conflictResolution: 'keep_separate',
    };

    const result = applyValidatedOcrImport([manualItem], [], [ocrCandidate], 'ocr_receipt');

    // Manual item must remain untouched at 200g / 500g
    const untouchedManual = result.inventory.find((i) => i.id === 'manual-penne');
    expect(untouchedManual?.remainingQuantity).toBe(200);
    expect(untouchedManual?.initialPackageSize).toBe(500);
    // New OCR item added separately
    expect(result.inventory).toHaveLength(2);
  });

  it('filters out recipes with declared allergies and alerts on uncertain allergens', () => {
    const prefsWithGlutenAllergy = {
      ...DEFAULT_PREFERENCES,
      allergies: ['Gluten'],
    };
    const results = aiAssistant.evaluateRecipes(RECIPES, [], prefsWithGlutenAllergy);
    const hasSpaghetti = results.some((r) => r.recipe.id === 'rec-spaghetti-tomate');
    expect(hasSpaghetti).toBe(false);

    // Uncertain allergen on an inventory item triggers alert
    const uncertainItem: InventoryItem = {
      id: 'uncertain-cheese',
      genericProductId: 'gp-comte',
      name: 'Fromage artisanal',
      remainingQuantity: 100,
      unit: 'g',
      location: 'fridge',
      status: 'opened',
      allergens: [{ name: 'Lait / lactose', certainty: 'uncertain' }],
      provenance: 'ocr_receipt',
      confidence: 0.6,
      manualCorrections: [],
      updatedAt: new Date().toISOString(),
    };
    const omelette = RECIPES.find((r) => r.id === 'rec-omelette-herbes')!;
    const evalSingle = aiAssistant.evaluateSingleRecipe(
      omelette,
      [uncertainItem],
      DEFAULT_PREFERENCES,
      2,
    );
    expect(evalSingle.uncertainAllergenAlerts.length).toBeGreaterThan(0);
  });

  it('prioritizes expiring items only when expiryDate is known', () => {
    const refDate = new Date('2026-12-06T12:00:00Z');
    const itemWithKnownExpiry: InventoryItem = {
      id: 'exp-tomato',
      genericProductId: 'gp-tomates',
      name: 'Tomates',
      remainingQuantity: 5,
      unit: 'pièces',
      location: 'fridge',
      expiryDate: '2026-12-07',
      status: 'opened',
      allergens: [],
      provenance: 'manual',
      confidence: 1,
      manualCorrections: [],
      updatedAt: refDate.toISOString(),
    };
    const itemWithoutExpiry: InventoryItem = {
      id: 'no-exp-pasta',
      genericProductId: 'gp-spaghetti',
      name: 'Spaghetti',
      remainingQuantity: 500,
      unit: 'g',
      location: 'cupboard',
      status: 'unopened',
      allergens: [],
      provenance: 'manual',
      confidence: 1,
      manualCorrections: [],
      updatedAt: refDate.toISOString(),
    };

    const spaghetti = RECIPES.find((r) => r.id === 'rec-spaghetti-tomate')!;
    const evalRes = aiAssistant.evaluateSingleRecipe(
      spaghetti,
      [itemWithKnownExpiry, itemWithoutExpiry],
      DEFAULT_PREFERENCES,
      2,
      refDate,
    );
    expect(evalRes.expiringMatches).toHaveLength(1);
    expect(evalRes.expiringMatches[0].name).toBe('Tomates');
  });

  it('parses real pasted shopping text lines into structured OCR candidates', () => {
    const parsed = parseTextListToCandidates('Lait 1 L\n500 g Pâtes\n6 œufs');
    expect(parsed).toHaveLength(3);
    expect(parsed[0].matchedName).toBe('Lait');
    expect(parsed[0].quantity).toBe(1);
    expect(parsed[0].unit).toBe('L');
    expect(parsed[1].quantity).toBe(500);
    expect(parsed[1].unit).toBe('g');
    expect(parsed[2].quantity).toBe(6);
  });

  it('normalizes Open Food Facts products without inventing missing fields', () => {
    const normalized = normalizeOpenFoodFactsProduct({
      code: '3017620422003',
      product_name_fr: 'Pâte à tartiner',
      brands: 'Ferrero, Nutella',
      quantity: '400 g',
      allergens_tags: ['en:milk', 'en:nuts', 'en:soybeans'],
    });
    expect(normalized).toMatchObject({
      code: '3017620422003',
      name: 'Pâte à tartiner',
      brand: 'Ferrero',
      reference: 'EAN 3017620422003',
      packageSize: 400,
      packageUnit: 'g',
      source: 'verified_catalog',
    });
    expect(normalized.allergens).toHaveLength(3);
    expect(normalized.allergens[0]).toEqual({
      name: 'Lait / lactose',
      certainty: 'confirmed',
    });
  });
});
