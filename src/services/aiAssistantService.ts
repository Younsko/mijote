import type {
  InventoryItem,
  Recipe,
  RecipeIngredient,
  UserPreferences,
} from '../domain/models';
import {
  convertToCompatibleUnit,
  daysUntil,
  scaleQuantity,
} from '../domain/units';

export interface EvaluatedIngredient {
  ingredient: RecipeIngredient;
  scaledQuantity: number;
  status: 'available' | 'partial' | 'missing' | 'optional';
  matchedItem?: InventoryItem;
  availableQuantity?: number;
  uncertainAllergens: string[];
}

export interface RecipeEvaluation {
  recipe: Recipe;
  servings: number;
  ingredients: EvaluatedIngredient[];
  availableRequiredCount: number;
  totalRequiredCount: number;
  missingRequired: EvaluatedIngredient[];
  hasAllergyConflict: boolean;
  conflictingAllergens: string[];
  uncertainAllergenAlerts: string[];
  expiringMatches: { name: string; daysLeft: number }[];
  score: number;
  reasonSummary: string;
}

export interface IAiProvider {
  readonly isRemoteConnected: boolean;
  readonly modeLabel: string;
  evaluateRecipes(
    recipes: Recipe[],
    inventory: InventoryItem[],
    preferences: UserPreferences,
    servingsOverride?: number,
    referenceDate?: Date,
  ): RecipeEvaluation[];
  evaluateSingleRecipe(
    recipe: Recipe,
    inventory: InventoryItem[],
    preferences: UserPreferences,
    servings: number,
    referenceDate?: Date,
  ): RecipeEvaluation;
}

function findMatchingInventoryItem(
  ingredient: RecipeIngredient,
  inventory: InventoryItem[],
): InventoryItem | undefined {
  const active = inventory.filter((i) => i.status !== 'empty' && i.remainingQuantity > 0);
  if (ingredient.genericProductId) {
    const byGeneric = active.find(
      (i) => i.genericProductId === ingredient.genericProductId,
    );
    if (byGeneric) return byGeneric;
  }
  const target = ingredient.name.toLowerCase().trim();
  return active.find((i) => {
    const itemName = i.name.toLowerCase().trim();
    return itemName === target || itemName.includes(target) || target.includes(itemName);
  });
}

export class LocalAiAssistant implements IAiProvider {
  readonly isRemoteConnected = false;
  readonly modeLabel = 'Moteur local transparent (sans appel API externe)';

