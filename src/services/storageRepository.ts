import type {
  InventoryEvent,
  InventoryItem,
  ShoppingItem,
  UserPreferences,
} from '../domain/models';
import { DEFAULT_PREFERENCES } from '../domain/demoData';

const STORAGE_KEY = 'mijote_v1_state';

export interface PersistedKitchenState {
  version: 1;
  inventory: InventoryItem[];
  events: InventoryEvent[];
  shoppingList: ShoppingItem[];
  savedRecipeIds: string[];
  preferences: UserPreferences;
  hasDemoData: boolean;
}

export function createInitialState(): PersistedKitchenState {
  return {
    version: 1,
    inventory: [],
    events: [],
    shoppingList: [],
    savedRecipeIds: [],
    preferences: { ...DEFAULT_PREFERENCES },
    hasDemoData: false,
  };
}

export function loadKitchenState(): PersistedKitchenState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedKitchenState>;
    if (parsed.version !== 1 || !Array.isArray(parsed.inventory)) {
      return createInitialState();
    }
    return {
      version: 1,
      inventory: parsed.inventory,
      events: Array.isArray(parsed.events) ? parsed.events : [],
      shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : [],
      savedRecipeIds: Array.isArray(parsed.savedRecipeIds)
        ? parsed.savedRecipeIds
        : [],
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences ?? {}),
      },
      hasDemoData:
        typeof parsed.hasDemoData === 'boolean'
          ? parsed.hasDemoData
          : parsed.inventory.some((item) => item.isDemo),
    };
  } catch {
    return createInitialState();
  }
}

export function saveKitchenState(state: PersistedKitchenState): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportKitchenStateJson(state: PersistedKitchenState): string {
  return JSON.stringify(state, null, 2);
}
