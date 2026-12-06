import React, { useEffect, useRef, useState } from 'react';
import { Download, Flame, RotateCcw, Trash2, X } from 'lucide-react';
import { AVATAR_PROFILES, getAvatarSrc } from '../domain/avatars';
import {
  HOB_LABELS,
  type HobType,
} from '../domain/models';
import { fetchBackendHealth, type BackendHealth } from '../services/backendClient';
import { exportKitchenStateJson } from '../services/storageRepository';
import { useKitchen } from '../store/KitchenContext';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

const ALLERGY_OPTIONS = [
  'Gluten',
  'Lait / lactose',
  'Œufs',
  'Fruits à coque',
  'Arachides',
  'Soja',
];

const DIET_OPTIONS: { id: string; label: string }[] = [
  { id: 'vegetarien', label: 'Végétarien' },
  { id: 'vegan', label: 'Végétalien' },
  { id: 'sans_gluten', label: 'Sans gluten' },
];

const UTENSIL_OPTIONS = ['Poêle', 'Casserole', 'Cocotte', 'Four', 'Saladier', 'Mixeur'];

const HOB_OPTIONS: HobType[] = ['induction', 'vitroceramique', 'electrique', 'gaz'];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({ open, onClose }) => {
  const { state, dispatch } = useKitchen();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      void fetchBackendHealth().then(setHealth);
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const toggleAllergy = (alg: string) => {
    const exists = state.preferences.allergies.includes(alg);
    const next = exists
      ? state.preferences.allergies.filter((a) => a !== alg)
      : [...state.preferences.allergies, alg];
    dispatch({ type: 'UPDATE_PREFERENCES', patch: { allergies: next } });
  };

  const toggleDiet = (dietId: string) => {
    const exists = state.preferences.dietaryExclusions.includes(dietId);
    const next = exists
      ? state.preferences.dietaryExclusions.filter((d) => d !== dietId)
      : [...state.preferences.dietaryExclusions, dietId];
    dispatch({ type: 'UPDATE_PREFERENCES', patch: { dietaryExclusions: next } });
  };

  const toggleUtensil = (ut: string) => {
    const exists = state.preferences.availableUtensils.includes(ut);
    const next = exists
      ? state.preferences.availableUtensils.filter((u) => u !== ut)
      : [...state.preferences.availableUtensils, ut];
    dispatch({ type: 'UPDATE_PREFERENCES', patch: { availableUtensils: next } });
  };

  const handleExport = () => {
    const { toast: _t, generatedRecipes: _g, ...persisted } = state;
    const json = exportKitchenStateJson(persisted);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mijote-cuisine-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    dispatch({ type: 'SHOW_TOAST', text: 'Export JSON téléchargé', tone: 'success' });
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="settings-title"
      className="mijote-dialog"
    >
      <div className="mijote-card p-6 sm:p-7 max-h-[88vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <img
              src={getAvatarSrc(state.preferences.avatarId)}
              alt=""
              className="h-11 w-11 rounded-full object-cover ring-2 ring-[#FAF4EC]"
            />
            <div>
              <h2 id="settings-title" className="text-xl font-extrabold text-[#151515]">
                Ma cuisine &amp; préférences
              </h2>
              <p className="text-xs text-[#66615B]">
                Profil, plaque de cuisson, allergies et données
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="h-9 w-9 rounded-full flex items-center justify-center bg-[#FAF4EC] hover:bg-[#EFE7DC] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Avatar inclusif */}
          <section>
            <h3 className="text-sm font-bold text-[#151515] mb-2">Avatar de profil</h3>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {AVATAR_PROFILES.map((av) => {
                const selected = (state.preferences.avatarId ?? 'clara') === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'UPDATE_PREFERENCES', patch: { avatarId: av.id } })
                    }
                    aria-label={`Choisir l'avatar ${av.label}`}
                    aria-pressed={selected}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#FAF4EC] ring-2 ring-[#151515]'
                        : 'hover:bg-[#FAF4EC]/60'
                    }`}
                  >
                    {!failedAvatars[av.id] ? (
                      <img
                        src={av.src}
                        alt={av.label}
                        onError={() =>
                          setFailedAvatars((prev) => ({ ...prev, [av.id]: true }))
                        }
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        style={{ backgroundColor: av.accentBg }}
                        className="h-10 w-10 rounded-full flex items-center justify-center font-extrabold text-sm text-white"
                      >
                        {av.label[0]}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-[#151515]">{av.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Plaque de cuisson */}
          <section>
            <div className="flex items-center gap-2 mb-2">
              <Flame className="h-4 w-4 text-[#F4A08E]" />
              <h3 className="text-sm font-bold text-[#151515]">Plaque de cuisson</h3>
            </div>
            <p className="text-xs text-[#66615B] mb-2.5">
              Réglage déclaratif utilisé pour adapter les conseils de cuisson dans les recettes.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {HOB_OPTIONS.map((hob) => {
                const active = state.preferences.hobType === hob;
                return (
                  <button
                    key={hob}
                    type="button"
                    onClick={() => dispatch({ type: 'UPDATE_PREFERENCES', patch: { hobType: hob } })}
                    className={`px-3 py-2 rounded-2xl text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#151515] text-white'
                        : 'bg-[#FAF4EC] text-[#151515] hover:bg-[#EFE7DC]'
                    }`}
                  >
                    {HOB_LABELS[hob]}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Nombre de personnes par défaut */}
          <section className="flex items-center justify-between rounded-2xl bg-[#FAF4EC]/70 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#151515]">Personnes par défaut</h3>
              <p className="text-xs text-[#66615B]">Pour calculer les quantités des recettes</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Réduire le nombre de personnes"
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_PREFERENCES',
                    patch: { defaultServings: Math.max(1, state.preferences.defaultServings - 1) },
                  })
                }
                className="h-8 w-8 rounded-full bg-white font-bold shadow-sm cursor-pointer"
              >
                −
              </button>
              <span className="w-6 text-center font-bold text-sm">
                {state.preferences.defaultServings}
              </span>
              <button
                type="button"
                aria-label="Augmenter le nombre de personnes"
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_PREFERENCES',
                    patch: { defaultServings: Math.min(12, state.preferences.defaultServings + 1) },
                  })
                }
                className="h-8 w-8 rounded-full bg-white font-bold shadow-sm cursor-pointer"
              >
                +
              </button>
            </div>
          </section>

          {/* Allergies */}
          <section>
            <h3 className="text-sm font-bold text-[#151515] mb-2">
              Allergies &amp; évictions strictes
            </h3>
            <div className="flex flex-wrap gap-2">
              {ALLERGY_OPTIONS.map((alg) => {
                const active = state.preferences.allergies.includes(alg);
                return (
                  <button
                    key={alg}
                    type="button"
                    onClick={() => toggleAllergy(alg)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F4A08E] text-[#151515]'
                        : 'bg-[#FAF4EC] text-[#66615B] hover:text-[#151515]'
                    }`}
                  >
                    {alg}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Régimes */}
          <section>
            <h3 className="text-sm font-bold text-[#151515] mb-2">Régimes alimentaires</h3>
            <div className="flex flex-wrap gap-2">
              {DIET_OPTIONS.map((d) => {
                const active = state.preferences.dietaryExclusions.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDiet(d.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#938EC8] text-white'
                        : 'bg-[#FAF4EC] text-[#66615B] hover:text-[#151515]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Ustensiles */}
          <section>
            <h3 className="text-sm font-bold text-[#151515] mb-2">Ustensiles disponibles</h3>
            <div className="flex flex-wrap gap-2">
              {UTENSIL_OPTIONS.map((ut) => {
                const active = state.preferences.availableUtensils.includes(ut);
                return (
                  <button
                    key={ut}
                    type="button"
                    onClick={() => toggleUtensil(ut)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FBD160] text-[#151515]'
                        : 'bg-[#FAF4EC] text-[#66615B]'
                    }`}
                  >
                    {ut}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Transparence & Données */}
          <section className="rounded-2xl bg-[#EEF7F2] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[#151515]">
              Données locales &amp; état des services
            </h3>
            <ul className="text-xs text-[#66615B] space-y-1">
              <li>
                • Persistance :{' '}
                {health?.storageMode === 'sqlite'
                  ? 'SQLite local (server/data/mijote.sqlite) — durable & sans abonnement'
                  : 'Local dans le navigateur (backend hors ligne)'}
              </li>
              <li>
                • Catalogue Open Food Facts :{' '}
                {health?.openFoodFactsReady ? 'Connecté via proxy sécurisé' : 'En attente du serveur'}
              </li>
              <li>
                • Gemini IA &amp; OCR photo :{' '}
                {health?.geminiConfigured
                  ? 'Connecté (gemini-4-hydrogen côté serveur)'
                  : 'Mode local / démo (renseigner GEMINI_API_KEY dans .env)'}
              </li>
              <li>• Import liste texte : parseur réel fonctionnel</li>
            </ul>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-xs font-bold text-[#151515] shadow-sm hover:bg-[#FAF4EC] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Exporter JSON
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'RESET_DEMO_DATA' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-xs font-bold text-[#151515] shadow-sm hover:bg-[#FAF4EC] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {state.hasDemoData ? 'Réinitialiser l’exemple' : 'Charger un exemple'}
              </button>
              {state.hasDemoData && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'CLEAR_DEMO_DATA' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-xs font-bold text-red-600 shadow-sm hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Effacer les exemples
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
};
