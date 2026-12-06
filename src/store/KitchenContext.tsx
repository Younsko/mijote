import React, { createContext, useContext, useEffect, useReducer } from 'react';
import {
  createDemoInventory,
  createDemoShoppingList,
  DEFAULT_PREFERENCES,
} from '../domain/demoData';
import type {
  InventoryEvent,
  InventoryItem,
  KitchenZoneId,
  OcrLineCandidate,
  Provenance,
  Recipe,
  ShoppingItem,
  Unit,
  UserPreferences,
} from '../domain/models';
import { getStepForUnit } from '../domain/units';
import { loadRemoteState, saveRemoteState } from '../services/backendClient';
import {
  loadKitchenState,
  saveKitchenState,
  type PersistedKitchenState,
} from '../services/storageRepository';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface KitchenState extends PersistedKitchenState {
  generatedRecipes: Recipe[];
  toast: ToastMessage | null;
}

type Action =
  | { type: 'ADD_ITEM'; item: InventoryItem }
  | { type: 'UPDATE_ITEM'; item: InventoryItem; note?: string }
  | { type: 'ADJUST_QTY'; id: string; delta: number }
  | { type: 'MOVE_ITEM'; id: string; toZone: KitchenZoneId }
  | { type: 'MARK_EMPTY'; id: string }
  | { type: 'DELETE_ITEM'; id: string }
  | {
      type: 'IMPORT_OCR_ITEMS';
      candidates: OcrLineCandidate[];
      provenance: Provenance;
    }
  | { type: 'ADD_SHOPPING_ITEM'; item: Omit<ShoppingItem, 'id' | 'checked'> }
  | { type: 'ADD_SHOPPING_BATCH'; items: Omit<ShoppingItem, 'id' | 'checked'>[] }
  | { type: 'TOGGLE_SHOPPING'; id: string }
  | { type: 'UPDATE_SHOPPING_QTY'; id: string; delta: number }
  | { type: 'DELETE_SHOPPING'; id: string }
  | {
      type: 'STORE_CHECKED_SHOPPING';
      placements: Record<string, KitchenZoneId>;
    }
  | { type: 'TOGGLE_SAVED_RECIPE'; recipeId: string }
  | { type: 'UPDATE_PREFERENCES'; patch: Partial<UserPreferences> }
  | { type: 'CLEAR_DEMO_DATA' }
  | { type: 'RESET_DEMO_DATA' }
  | { type: 'ADD_GENERATED_RECIPE'; recipe: Recipe }
  | { type: 'HYDRATE_REMOTE'; remote: PersistedKitchenState }
  | { type: 'SHOW_TOAST'; text: string; tone?: 'success' | 'info' | 'error' }
  | { type: 'DISMISS_TOAST' };

