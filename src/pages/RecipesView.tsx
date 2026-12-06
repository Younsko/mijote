import React, { useMemo, useState } from 'react';
import { Bookmark, Clock, Loader2, Search, Sparkles, Users } from 'lucide-react';
import { RECIPES } from '../domain/demoData';
import { aiAssistant } from '../services/aiAssistantService';
import { generateRecipeWithBackend } from '../services/backendClient';
import { useKitchen } from '../store/KitchenContext';

interface RecipesViewProps {
  onOpenRecipe: (recipeId: string) => void;
}

export const RecipesView: React.FC<RecipesViewProps> = ({ onOpenRecipe }) => {
  const { state, dispatch } = useKitchen();
  const [query, setQuery] = useState('');
  const [onlyMakeable, setOnlyMakeable] = useState(false);
  const [maxMinutes, setMaxMinutes] = useState<number | null>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const [generating, setGenerating] = useState(false);

  const allRecipes = useMemo(
    () => [...state.generatedRecipes, ...RECIPES],
    [state.generatedRecipes],
  );

  const evaluations = useMemo(
    () =>
      aiAssistant.evaluateRecipes(
        allRecipes,
        state.inventory,
        state.preferences,
        state.preferences.defaultServings,
      ),
    [allRecipes, state.inventory, state.preferences],
  );

  const handleGenerateWithAi = async () => {
    setGenerating(true);
    const res = await generateRecipeWithBackend({
      inventory: state.inventory,
      preferences: state.preferences,
      servings: state.preferences.defaultServings,
    });
    setGenerating(false);
    if (res.ok && res.configured && res.recipe) {
      dispatch({ type: 'ADD_GENERATED_RECIPE', recipe: res.recipe });
      onOpenRecipe(res.recipe.id);
    } else {
      dispatch({
        type: 'SHOW_TOAST',
        text: res.reason || 'Configurez GEMINI_API_KEY dans .env pour générer des recettes à la volée',
        tone: 'info',
      });
    }
  };

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return evaluations.filter((ev) => {
      if (onlyMakeable && ev.missingRequired.length > 0) return false;
      if (onlySaved && !state.savedRecipeIds.includes(ev.recipe.id)) return false;
      if (maxMinutes !== null && ev.recipe.prepMinutes + ev.recipe.cookMinutes > maxMinutes) {
        return false;
      }
      if (!q) return true;
      const inTitle = ev.recipe.title.toLowerCase().includes(q);
      const inIngredients = ev.recipe.ingredients.some((i) =>
        i.name.toLowerCase().includes(q),
      );
      return inTitle || inIngredients;
    });
  }, [evaluations, query, onlyMakeable, maxMinutes, onlySaved, state.savedRecipeIds]);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#FAF4EC] pb-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 pt-8 sm:pt-10">
        {/* Clean header inspired by mockup 3 */}
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151515]">
            On mange quoi ?
          </h1>
          <p className="text-sm sm:text-base text-[#66615B] mt-2">
            Suggestions calculées d’après ce qui se trouve réellement dans votre cuisine.
          </p>

          {/* Search bar */}
          <div className="mt-5 relative">
            <Search className="h-4 w-4 text-[#66615B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Chercher un plat ou un ingrédient (ex. tomates, penne, œufs…)"
              aria-label="Rechercher une recette ou un ingrédient"
              className="w-full rounded-full bg-white pl-11 pr-5 py-3.5 text-sm shadow-sm border border-black/5"
            />
          </div>

          {/* Calm filter pills */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyMakeable((v) => !v)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                onlyMakeable
                  ? 'bg-[#151515] text-white'
                  : 'bg-white text-[#151515] hover:bg-white/80'
              }`}
            >
              Faisable maintenant
            </button>
            <button
              type="button"
              onClick={() => setMaxMinutes((m) => (m === 20 ? null : 20))}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                maxMinutes === 20
                  ? 'bg-[#151515] text-white'
                  : 'bg-white text-[#151515] hover:bg-white/80'
              }`}
            >
              Moins de 20 min
            </button>
            <button
              type="button"
              onClick={() => setOnlySaved((v) => !v)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                onlySaved
                  ? 'bg-[#151515] text-white'
                  : 'bg-white text-[#151515] hover:bg-white/80'
              }`}
            >
              Enregistrées ({state.savedRecipeIds.length})
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateWithAi}
              className="px-4 py-1.5 rounded-full text-xs font-bold bg-[#FBD160] hover:brightness-95 text-[#151515] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Imaginer avec mon stock
            </button>
          </div>
        </div>

        {/* Recipe grid */}
        {filtered.length === 0 ? (
          <div className="mijote-card max-w-lg mx-auto p-8 text-center">
            <p className="font-bold text-[#151515]">Aucune recette ne correspond à ces critères</p>
            <p className="text-xs text-[#66615B] mt-1">
              Essayez d’élargir les filtres ou vérifiez vos évictions alimentaires dans votre profil.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((ev) => {
              const totalTime = ev.recipe.prepMinutes + ev.recipe.cookMinutes;
              const isSaved = state.savedRecipeIds.includes(ev.recipe.id);
              const allReady = ev.missingRequired.length === 0;

              return (
                <article
                  key={ev.recipe.id}
                  className="mijote-card overflow-hidden flex flex-col transition-transform hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenRecipe(ev.recipe.id)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#EEF7F2] cursor-pointer text-left"
                  >
                    <img
                      src={ev.recipe.image}
                      alt={ev.recipe.title}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallback) {
                          img.dataset.fallback = '1';
                          img.src = './assets/zone-pantry.jpg';
                        }
                      }}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-bold shadow-sm ${
                        allReady
                          ? 'bg-[#84A25E] text-white'
                          : 'bg-white/95 text-[#151515]'
                      }`}
                    >
                      {allReady
                        ? 'Tout est en stock'
                        : `${ev.missingRequired.length} manquant${ev.missingRequired.length > 1 ? 's' : ''}`}
                    </span>
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenRecipe(ev.recipe.id)}
                          className="text-left font-extrabold text-lg text-[#151515] hover:underline cursor-pointer"
                        >
                          {ev.recipe.title}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'TOGGLE_SAVED_RECIPE', recipeId: ev.recipe.id })
                          }
                          aria-label={
                            isSaved ? 'Retirer des favoris' : 'Enregistrer la recette'
                          }
                          className={`p-1.5 rounded-full cursor-pointer ${
                            isSaved ? 'text-[#938EC8] bg-[#938EC8]/15' : 'text-[#66615B] hover:bg-[#FAF4EC]'
                          }`}
                        >
                          <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs font-semibold text-[#66615B] mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {totalTime} min
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {ev.servings} pers.
                        </span>
                        <span className="capitalize">{ev.recipe.difficulty}</span>
                      </div>

                      <p className="mt-3 text-xs font-medium text-[#151515] bg-[#EEF7F2] rounded-2xl px-3 py-2 flex items-start gap-2">
                        <Sparkles className="h-3.5 w-3.5 text-[#84A25E] shrink-0 mt-0.5" />
                        <span>{ev.reasonSummary}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenRecipe(ev.recipe.id)}
                      className="mt-4 w-full mijote-btn-primary py-2.5 text-sm cursor-pointer"
                    >
                      Voir la recette
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};
