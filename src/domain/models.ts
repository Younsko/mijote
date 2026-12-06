export type KitchenZoneId =
  | 'fridge'
  | 'freezer'
  | 'cupboard'
  | 'pantry'
  | 'drawers'
  | 'countertop';

export type InteractiveHotspotId = KitchenZoneId | 'stovetop';

export type Unit =
  | 'g'
  | 'kg'
  | 'ml'
  | 'L'
  | 'pièces'
  | 'portions'
  | 'c. à s.'
  | 'sachets';

export type ItemStatus =
  | 'unopened'
  | 'opened'
  | 'started'
  | 'frozen'
  | 'low'
  | 'empty';

export type Provenance =
  | 'manual'
  | 'ocr_receipt'
  | 'visual_photo'
  | 'confirmed_import'
  | 'demo';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type HobType = 'induction' | 'vitroceramique' | 'electrique' | 'gaz';

export interface AllergenInfo {
  name: string;
  certainty: 'confirmed' | 'uncertain';
}

export interface GenericProduct {
  id: string;
  name: string;
  aliases?: string[];
  category: string;
  defaultUnit: Unit;
  suggestedZone: KitchenZoneId;
  commonAllergens: string[];
  defaultLowStockThreshold: number;
}

export interface CommercialProductRef {
  brand?: string;
  reference?: string;
  packageSize?: number;
  packageUnit?: Unit;
  source: 'manual' | 'verified_catalog';
}

export interface InventoryItem {
  id: string;
  genericProductId?: string;
  name: string;
  commercialRef?: CommercialProductRef;
  remainingQuantity: number;
  initialPackageSize?: number;
  unit: Unit;
  location: KitchenZoneId;
  purchaseDate?: string;
  expiryDate?: string;
  frozenDate?: string;
  status: ItemStatus;
  allergens: AllergenInfo[];
  provenance: Provenance;
  confidence: number; // 0 to 1
  manualCorrections: string[];
  lowStockThreshold?: number;
  isDemo?: boolean;
  updatedAt: string;
}

export interface InventoryEvent {
  id: string;
  timestamp: string;
  type:
    | 'added'
    | 'consumed'
    | 'moved'
    | 'corrected'
    | 'depleted'
    | 'restocked_from_shopping';
  itemId: string;
  itemName: string;
  delta?: number;
  unit?: Unit;
  fromZone?: KitchenZoneId;
  toZone?: KitchenZoneId;
  source: Provenance;
  note?: string;
}

export interface RecipeIngredient {
  genericProductId?: string;
  name: string;
  quantity: number;
  unit: Unit;
  optional?: boolean;
  approximate?: boolean;
}

export interface RecipeSubstitution {
  forIngredient: string;
  substitute: string;
  effectExplanation: string;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  image: string;
  defaultServings: number;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: 'facile' | 'moyen';
  diets: ('vegetarien' | 'vegan' | 'sans_gluten' | 'rapide')[];
  utensils: string[];
  ingredients: RecipeIngredient[];
  steps: string[];
  hobAdvice: Record<HobType, string>;
  knownAllergens: string[];
  substitutions: RecipeSubstitution[];
  storageNote?: {
    text: string;
    source: string;
  };
}

export interface ShoppingItem {
  id: string;
  genericProductId?: string;
  name: string;
  quantity: number;
  unit: Unit;
  checked: boolean;
  brand?: string;
  format?: string;
  suggestedZone: KitchenZoneId;
  source: 'manual' | 'recipe' | 'low_stock';
  recipeTitle?: string;
}

export interface UserPreferences {
  avatarId?: string;
  hobType: HobType;
  defaultServings: number;
  allergies: string[];
  dietaryExclusions: string[];
  availableUtensils: string[];
  drawerCategoryLabel: string;
}

export interface OcrLineCandidate {
  id: string;
  detectedName: string;
  genericProductId?: string;
  matchedName: string;
  quantity: number;
  unit: Unit;
  suggestedZone: KitchenZoneId;
  confidence: ConfidenceLevel;
  confidenceNote?: string;
  brand?: string;
  format?: string;
  conflictResolution?: 'add_to_existing' | 'keep_separate';
}

export const ZONE_META: Record<
  KitchenZoneId,
  {
    label: string;
    shortLabel: string;
    description: string;
    sceneImage: string;
  }
> = {
  fridge: {
    label: 'Mon frigo',
    shortLabel: 'Frigo',
    description: 'Produits frais, plats ouverts, boissons et restes.',
    sceneImage: './assets/zone-fridge.jpg',
  },
  freezer: {
    label: 'Mon congélateur',
    shortLabel: 'Congélateur',
    description: 'Produits congelés, portions et dates de congélation.',
    sceneImage: './assets/zone-freezer.jpg',
  },
  cupboard: {
    label: 'Mon placard',
    shortLabel: 'Placard',
    description: 'Conserves, pâtes, riz, farine, huiles et produits secs.',
    sceneImage: './assets/zone-cupboard.jpg',
  },
  pantry: {
    label: 'Étagères & garde-manger',
    shortLabel: 'Étagères',
    description: 'Épices, condiments, aromates et réserves.',
    sceneImage: './assets/zone-pantry.jpg',
  },
  drawers: {
    label: 'Tiroirs',
    shortLabel: 'Tiroirs',
    description: 'Ustensiles, sachets cuisson et accessoires configurables.',
    sceneImage: './assets/zone-pantry.jpg',
  },
  countertop: {
    label: 'Plan de travail',
    shortLabel: 'Plan de travail',
    description: 'Fruits frais, achats récents ou produits à utiliser bientôt.',
    sceneImage: './assets/zone-pantry.jpg',
  },
};

export const HOB_LABELS: Record<HobType, string> = {
  induction: 'Induction',
  vitroceramique: 'Vitrocéramique',
  electrique: 'Électrique',
  gaz: 'Gaz',
};

export const STATUS_LABELS: Record<ItemStatus, string> = {
  unopened: 'Non ouvert',
  opened: 'Ouvert',
  started: 'Entamé',
  frozen: 'Congelé',
  low: 'Bientôt épuisé',
  empty: 'Épuisé',
};

export const PROVENANCE_LABELS: Record<Provenance, string> = {
  manual: 'Saisie manuelle',
  ocr_receipt: 'Ticket OCR',
  visual_photo: 'Reconnaissance photo',
  confirmed_import: 'Import confirmé',
  demo: 'Exemple démo',
};