function makeEvent(
  partial: Omit<InventoryEvent, 'id' | 'timestamp'>,
): InventoryEvent {
  return {
    ...partial,
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
}

function computeNextStatus(item: InventoryItem, nextQty: number): InventoryItem['status'] {
  if (nextQty <= 0) return 'empty';
  if (item.location === 'freezer') return 'frozen';
  if (item.lowStockThreshold !== undefined && nextQty <= item.lowStockThreshold) {
    return 'low';
  }
  if (item.initialPackageSize && nextQty < item.initialPackageSize) {
    return 'started';
  }
  return item.status === 'empty' || item.status === 'low' ? 'opened' : item.status;
}

export function applyValidatedOcrImport(
  inventory: InventoryItem[],
  events: InventoryEvent[],
  candidates: OcrLineCandidate[],
  provenance: Provenance,
): { inventory: InventoryItem[]; events: InventoryEvent[]; addedCount: number } {
  const nextInventory = [...inventory];
  const nextEvents = [...events];
  const now = new Date().toISOString();
  let addedCount = 0;

  for (const cand of candidates) {
    const existingIndex = nextInventory.findIndex(
      (item) =>
        item.status !== 'empty' &&
        (item.genericProductId && cand.genericProductId
          ? item.genericProductId === cand.genericProductId
          : item.name.toLowerCase().trim() === cand.matchedName.toLowerCase().trim()),
    );

    // Never silently overwrite a manual quantity: only merge if user chose add_to_existing
    if (existingIndex >= 0 && cand.conflictResolution === 'add_to_existing') {
      const existing = nextInventory[existingIndex];
      const updatedQty = existing.remainingQuantity + cand.quantity;
      nextInventory[existingIndex] = {
        ...existing,
        remainingQuantity: updatedQty,
        status: computeNextStatus(existing, updatedQty),
        updatedAt: now,
      };
      nextEvents.unshift(
        makeEvent({
          type: 'added',
          itemId: existing.id,
          itemName: existing.name,
          delta: cand.quantity,
          unit: cand.unit,
          source: provenance,
          note: 'Ajouté au stock existant après validation',
        }),
      );
      addedCount += 1;
    } else {
      const newItem: InventoryItem = {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        genericProductId: cand.genericProductId,
        name: cand.matchedName,
        commercialRef: cand.brand
          ? { brand: cand.brand, source: 'manual' }
          : undefined,
        remainingQuantity: cand.quantity,
        initialPackageSize: cand.quantity,
        unit: cand.unit,
        location: cand.suggestedZone,
        purchaseDate: now.slice(0, 10),
        status: cand.suggestedZone === 'freezer' ? 'frozen' : 'unopened',
        allergens: [],
        provenance,
        confidence:
          cand.confidence === 'high' ? 0.9 : cand.confidence === 'medium' ? 0.65 : 0.4,
        manualCorrections:
          cand.matchedName !== cand.detectedName
            ? [`Libellé original : ${cand.detectedName}`]
            : [],
        isDemo: false,
        updatedAt: now,
      };
      nextInventory.unshift(newItem);
      nextEvents.unshift(
        makeEvent({
          type: 'added',
          itemId: newItem.id,
          itemName: newItem.name,
          delta: newItem.remainingQuantity,
          unit: newItem.unit,
          toZone: newItem.location,
          source: provenance,
        }),
      );
      addedCount += 1;
    }
  }

  return { inventory: nextInventory, events: nextEvents, addedCount };
}

function kitchenReducer(state: KitchenState, action: Action): KitchenState {
  const now = new Date().toISOString();
  switch (action.type) {
    case 'ADD_ITEM': {
      const evt = makeEvent({
        type: 'added',
        itemId: action.item.id,
        itemName: action.item.name,
        delta: action.item.remainingQuantity,
        unit: action.item.unit,
        toZone: action.item.location,
        source: action.item.provenance,
      });
      return {
        ...state,
        inventory: [action.item, ...state.inventory],
        events: [evt, ...state.events],
        toast: { id: Date.now(), text: `${action.item.name} ajouté à la cuisine`, tone: 'success' },
      };
    }

    case 'UPDATE_ITEM': {
      const nextInventory = state.inventory.map((it) =>
        it.id === action.item.id ? { ...action.item, updatedAt: now } : it,
      );
      const evt = makeEvent({
        type: 'corrected',
        itemId: action.item.id,
        itemName: action.item.name,
        source: 'manual',
        note: action.note ?? 'Modification manuelle',
      });
      return {
        ...state,
        inventory: nextInventory,
        events: [evt, ...state.events],
        toast: { id: Date.now(), text: `${action.item.name} mis à jour`, tone: 'success' },
      };
    }

    case 'ADJUST_QTY': {
      let targetName = '';
      let targetUnit: Unit = 'pièces';
      const nextInventory = state.inventory.map((it) => {
        if (it.id !== action.id) return it;
        targetName = it.name;
        targetUnit = it.unit;
        const nextQty = Math.max(
          0,
          Math.round((it.remainingQuantity + action.delta) * 100) / 100,
        );
        return {
          ...it,
          remainingQuantity: nextQty,
          status: computeNextStatus(it, nextQty),
          updatedAt: now,
        };
      });
      const evt = makeEvent({
        type: action.delta < 0 ? 'consumed' : 'corrected',
        itemId: action.id,
        itemName: targetName,
        delta: action.delta,
        unit: targetUnit,
        source: 'manual',
      });
      return {
        ...state,
        inventory: nextInventory,
        events: [evt, ...state.events],
      };
    }

    case 'MOVE_ITEM': {
      let movedName = '';
      let fromZone: KitchenZoneId | undefined;
      const nextInventory = state.inventory.map((it) => {
        if (it.id !== action.id) return it;
        movedName = it.name;
        fromZone = it.location;
        return {
          ...it,
          location: action.toZone,
          status:
            action.toZone === 'freezer'
              ? ('frozen' as const)
              : it.status === 'frozen'
                ? ('opened' as const)
                : it.status,
          frozenDate:
            action.toZone === 'freezer' ? it.frozenDate ?? now.slice(0, 10) : it.frozenDate,
          updatedAt: now,
        };
      });
      const evt = makeEvent({
        type: 'moved',
        itemId: action.id,
        itemName: movedName,
        fromZone,
        toZone: action.toZone,
        source: 'manual',
      });
      return {
        ...state,
        inventory: nextInventory,
        events: [evt, ...state.events],
        toast: { id: Date.now(), text: `${movedName} déplacé`, tone: 'info' },
      };
    }

    case 'MARK_EMPTY': {
      let name = '';
      const nextInventory = state.inventory.map((it) => {
        if (it.id !== action.id) return it;
        name = it.name;
        return {
          ...it,
          remainingQuantity: 0,
          status: 'empty' as const,
          updatedAt: now,
        };
      });
      const evt = makeEvent({
        type: 'depleted',
        itemId: action.id,
        itemName: name,
        source: 'manual',
      });
      return {
        ...state,
        inventory: nextInventory,
        events: [evt, ...state.events],
        toast: { id: Date.now(), text: `${name} marqué épuisé`, tone: 'info' },
      };
    }

    case 'DELETE_ITEM': {
      return {
        ...state,
        inventory: state.inventory.filter((it) => it.id !== action.id),
        toast: { id: Date.now(), text: 'Article retiré', tone: 'info' },
      };
    }

    case 'IMPORT_OCR_ITEMS': {
      const res = applyValidatedOcrImport(
        state.inventory,
        state.events,
        action.candidates,
        action.provenance,
      );
      return {
        ...state,
        inventory: res.inventory,
        events: res.events,
        toast: {
          id: Date.now(),
          text: `${res.addedCount} article${res.addedCount > 1 ? 's' : ''} ajouté${res.addedCount > 1 ? 's' : ''} à la cuisine`,
          tone: 'success',
        },
      };
    }

    case 'ADD_SHOPPING_ITEM': {
      const newShop: ShoppingItem = {
        ...action.item,
        id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        checked: false,
      };
      return {
        ...state,
        shoppingList: [newShop, ...state.shoppingList],
        toast: { id: Date.now(), text: `${newShop.name} ajouté aux courses`, tone: 'success' },
      };
    }

    case 'ADD_SHOPPING_BATCH': {
      const nextList = [...state.shoppingList];
      let added = 0;
      for (const incoming of action.items) {
        const exists = nextList.some(
          (s) => !s.checked && s.name.toLowerCase() === incoming.name.toLowerCase(),
        );
        if (!exists) {
          nextList.push({
            ...incoming,
            id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${added}`,
            checked: false,
          });
          added += 1;
        }
      }
      return {
        ...state,
        shoppingList: nextList,
        toast: {
          id: Date.now(),
          text:
            added > 0
              ? `${added} article${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} aux courses`
              : 'Ces articles sont déjà dans votre liste',
          tone: 'success',
        },
      };
    }

    case 'TOGGLE_SHOPPING':
      return {
        ...state,
        shoppingList: state.shoppingList.map((s) =>
          s.id === action.id ? { ...s, checked: !s.checked } : s,
        ),
      };

    case 'UPDATE_SHOPPING_QTY':
      return {
        ...state,
        shoppingList: state.shoppingList.map((s) => {
          if (s.id !== action.id) return s;
          const step = getStepForUnit(s.unit);
          const nextQty = Math.max(step, Math.round((s.quantity + action.delta) * 100) / 100);
          return { ...s, quantity: nextQty };
        }),
      };

    case 'DELETE_SHOPPING':
      return {
        ...state,
        shoppingList: state.shoppingList.filter((s) => s.id !== action.id),
      };

    case 'STORE_CHECKED_SHOPPING': {
      const checkedItems = state.shoppingList.filter((s) => s.checked);
      if (checkedItems.length === 0) return state;

      const nextInventory = [...state.inventory];
      const nextEvents = [...state.events];

      for (const sItem of checkedItems) {
        const targetZone = action.placements[sItem.id] ?? sItem.suggestedZone;
        const newItem: InventoryItem = {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          genericProductId: sItem.genericProductId,
          name: sItem.name,
          commercialRef: sItem.brand
            ? { brand: sItem.brand, source: 'manual' }
            : undefined,
          remainingQuantity: sItem.quantity,
          initialPackageSize: sItem.quantity,
          unit: sItem.unit,
          location: targetZone,
          purchaseDate: now.slice(0, 10),
          status: targetZone === 'freezer' ? 'frozen' : 'unopened',
          allergens: [],
          provenance: 'confirmed_import',
          confidence: 1,
          manualCorrections: [],
          isDemo: false,
          updatedAt: now,
        };
        nextInventory.unshift(newItem);
        nextEvents.unshift(
          makeEvent({
            type: 'restocked_from_shopping',
            itemId: newItem.id,
            itemName: newItem.name,
            delta: newItem.remainingQuantity,
            unit: newItem.unit,
            toZone: targetZone,
            source: 'confirmed_import',
          }),
        );
      }

      return {
        ...state,
        inventory: nextInventory,
        events: nextEvents,
        shoppingList: state.shoppingList.filter((s) => !s.checked),
        toast: {
          id: Date.now(),
          text: `${checkedItems.length} article${checkedItems.length > 1 ? 's' : ''} rangé${checkedItems.length > 1 ? 's' : ''} dans la cuisine`,
          tone: 'success',
        },
      };
    }

    case 'TOGGLE_SAVED_RECIPE': {
      const exists = state.savedRecipeIds.includes(action.recipeId);
      const next = exists
        ? state.savedRecipeIds.filter((id) => id !== action.recipeId)
        : [...state.savedRecipeIds, action.recipeId];
      return {
        ...state,
        savedRecipeIds: next,
        toast: {
          id: Date.now(),
          text: exists ? 'Recette retirée des favoris' : 'Recette enregistrée',
          tone: 'info',
        },
      };
    }

    case 'UPDATE_PREFERENCES':
      return {
        ...state,
        preferences: { ...state.preferences, ...action.patch },
      };

    case 'CLEAR_DEMO_DATA':
      return {
        ...state,
        inventory: state.inventory.filter((it) => !it.isDemo),
        hasDemoData: false,
        toast: {
          id: Date.now(),
          text: 'Données d’exemple effacées',
          tone: 'info',
        },
      };

    case 'RESET_DEMO_DATA':
      return {
        ...state,
        inventory: createDemoInventory(),
        shoppingList: createDemoShoppingList(),
        preferences: { ...DEFAULT_PREFERENCES },
        hasDemoData: true,
        toast: {
          id: Date.now(),
          text: 'Inventaire d’exemple restauré',
          tone: 'success',
        },
      };

    case 'ADD_GENERATED_RECIPE':
      return {
        ...state,
        generatedRecipes: [action.recipe, ...state.generatedRecipes],
        toast: {
          id: Date.now(),
          text: `Recette « ${action.recipe.title} » imaginée avec votre stock`,
          tone: 'success',
        },
      };

    case 'HYDRATE_REMOTE':
      return {
        ...state,
        ...action.remote,
      };

    case 'SHOW_TOAST':
      return {
        ...state,
        toast: { id: Date.now(), text: action.text, tone: action.tone ?? 'info' },
      };

    case 'DISMISS_TOAST':
      return { ...state, toast: null };

    default:
      return state;
  }
}

interface KitchenContextValue {
  state: KitchenState;
  dispatch: React.Dispatch<Action>;
}

const KitchenContext = createContext<KitchenContextValue | null>(null);

export const KitchenProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, dispatch] = useReducer(kitchenReducer, undefined, () => ({
    ...loadKitchenState(),
    generatedRecipes: [],
    toast: null,
  }));

  useEffect(() => {
    let active = true;
    loadRemoteState().then(({ state: remote }) => {
      if (active && remote && Array.isArray(remote.inventory)) {
        dispatch({ type: 'HYDRATE_REMOTE', remote });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const { toast: _ignored, generatedRecipes: _gen, ...persisted } = state;
    saveKitchenState(persisted);
    void saveRemoteState(persisted);
  }, [state]);

  useEffect(() => {
    if (!state.toast) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'DISMISS_TOAST' });
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [state.toast]);

  return (
    <KitchenContext.Provider value={{ state, dispatch }}>
      {children}
    </KitchenContext.Provider>
  );
};

export function useKitchen(): KitchenContextValue {
  const ctx = useContext(KitchenContext);
  if (!ctx) {
    throw new Error('useKitchen doit être utilisé dans KitchenProvider');
  }
  return ctx;
}
