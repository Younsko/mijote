import { GENERIC_PRODUCTS } from '../domain/demoData';
import type {
  ConfidenceLevel,
  GenericProduct,
  KitchenZoneId,
  OcrLineCandidate,
  Unit,
} from '../domain/models';

export interface IProductCatalogProvider {
  readonly isRemoteConnected: boolean;
  matchGenericProduct(rawLabel: string): GenericProduct | undefined;
}

export interface IOcrProvider {
  readonly isSimulated: boolean;
  scanReceiptDemo(fileName?: string): Promise<OcrLineCandidate[]>;
  scanBasketPhotoDemo(fileName?: string): Promise<OcrLineCandidate[]>;
  parseTextList(rawText: string): OcrLineCandidate[];
}

class LocalProductCatalog implements IProductCatalogProvider {
  readonly isRemoteConnected = false;

  matchGenericProduct(rawLabel: string): GenericProduct | undefined {
    const normalized = rawLabel.toLowerCase().trim();
    if (!normalized) return undefined;
    return GENERIC_PRODUCTS.find((gp) => {
      if (normalized.includes(gp.name.toLowerCase())) return true;
      return gp.aliases?.some((alias) => normalized.includes(alias.toLowerCase()));
    });
  }
}

export const productCatalog: IProductCatalogProvider = new LocalProductCatalog();

const UNIT_PATTERNS: { regex: RegExp; unit: Unit }[] = [
  { regex: /(\d+(?:[.,]\d+)?)\s*kg\b/i, unit: 'kg' },
  { regex: /(\d+(?:[.,]\d+)?)\s*g\b/i, unit: 'g' },
  { regex: /(\d+(?:[.,]\d+)?)\s*ml\b/i, unit: 'ml' },
  { regex: /(\d+(?:[.,]\d+)?)\s*l\b/i, unit: 'L' },
  { regex: /(\d+(?:[.,]\d+)?)\s*(?:pi[eè]ces?|pcs?|x)\b/i, unit: 'pièces' },
  { regex: /(\d+(?:[.,]\d+)?)\s*sachets?\b/i, unit: 'sachets' },
  { regex: /(\d+(?:[.,]\d+)?)\s*portions?\b/i, unit: 'portions' },
];

function guessZoneFromLabel(label: string, matched?: GenericProduct): KitchenZoneId {
  if (matched) return matched.suggestedZone;
  const lower = label.toLowerCase();
  if (lower.includes('surgel') || lower.includes('glace')) return 'freezer';
  if (lower.includes('lait') || lower.includes('yaourt') || lower.includes('fromage')) {
    return 'fridge';
  }
  if (lower.includes('pomme') || lower.includes('citron') || lower.includes('banane')) {
    return 'countertop';
  }
  return 'cupboard';
}

export function parseTextListToCandidates(rawText: string): OcrLineCandidate[] {
  const lines = rawText
    .split(/\r?\n|,|;/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.map((line, idx) => {
    let quantity = 1;
    let unit: Unit = 'pièces';
    let cleanedName = line;

    for (const pattern of UNIT_PATTERNS) {
      const m = line.match(pattern.regex);
      if (m) {
        quantity = Number(m[1].replace(',', '.')) || 1;
        unit = pattern.unit;
        cleanedName = line.replace(pattern.regex, '').trim();
        break;
      }
    }

    // Also handle leading quantity without unit, e.g. "6 oeufs"
    if (cleanedName === line) {
      const lead = line.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
      if (lead) {
        quantity = Number(lead[1].replace(',', '.')) || 1;
        cleanedName = lead[2].trim();
      }
    }

    cleanedName = cleanedName.replace(/^[-•*]\s*/, '').trim();
    if (!cleanedName) cleanedName = line;

    const matched = productCatalog.matchGenericProduct(cleanedName);
    const confidence: ConfidenceLevel = matched ? 'high' : 'medium';

    return {
      id: `ocr-txt-${Date.now()}-${idx}`,
      detectedName: line,
      genericProductId: matched?.id,
      matchedName: matched?.name ?? cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1),
      quantity,
      unit: unit === 'pièces' && matched && matched.defaultUnit !== 'pièces' && quantity === 1
        ? matched.defaultUnit
        : unit,
      suggestedZone: guessZoneFromLabel(cleanedName, matched),
      confidence,
      confidenceNote: matched
        ? 'Correspondance générique trouvée (à confirmer).'
        : 'Quantité ou format à vérifier avant ajout.',
    };
  });
}