  evaluateSingleRecipe(
    recipe: Recipe,
    inventory: InventoryItem[],
    preferences: UserPreferences,
    servings: number,
    referenceDate = new Date(),
  ): RecipeEvaluation {
    const userAllergies = preferences.allergies.map((a) => a.toLowerCase());
    const conflictingAllergens = recipe.knownAllergens.filter((allergen) =>
      userAllergies.some(
        (ua) =>
          allergen.toLowerCase().includes(ua) || ua.includes(allergen.toLowerCase()),
      ),
    );

    const uncertainAllergenSet = new Set<string>();
    const expiringMatches: { name: string; daysLeft: number }[] = [];

    const evaluatedIngredients: EvaluatedIngredient[] = recipe.ingredients.map(
      (ing) => {
        const scaledQty = scaleQuantity(
          ing.quantity,
          recipe.defaultServings,
          servings,
          ing.unit,
        );
        const match = findMatchingInventoryItem(ing, inventory);
        const uncertainForItem: string[] = [];

        if (match) {
          for (const alg of match.allergens) {
            if (alg.certainty === 'uncertain') {
              uncertainForItem.push(`${match.name} (${alg.name})`);
              uncertainAllergenSet.add(`${match.name} (${alg.name})`);
            }
            if (
              alg.certainty === 'confirmed' &&
              userAllergies.some((ua) => alg.name.toLowerCase().includes(ua)) &&
              !conflictingAllergens.includes(alg.name)
            ) {
              conflictingAllergens.push(alg.name);
            }
          }

          if (match.provenance !== 'manual' && match.provenance !== 'demo' && match.confidence < 0.8) {
            uncertainAllergenSet.add(
              `${match.name} (provenance à vérifier pour les allergènes)`,
            );
          }

          // Only prioritize expiring items when expiryDate is actually known
          const dLeft = daysUntil(match.expiryDate, referenceDate);
          if (dLeft !== null && dLeft <= 3) {
            expiringMatches.push({ name: match.name, daysLeft: dLeft });
          }

          const converted = convertToCompatibleUnit(
            match.remainingQuantity,
            match.unit,
            ing.unit,
          );

          if (converted !== null) {
            if (converted >= scaledQty) {
              return {
                ingredient: ing,
                scaledQuantity: scaledQty,
                status: 'available',
                matchedItem: match,
                availableQuantity: converted,
                uncertainAllergens: uncertainForItem,
              };
            }
            return {
              ingredient: ing,
              scaledQuantity: scaledQty,
              status: 'partial',
              matchedItem: match,
              availableQuantity: converted,
              uncertainAllergens: uncertainForItem,
            };
          }

          // Units differ (e.g. c. à s. vs ml) — mark available conservatively if > 0
          return {
            ingredient: ing,
            scaledQuantity: scaledQty,
            status: 'available',
            matchedItem: match,
            uncertainAllergens: uncertainForItem,
          };
        }

        return {
          ingredient: ing,
          scaledQuantity: scaledQty,
          status: ing.optional ? 'optional' : 'missing',
          uncertainAllergens: [],
        };
      },
    );

    const required = evaluatedIngredients.filter((e) => !e.ingredient.optional);
    const availableRequiredCount = required.filter(
      (e) => e.status === 'available',
    ).length;
    const missingRequired = required.filter(
      (e) => e.status === 'missing' || e.status === 'partial',
    );

    const ratio = required.length > 0 ? availableRequiredCount / required.length : 1;
    const expiryBonus = expiringMatches.length * 18;
    const allergyPenalty = conflictingAllergens.length > 0 ? -1000 : 0;
    const score = Math.round(ratio * 100 + expiryBonus + allergyPenalty);

    const parts: string[] = [
      `${availableRequiredCount}/${required.length} ingrédients en stock`,
    ];
    if (expiringMatches.length > 0) {
      const first = expiringMatches[0];
      if (first.daysLeft <= 0) {
        parts.push(`utilise ${first.name.toLowerCase()} (à consommer aujourd’hui)`);
      } else {
        parts.push(
          `utilise ${first.name.toLowerCase()} (échéance dans ${first.daysLeft} j)`,
        );
      }
    }

    return {
      recipe,
      servings,
      ingredients: evaluatedIngredients,
      availableRequiredCount,
      totalRequiredCount: required.length,
      missingRequired,
      hasAllergyConflict: conflictingAllergens.length > 0,
      conflictingAllergens,
      uncertainAllergenAlerts: Array.from(uncertainAllergenSet),
      expiringMatches,
      score,
      reasonSummary: parts.join(' · '),
    };
  }

  evaluateRecipes(
    recipes: Recipe[],
    inventory: InventoryItem[],
    preferences: UserPreferences,
    servingsOverride?: number,
    referenceDate = new Date(),
  ): RecipeEvaluation[] {
    const servings = servingsOverride ?? preferences.defaultServings;
    const exclusions = preferences.dietaryExclusions.map((d) => d.toLowerCase());

    return recipes
      .filter((recipe) => {
        if (exclusions.includes('vegetarien') && !recipe.diets.includes('vegetarien')) {
          return false;
        }
        if (exclusions.includes('vegan') && !recipe.diets.includes('vegan')) {
          return false;
        }
        if (exclusions.includes('sans_gluten') && !recipe.diets.includes('sans_gluten')) {
          return false;
        }
        return true;
      })
      .map((recipe) =>
        this.evaluateSingleRecipe(recipe, inventory, preferences, servings, referenceDate),
      )
      .filter((evaluation) => !evaluation.hasAllergyConflict)
      .sort((a, b) => b.score - a.score);
  }
}

export const aiAssistant: IAiProvider = new LocalAiAssistant();
