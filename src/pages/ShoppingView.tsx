import React, { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { GENERIC_PRODUCTS } from '../domain/demoData';
import { ZONE_META, type KitchenZoneId, type Unit } from '../domain/models';
import { formatQuantityWithUnit } from '../domain/units';
import { useKitchen } from '../store/KitchenContext';

export const ShoppingView: React.FC = () => {
  const { state, dispatch } = useKitchen();
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newUnit, setNewUnit] = useState<Unit>('pièces');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [placements, setPlacements] = useState<Record<string, KitchenZoneId>>({});

  const checkedItems = state.shoppingList.filter((s) => s.checked);

  // Suggest items below their lowStockThreshold that aren't already on the list
  const lowStockSuggestions = state.inventory.filter(
    (item) =>
      item.status !== 'empty' &&
      item.lowStockThreshold !== undefined &&
      item.remainingQuantity <= item.lowStockThreshold &&
      !state.shoppingList.some(
        (s) => s.name.toLowerCase() === item.name.toLowerCase(),
      ),
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const matched = GENERIC_PRODUCTS.find(
      (gp) => gp.name.toLowerCase() === trimmed.toLowerCase(),
    );
    dispatch({
      type: 'ADD_SHOPPING_ITEM',
      item: {
        genericProductId: matched?.id,
        name: trimmed,
        quantity: Math.max(0.5, Number(newQty.replace(',', '.')) || 1),
        unit: newUnit,
        suggestedZone: matched?.suggestedZone ?? 'cupboard',
        source: 'manual',
      },
    });
    setNewName('');
    setNewQty('1');
  };

  const openStoreConfirm = () => {
    const initial: Record<string, KitchenZoneId> = {};
    for (const s of checkedItems) {
      initial[s.id] = s.suggestedZone;
    }
    setPlacements(initial);
    setConfirmOpen(true);
  };

  const confirmStore = () => {
    dispatch({ type: 'STORE_CHECKED_SHOPPING', placements });
    setConfirmOpen(false);
  };

  return (
    <main className="relative min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] lg:overflow-hidden bg-[#EDEAF5]">
      {/* Full-bleed right-aligned 3D clay cart scene (matching mockup 4) */}
      <img
        src="./assets/scene-shopping.jpg"
        alt="Chariot de courses 3D"
        className="hidden lg:block absolute inset-0 w-full h-full object-cover object-right animate-camera-enter select-none"
      />
      <div className="hidden lg:block absolute inset-y-0 left-0 w-[52%] bg-gradient-to-r from-[#EDEAF5] via-[#EDEAF5]/92 to-transparent pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl h-full px-4 sm:px-8 py-6 lg:py-10 flex flex-col justify-start lg:justify-center">
        <div className="w-full max-w-md lg:max-h-[80vh] lg:overflow-y-auto no-scrollbar px-2 py-1 -mx-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151515] mb-6">
            Mes courses
          </h1>

          {/* Quick inline add */}
          <form onSubmit={handleAdd} className="flex items-center gap-2 mb-5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ajouter un article…"
              aria-label="Ajouter un article à la liste de courses"
              className="flex-1 rounded-full bg-white px-4 py-2.5 text-sm shadow-sm border border-black/5"
            />
            <input
              type="number"
              min="0.5"
              step="any"
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              aria-label="Quantité"
              className="w-16 rounded-full bg-white px-3 py-2.5 text-sm text-center shadow-sm border border-black/5"
            />
            <select
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value as Unit)}
              aria-label="Unité"
              className="rounded-full bg-white px-2.5 py-2.5 text-xs font-semibold shadow-sm border border-black/5"
            >
              <option value="pièces">pcs</option>
              <option value="g">g</option>
              <option value="kg">kg</option>
              <option value="ml">ml</option>
              <option value="L">L</option>
            </select>
            <button
              type="submit"
              aria-label="Ajouter à la liste"
              className="h-10 w-10 rounded-full bg-[#151515] text-white flex items-center justify-center shrink-0 hover:bg-[#2c2c2c] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {/* Shopping list matching mockup 4 rounded cream checkboxes */}
          {state.shoppingList.length === 0 ? (
            <div className="rounded-[24px] bg-white/85 backdrop-blur-sm p-6 text-center shadow-sm">
              <p className="font-bold text-sm text-[#151515]">Votre liste est vide</p>
              <p className="text-xs text-[#66615B] mt-1">
                Ajoutez un article ci-dessus ou depuis les ingrédients manquants d’une recette.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {state.shoppingList.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white/80 backdrop-blur-sm px-4 py-3 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_SHOPPING', id: item.id })}
                    className="flex items-center gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                    aria-pressed={item.checked}
                  >
                    <span
                      className={`h-7 w-7 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                        item.checked
                          ? 'bg-[#151515] border-[#151515] text-white'
                          : 'bg-[#FAF4EC] border-black/10'
                      }`}
                    >
                      {item.checked && <Check className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`font-bold text-[17px] leading-snug ${
                          item.checked ? 'line-through text-[#66615B]' : 'text-[#151515]'
                        }`}
                      >
                        {item.name}
                      </p>
                      <p className="text-xs text-[#66615B]">
                        {formatQuantityWithUnit(item.quantity, item.unit)}
                        {item.brand ? ` · ${item.brand}` : ''}
                        {item.recipeTitle ? ` · pour ${item.recipeTitle}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'UPDATE_SHOPPING_QTY', id: item.id, delta: -1 })
                      }
                      aria-label={`Diminuer ${item.name}`}
                      className="h-7 w-7 rounded-full bg-[#FAF4EC] text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'UPDATE_SHOPPING_QTY', id: item.id, delta: 1 })
                      }
                      aria-label={`Augmenter ${item.name}`}
                      className="h-7 w-7 rounded-full bg-[#FAF4EC] text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_SHOPPING', id: item.id })}
                      aria-label={`Supprimer ${item.name}`}
                      className="h-7 w-7 rounded-full text-[#66615B] hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Primary yellow CTA matching mockup 4 */}
          <div className="mt-6">
            <button
              type="button"
              disabled={checkedItems.length === 0}
              onClick={openStoreConfirm}
              className="mijote-btn-butter px-7 py-3.5 text-[15px] disabled:opacity-45 cursor-pointer"
            >
              Ranger mes courses {checkedItems.length > 0 ? `(${checkedItems.length})` : ''}
            </button>
            {checkedItems.length === 0 && state.shoppingList.length > 0 && (
              <p className="text-xs text-[#66615B] mt-2">
                Cochez les articles achetés pour les ranger dans votre cuisine.
              </p>
            )}
          </div>

          {/* Low stock gentle suggestions */}
          {lowStockSuggestions.length > 0 && (
            <section className="mt-8 rounded-[22px] bg-white/75 backdrop-blur-sm p-4">
              <p className="text-xs font-bold text-[#66615B] uppercase tracking-wider mb-2.5">
                Bientôt épuisés dans votre cuisine
              </p>
              <div className="flex flex-wrap gap-2">
                {lowStockSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'ADD_SHOPPING_ITEM',
                        item: {
                          genericProductId: item.genericProductId,
                          name: item.name,
                          quantity: item.initialPackageSize ?? Math.max(1, item.remainingQuantity * 2),
                          unit: item.unit,
                          suggestedZone: item.location,
                          source: 'low_stock',
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF4EC] hover:bg-[#FBD160]/40 text-xs font-bold text-[#151515] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    {item.name}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Mobile-only cart preview */}
        <div className="lg:hidden mt-6 rounded-[26px] overflow-hidden shadow-md bg-white">
          <img
            src="./assets/scene-shopping.jpg"
            alt="Chariot de courses 3D"
            className="w-full h-52 object-cover object-center"
          />
        </div>
      </div>

      {/* Confirmation modal before transferring to inventory */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="store-confirm-title"
            className="mijote-card max-w-md w-full p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="store-confirm-title" className="text-lg font-extrabold text-[#151515]">
                Ranger dans ma cuisine
              </h2>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Fermer"
                className="h-8 w-8 rounded-full bg-[#FAF4EC] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#66615B] mb-4">
              Choisissez où ranger chaque article acheté avant de l’ajouter à votre inventaire.
            </p>
            <ul className="space-y-2.5 max-h-64 overflow-y-auto mb-5">
              {checkedItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 bg-[#FAF4EC] rounded-2xl px-3.5 py-2.5"
                >
                  <div>
                    <p className="font-bold text-sm text-[#151515]">{item.name}</p>
                    <p className="text-xs text-[#66615B]">
                      {formatQuantityWithUnit(item.quantity, item.unit)}
                    </p>
                  </div>
                  <select
                    value={placements[item.id] ?? item.suggestedZone}
                    onChange={(e) =>
                      setPlacements((p) => ({
                        ...p,
                        [item.id]: e.target.value as KitchenZoneId,
                      }))
                    }
                    aria-label={`Emplacement pour ${item.name}`}
                    className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold border border-black/10"
                  >
                    {(Object.keys(ZONE_META) as KitchenZoneId[]).map((z) => (
                      <option key={z} value={z}>
                        {ZONE_META[z].shortLabel}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-full text-xs font-bold text-[#66615B] hover:bg-[#FAF4EC] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmStore}
                className="mijote-btn-butter px-6 py-2.5 text-xs cursor-pointer"
              >
                Confirmer le rangement
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
