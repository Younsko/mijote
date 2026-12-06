import type {
  AllergenInfo,
  InventoryItem,
  OcrLineCandidate,
  Recipe,
  Unit,
  UserPreferences,
} from '../domain/models';
import type { PersistedKitchenState } from './storageRepository';

export interface BackendHealth {
  ok: boolean;
  geminiConfigured: boolean;
  openFoodFactsReady: boolean;
  storageMode: 'sqlite' | 'offline';
}

export interface CatalogProductHit {
  code: string;
  name: string;
  brand?: string;
  reference?: string;
  packageSize?: number;
  packageUnit?: Unit;
  quantityLabel?: string;
  allergens: AllergenInfo[];
  source: 'verified_catalog';
}

export async function fetchBackendHealth(): Promise<BackendHealth> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) throw new Error('Health HTTP error');
    const data = (await res.json()) as Partial<BackendHealth>;
    return {
      ok: Boolean(data.ok),
      geminiConfigured: Boolean(data.geminiConfigured),
      openFoodFactsReady: Boolean(data.openFoodFactsReady),
      storageMode: data.storageMode ?? 'sqlite',
    };
  } catch {
    return {
      ok: false,
      geminiConfigured: false,
      openFoodFactsReady: false,
      storageMode: 'offline',
    };
  }
}

export async function searchCatalogProducts(
  query: string,
): Promise<{ ok: boolean; results: CatalogProductHit[]; error?: string }> {
  try {
    const res = await fetch(
      `/api/catalog/search?q=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(9000) },
    );
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        results: [],
        error: data.error || 'Recherche Open Food Facts indisponible.',
      };
    }
    return { ok: true, results: data.results ?? [] };
  } catch {
    return {
      ok: false,
      results: [],
      error: 'Backend proxy non démarré (lancez npm run server).',
    };
  }
}

export async function scanImageWithBackend(params: {
  base64: string;
  mimeType: string;
  mode: 'receipt' | 'basket';
}): Promise<{
  ok: boolean;
  simulated: boolean;
  candidates?: OcrLineCandidate[];
  reason?: string;
}> {
  try {
    const res = await fetch('/api/ocr/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      simulated: Boolean(data.simulated),
      candidates: data.candidates,
      reason: data.reason || data.error,
    };
  } catch {
    return {
      ok: false,
      simulated: true,
      reason: 'Backend proxy non joignable.',
    };
  }
}

export async function generateRecipeWithBackend(params: {
  inventory: InventoryItem[];
  preferences: UserPreferences;
  servings: number;
}): Promise<{
  ok: boolean;
  configured: boolean;
  recipe?: Recipe;
  reason?: string;
}> {
  try {
    const res = await fetch('/api/ai/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(25000),
    });
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      configured: Boolean(data.configured),
      recipe: data.recipe,
      reason: data.reason || data.error,
    };
  } catch {
    return {
      ok: false,
      configured: false,
      reason: 'Backend proxy non joignable (lancez npm run server).',
    };
  }
}

export async function loadRemoteState(): Promise<{
  state: PersistedKitchenState | null;
  storageMode: 'sqlite' | 'offline';
}> {
  try {
    const res = await fetch('/api/state', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return { state: null, storageMode: 'offline' };
    const data = await res.json();
    return {
      state: data?.state ?? null,
      storageMode: data?.storageMode ?? 'sqlite',
    };
  } catch {
    return { state: null, storageMode: 'offline' };
  }
}

export async function saveRemoteState(
  state: PersistedKitchenState,
): Promise<boolean> {
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
