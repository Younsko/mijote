import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  ChefHat,
  Flame,
  Info,
  ShoppingCart,
} from 'lucide-react';
import { GENERIC_PRODUCTS, RECIPES } from '../domain/demoData';
import { HOB_LABELS } from '../domain/models';
import { formatQuantityWithUnit } from '../domain/units';
import { aiAssistant } from '../services/aiAssistantService';
import { useKitchen } from '../store/KitchenContext';

interface RecipeDetailViewProps {
  recipeId: string;
  onBack: () => void;
  onGoShopping: () => void;
}

export const RecipeDetailView: React.FC<RecipeDetailViewProps> = ({
  recipeId,
  onBack,
  onGoShopping,
}) => {
  const { state, dispatch } = useKitchen();
  const recipe =
    state.generatedRecipes.find((r) => r.id === recipeId) ??
    RECIPES.find((r) => r.id === recipeId) ??
    RECIPES[0];

  const [servings, setServings] = useState<number>(
    state.preferences.defaultServings || recipe.defaultServings,
  );
  const [cookingMode, setCookingMode] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [confirmDeductDone, setConfirmDeductDone] = useState(false);

  const evaluation = useMemo(
    () =>
      aiAssistant.evaluateSingleRecipe(
        recipe,
        state.inventory,
        state.preferences,
        servings,
      ),
    [recipe, state.inventory, state.preferences, servings],
  );

  const isSaved = state.savedRecipeIds.includes(recipe.id);
  const totalTime = recipe.prepMinutes + recipe.cookMinutes;

  const availableList = evaluation.ingredients.filter((i) => i.status === 'available');
  const missingList = evaluation.ingredients.filter(
    (i) => i.status === 'missing' || i.status === 'partial',
  );
  const optionalList = evaluation.ingredients.filter((i) => i.status === 'optional');

  const handleAddMissingToShopping = () => {
    const items = missingList.map((m) => {
      const gp = GENERIC_PRODUCTS.find((p) => p.id === m.ingredient.genericProductId);
      const needed =
        m.status === 'partial' && m.availableQuantity !== undefined
          ? Math.max(1, Math.round((m.scaledQuantity - m.availableQuantity) * 10) / 10)
          : m.scaledQuantity;
      return {
        genericProductId: m.ingredient.genericProductId,
        name: m.ingredient.name,
        quantity: needed,
        unit: m.ingredient.unit,
        suggestedZone: gp?.suggestedZone ?? 'cupboard',
        source: 'recipe' as const,
        recipeTitle: recipe.title,
      };
    });
    dispatch({ type: 'ADD_SHOPPING_BATCH', items });
  };

  const handleConfirmDeduct = () => {
    for (const evIng of availableList) {
      if (evIng.matchedItem && evIng.matchedItem.unit === evIng.ingredient.unit) {
        dispatch({
          type: 'ADJUST_QTY',
          id: evIng.matchedItem.id,
          delta: -evIng.scaledQuantity,
        });
      }
    }
    setConfirmDeductDone(true);
    dispatch({
      type: 'SHOW_TOAST',
      text: 'Quantités utilisées déduites de votre cuisine',
      tone: 'success',
    });
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) =>
      prev.includes(idx) ? prev.filter((s) => s !== idx) : [...prev, idx],
    );
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] lg:overflow-hidden bg-white">
      <div className="flex flex-col lg:flex-row h-full">
        {/* Left: Editorial 3D Clay Dish Photo (matching mockup 7) */}
        <div className="w-full lg:w-[58%] relative bg-[#FAF4EC] lg:h-full shrink-0">
          <img
            src={recipe.image}
            alt={recipe.title}
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.fallback) {
                img.dataset.fallback = '1';
                img.src = './assets/zone-pantry.jpg';
              }
            }}
            className="w-full h-72 sm:h-96 lg:h-full object-cover animate-camera-enter"
          />
          <button
            type="button"
            onClick={onBack}
            className="absolute top-5 left-5 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/95 backdrop-blur-sm text-sm font-bold text-[#151515] shadow-md hover:bg-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Recettes
          </button>
        </div>

        {/* Right: Clean White Editorial Column (matching mockup 7) */}
        <div className="w-full lg:w-[42%] px-6 sm:px-10 py-8 sm:py-12 space-y-7 max-w-2xl lg:h-full lg:overflow-y-auto no-scrollbar">
          <div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151515] leading-tight">
                {recipe.title}
              </h1>
              <button
                type="button"
                onClick={() => dispatch({ type: 'TOGGLE_SAVED_RECIPE', recipeId: recipe.id })}
                aria-label={isSaved ? 'Retirer des favoris' : 'Sauvegarder la recette'}
                className={`p-2.5 rounded-full shrink-0 cursor-pointer ${
                  isSaved ? 'bg-[#938EC8]/15 text-[#938EC8]' : 'bg-[#FAF4EC] text-[#66615B]'
                }`}
              >
                <Bookmark className="h-5 w-5" fill={isSaved ? 'currentColor' : 'none'} />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm font-semibold text-[#151515]">
              <span>{totalTime} min</span>
              <span aria-hidden="true">•</span>
              <div className="inline-flex items-center gap-2 bg-[#FAF4EC] rounded-full px-3 py-1">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  aria-label="Diminuer le nombre de personnes"
                  className="h-6 w-6 rounded-full bg-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  −
                </button>
                <span className="text-sm font-bold">
                  {servings} {servings > 1 ? 'personnes' : 'personne'}
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.min(12, s + 1))}
                  aria-label="Augmenter le nombre de personnes"
                  className="h-6 w-6 rounded-full bg-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <p className="mt-3 text-sm text-[#66615B] leading-relaxed">{recipe.description}</p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setCookingMode((v) => !v)}
                className="mijote-btn-primary px-8 py-3 text-[15px] inline-flex items-center gap-2 cursor-pointer"
              >
                <ChefHat className="h-4 w-4" />
                {cookingMode ? 'Vue complète' : 'Cuisiner'}
              </button>

              {missingList.length > 0 && (
                <button
                  type="button"
                  onClick={handleAddMissingToShopping}
                  className="mijote-btn-butter px-5 py-3 text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Ajouter les {missingList.length} manquants
                </button>
              )}
            </div>
          </div>

          {/* Allergy & uncertainty alerts */}
          {(evaluation.conflictingAllergens.length > 0 ||
            evaluation.uncertainAllergenAlerts.length > 0) && (
            <div
              role="alert"
              className="rounded-2xl bg-[#F4A08E]/20 border border-[#F4A08E]/50 p-4 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold text-sm text-[#7A2717]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Vérification allergènes
              </div>
              {evaluation.conflictingAllergens.length > 0 && (
                <p className="text-xs text-[#7A2717]">
                  Attention : cette recette contient des allergènes déclarés dans votre profil (
                  {evaluation.conflictingAllergens.join(', ')}).
                </p>
              )}
              {evaluation.uncertainAllergenAlerts.length > 0 && (
                <p className="text-xs text-[#7A2717]">
                  Certains produits en stock ont des allergènes incertains — vérifiez l’emballage :{' '}
                  {evaluation.uncertainAllergenAlerts.join(', ')}.
                </p>
              )}
            </div>
          )}

          {/* Hob advice */}
          <div className="rounded-2xl bg-[#FAF4EC] p-4 flex items-start gap-3">
            <Flame className="h-4 w-4 text-[#F4A08E] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-[#151515]">
                Conseil pour votre plaque ({HOB_LABELS[state.preferences.hobType]})
              </p>
              <p className="text-xs text-[#66615B] mt-0.5">
                {recipe.hobAdvice[state.preferences.hobType]}
              </p>
            </div>
          </div>

          {/* Ingredients grouped clearly */}
          <section aria-label="Ingrédients">
            <h2 className="text-lg font-extrabold text-[#151515] mb-3">Ingrédients</h2>

            {availableList.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#84A25E] mb-2">
                  Déjà dans votre cuisine
                </p>
                <ul className="space-y-1.5">
                  {availableList.map((ev) => (
                    <li
                      key={ev.ingredient.name}
                      className="flex items-center justify-between text-sm py-1.5 px-3 rounded-xl bg-[#EEF7F2]"
                    >
                      <span className="font-semibold text-[#151515]">
                        {ev.ingredient.name}
                        {ev.ingredient.approximate && (
                          <span className="text-xs font-normal text-[#66615B]"> (env.)</span>
                        )}
                      </span>
                      <span className="font-bold text-[#151515]">
                        {formatQuantityWithUnit(ev.scaledQuantity, ev.ingredient.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {missingList.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#C4553D] mb-2">
                  À acheter ou compléter
                </p>
                <ul className="space-y-1.5">
                  {missingList.map((ev) => (
                    <li
                      key={ev.ingredient.name}
                      className="flex items-center justify-between text-sm py-1.5 px-3 rounded-xl bg-[#FAF4EC]"
                    >
                      <span className="font-semibold text-[#151515]">
                        {ev.ingredient.name}
                        {ev.status === 'partial' && ev.availableQuantity !== undefined && (
                          <span className="block text-[11px] font-normal text-[#66615B]">
                            Vous avez {formatQuantityWithUnit(ev.availableQuantity, ev.ingredient.unit)}
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-[#151515]">
                        {formatQuantityWithUnit(ev.scaledQuantity, ev.ingredient.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {optionalList.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#66615B] mb-2">
                  Facultatifs
                </p>
                <ul className="space-y-1.5">
                  {optionalList.map((ev) => (
                    <li
                      key={ev.ingredient.name}
                      className="flex items-center justify-between text-sm py-1.5 px-3 rounded-xl bg-black/[0.03]"
                    >
                      <span className="text-[#66615B]">{ev.ingredient.name}</span>
                      <span className="font-semibold text-[#66615B]">
                        {formatQuantityWithUnit(ev.scaledQuantity, ev.ingredient.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Substitutions with honest effect explanation */}
          {recipe.substitutions.length > 0 && (
            <section className="rounded-2xl bg-[#FAF4EC]/70 p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#151515]">Substitutions possibles</h3>
              {recipe.substitutions.map((sub) => (
                <div key={sub.forIngredient} className="text-xs text-[#66615B]">
                  <span className="font-bold text-[#151515]">
                    {sub.forIngredient} → {sub.substitute} :
                  </span>{' '}
                  {sub.effectExplanation}
                </div>
              ))}
            </section>
          )}

          {/* Numbered Steps */}
          <section aria-label="Préparation">
            <h2 className="text-lg font-extrabold text-[#151515] mb-3">Étapes</h2>
            <ol className="space-y-3">
              {recipe.steps.map((step, idx) => {
                const done = checkedSteps.includes(idx);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => toggleStep(idx)}
                      className={`w-full text-left flex items-start gap-3 p-3.5 rounded-2xl transition-colors cursor-pointer ${
                        done ? 'bg-[#EEF7F2] text-[#66615B]' : 'bg-[#FAF4EC]/60 hover:bg-[#FAF4EC]'
                      }`}
                    >
                      <span
                        className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                          done ? 'bg-[#84A25E] text-white' : 'bg-[#151515] text-white'
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <span className={`text-sm leading-relaxed ${done ? 'line-through' : ''}`}>
                        {step}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Confirm deduction after cooking (never invents remaining qty silently) */}
          {cookingMode && (
            <section className="rounded-2xl bg-[#EEF7F2] p-5 space-y-3 animate-fade-up">
              <h3 className="font-extrabold text-sm text-[#151515]">
                Recette terminée ?
              </h3>
              <p className="text-xs text-[#66615B]">
                Confirmez si vous souhaitez déduire automatiquement les quantités compatibles de votre stock. Vous pourrez toujours ajuster le reste réel ensuite.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={confirmDeductDone}
                  onClick={handleConfirmDeduct}
                  className="mijote-btn-primary px-5 py-2.5 text-xs disabled:opacity-50 cursor-pointer"
                >
                  {confirmDeductDone ? 'Quantités déduites' : 'Déduire les ingrédients utilisés'}
                </button>
                <button
                  type="button"
                  onClick={onGoShopping}
                  className="px-4 py-2.5 rounded-full bg-white text-xs font-bold text-[#151515] cursor-pointer"
                >
                  Voir les courses
                </button>
              </div>
            </section>
          )}

          {/* Meta footer: utensils, allergens, sourced storage */}
          <footer className="border-t border-black/5 pt-4 text-xs text-[#66615B] space-y-1.5">
            <p>
              <strong className="text-[#151515]">Ustensiles :</strong> {recipe.utensils.join(', ')}
            </p>
            {recipe.knownAllergens.length > 0 && (
              <p>
                <strong className="text-[#151515]">Allergènes connus :</strong>{' '}
                {recipe.knownAllergens.join(', ')}
              </p>
            )}
            {recipe.storageNote && (
              <p className="inline-flex items-start gap-1.5">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  {recipe.storageNote.text} ({recipe.storageNote.source})
                </span>
              </p>
            )}
          </footer>
        </div>
      </div>
    </main>
  );
};