class LocalDemoOcrService implements IOcrProvider {
  readonly isSimulated = true;

  async scanReceiptDemo(fileName?: string): Promise<OcrLineCandidate[]> {
    await new Promise((resolve) => setTimeout(resolve, 420));
    const suffix = fileName ? ` (${fileName})` : '';
    return [
      {
        id: `demo-ocr-1-${Date.now()}`,
        detectedName: `LAIT DEMI ECREME 1L${suffix ? '' : ''}`,
        genericProductId: 'gp-lait',
        matchedName: 'Lait',
        quantity: 1,
        unit: 'L',
        suggestedZone: 'fridge',
        confidence: 'high',
        confidenceNote: 'Reconnaissance démo — marque non supposée.',
      },
      {
        id: `demo-ocr-2-${Date.now()}`,
        detectedName: 'PATES PENNE 500G',
        genericProductId: 'gp-penne',
        matchedName: 'Penne',
        quantity: 500,
        unit: 'g',
        suggestedZone: 'cupboard',
        confidence: 'high',
        confidenceNote: 'Reconnaissance démo — format détecté 500 g.',
      },
      {
        id: `demo-ocr-3-${Date.now()}`,
        detectedName: 'POMMES VERGER VRAC',
        genericProductId: 'gp-pommes',
        matchedName: 'Pommes',
        quantity: 1,
        unit: 'kg',
        suggestedZone: 'countertop',
        confidence: 'medium',
        confidenceNote: 'Poids estimé à confirmer (mode démo).',
      },
      {
        id: `demo-ocr-4-${Date.now()}`,
        detectedName: 'ART DIV FRAIS ?',
        matchedName: 'Article frais à préciser',
        quantity: 1,
        unit: 'pièces',
        suggestedZone: 'fridge',
        confidence: 'low',
        confidenceNote: 'Ligne floue sur le ticket — vérifiez le nom et la quantité.',
      },
    ];
  }

  async scanBasketPhotoDemo(): Promise<OcrLineCandidate[]> {
    await new Promise((resolve) => setTimeout(resolve, 420));
    return [
      {
        id: `demo-vis-1-${Date.now()}`,
        detectedName: 'Bouteille blanche (lait probable)',
        genericProductId: 'gp-lait',
        matchedName: 'Lait',
        quantity: 1,
        unit: 'L',
        suggestedZone: 'fridge',
        confidence: 'medium',
        confidenceNote: 'Contenance visuelle estimée à 1 L (à confirmer).',
      },
      {
        id: `demo-vis-2-${Date.now()}`,
        detectedName: 'Botte de carottes',
        genericProductId: 'gp-carottes',
        matchedName: 'Carottes',
        quantity: 500,
        unit: 'g',
        suggestedZone: 'fridge',
        confidence: 'medium',
        confidenceNote: 'Poids non visible sur photo — valeur indicative.',
      },
      {
        id: `demo-vis-3-${Date.now()}`,
        detectedName: 'Pommes rouges (x4 visibles)',
        genericProductId: 'gp-pommes',
        matchedName: 'Pommes',
        quantity: 4,
        unit: 'pièces',
        suggestedZone: 'countertop',
        confidence: 'high',
        confidenceNote: 'Comptage visuel (mode démo).',
      },
    ];
  }

  parseTextList(rawText: string): OcrLineCandidate[] {
    return parseTextListToCandidates(rawText);
  }
}

export const ocrImportService: IOcrProvider = new LocalDemoOcrService();
