import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  List,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  STATUS_LABELS,
  ZONE_META,
  type InventoryItem,
  type KitchenZoneId,
} from '../domain/models';
import {
  daysUntil,
  formatQuantity,
  formatQuantityWithUnit,
  getStepForUnit,
} from '../domain/units';
import { useKitchen } from '../store/KitchenContext';

interface ZoneDetailViewProps {
  zoneId: KitchenZoneId;
  onBack: () => void;
  onSelectZone: (zone: KitchenZoneId) => void;
  onAdd: (zone: KitchenZoneId) => void;
  onEdit: (item: InventoryItem) => void;
}

const ALL_ZONES: KitchenZoneId[] = [
  'fridge',
  'freezer',
  'cupboard',
  'pantry',
  'drawers',
  'countertop',
];

export const ZoneDetailView: React.FC<ZoneDetailViewProps> = ({
  zoneId,
  onBack,
  onSelectZone,
  onAdd,
  onEdit,
}) => {
  const { state, dispatch } = useKitchen();
  const [selectedCupboardItemId, setSelectedCupboardItemId] = useState<string | null>(
    null,
  );
  const [cupboardListOpen, setCupboardListOpen] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [movingItemId, setMovingItemId] = useState<string | null>(null);

  useEffect(() => {
    setExpandedItemId(null);
    setMovingItemId(null);
    setCupboardListOpen(false);
  }, [zoneId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const meta = ZONE_META[zoneId];
  const items = state.inventory.filter(
    (item) =>
      item.location === zoneId && item.status !== 'empty' && item.remainingQuantity > 0,
  );

  const cupboardSpotlight =
    zoneId === 'cupboard'
      ? items.find((i) => i.id === selectedCupboardItemId) ??
        items.find((i) => i.name.toLowerCase().includes('penne')) ??
        items[0] ??
        null
      : null;

  const adjust = (item: InventoryItem, sign: 1 | -1) => {
    const step = getStepForUnit(item.unit);
    dispatch({ type: 'ADJUST_QTY', id: item.id, delta: sign * step });
  };

  return (
    <main className="relative h-[calc(100vh-4rem)] overflow-hidden bg-[#FAF4EC]">
      {/* Full-bleed spatial camera angle */}
      <img
        key={zoneId}
        src={meta.sceneImage}
        alt={meta.label}
        className="absolute inset-0 w-full h-full object-cover animate-camera-enter select-none"
      />

      {/* Subtle top-left back button ("Reculer" in the room) */}
      <div className="relative z-20 flex items-center justify-between px-4 sm:px-8 pt-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/92 backdrop-blur-md text-sm font-bold text-[#151515] shadow-md hover:bg-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Reculer
        </button>

        {zoneId === 'cupboard' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCupboardListOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/92 backdrop-blur-md text-xs sm:text-sm font-bold text-[#151515] shadow-md hover:bg-white cursor-pointer"
            >
              <List className="h-4 w-4" />
              {cupboardListOpen ? 'Voir le placard' : `Tout voir (${items.length})`}
            </button>
            <button
              type="button"
              onClick={() => onAdd('cupboard')}
              className="mijote-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm shadow-md cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </div>
        )}
      </div>

      {/* Cupboard mode: floating -/+ bubble right over the open cupboard (matching mockup 6) */}
      {zoneId === 'cupboard' && !cupboardListOpen && (
        <>
          {cupboardSpotlight && (
            <div
              className="relative z-20 md:absolute md:left-[54%] md:top-[46%] md:-translate-y-1/2 mx-auto mt-10 md:mt-0 w-fit animate-fade-up"
              role="region"
              aria-label={`Ajustement rapide pour ${cupboardSpotlight.name}`}
            >
              <div className="bg-white rounded-[24px] p-4 sm:p-5 shadow-[0_18px_42px_rgba(0,0,0,0.18)] min-w-[190px]">
                <p className="font-extrabold text-lg text-[#151515]">
                  {cupboardSpotlight.name}
                </p>
                <p className="text-xs font-medium text-[#66615B] mt-0.5">
                  {formatQuantityWithUnit(
                    cupboardSpotlight.remainingQuantity,
                    cupboardSpotlight.unit,
                  )}
                  {cupboardSpotlight.initialPackageSize
                    ? ` / ${formatQuantityWithUnit(
                        cupboardSpotlight.initialPackageSize,
                        cupboardSpotlight.unit,
                      )}`
                    : ''}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjust(cupboardSpotlight, -1)}
                    aria-label={`Diminuer ${cupboardSpotlight.name}`}
                    className="h-9 w-12 rounded-full bg-[#FAF4EC] hover:bg-[#EFE7DC] font-extrabold text-base text-[#151515] cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => adjust(cupboardSpotlight, 1)}
                    aria-label={`Augmenter ${cupboardSpotlight.name}`}
                    className="h-9 w-12 rounded-full bg-[#FAF4EC] hover:bg-[#EFE7DC] font-extrabold text-base text-[#151515] cursor-pointer"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(cupboardSpotlight)}
                    aria-label={`Modifier ${cupboardSpotlight.name}`}
                    className="h-9 w-9 rounded-full bg-[#FAF4EC] hover:bg-[#EFE7DC] flex items-center justify-center text-[#66615B] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Quick pills to inspect other items in the cupboard without opening a window */}
          {items.length > 1 && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 max-w-[92vw] overflow-x-auto no-scrollbar bg-white/88 backdrop-blur-md px-3 py-1.5 rounded-full shadow-md">
              {items.map((it) => {
                const active = cupboardSpotlight?.id === it.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setSelectedCupboardItemId(it.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#151515] text-white'
                        : 'text-[#151515] hover:bg-[#FAF4EC]'
                    }`}
                  >
                    {it.name}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Floating right card (mockup 5) for Fridge, Freezer, Pantry, Drawers, Countertop, or Cupboard "Tout voir" */}
      {(zoneId !== 'cupboard' || cupboardListOpen) && (
        <section
          aria-label={meta.label}
          className="relative z-20 md:absolute md:right-8 lg:right-14 md:top-1/2 md:-translate-y-1/2 mx-4 mt-4 md:m-0 md:w-[370px] max-h-[68vh] md:max-h-[72vh] overflow-y-auto no-scrollbar mijote-card p-6 animate-fade-up"
        >
          <div className="mb-3">
            <h1 className="text-2xl font-extrabold text-[#151515] tracking-tight">
              {meta.label}
            </h1>
            <p className="text-xs text-[#66615B] mt-0.5">
              {zoneId === 'drawers'
                ? `${state.preferences.drawerCategoryLabel} · ${items.length} articles`
                : `${items.length} ${items.length > 1 ? 'produits' : 'produit'}`}
            </p>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF4EC]/80 p-5 text-center my-4">
              <p className="font-bold text-[#151515] text-sm">
                Rien ici pour l’instant
              </p>
              <p className="text-xs text-[#66615B] mt-1">
                Ajoutez un article manuellement ou scannez un ticket.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-black/5">
              {items.map((item) => {
                const dLeft = daysUntil(item.expiryDate);
                const isExpiringSoon = dLeft !== null && dLeft <= 3;
                const isExpanded = expandedItemId === item.id;
                const isMoving = movingItemId === item.id;

                return (
                  <li key={item.id} className="py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedItemId(isExpanded ? null : item.id)
                      }
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[16px] text-[#151515]">
                            {item.name}
                          </span>
                          {isExpiringSoon && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F4A08E]/25 text-[#9C3723]">
                              {dLeft <= 0 ? 'Aujourd’hui' : `J-${dLeft}`}
                            </span>
                          )}
                          {item.status === 'low' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FBD160]/50 text-[#151515]">
                              Bas
                            </span>
                          )}
                        </div>
                        {isExpanded && (
                          <p className="text-[11px] text-[#66615B] mt-0.5">
                            {STATUS_LABELS[item.status]}
                            {item.initialPackageSize
                              ? ` · paquet ${formatQuantityWithUnit(item.initialPackageSize, item.unit)}`
                              : ''}
                          </p>
                        )}
                      </div>

                      <span className="font-semibold text-[15px] text-[#151515] shrink-0">
                        {formatQuantity(item.remainingQuantity, item.unit)}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-black/5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjust(item, -1)}
                            aria-label={`Retirer une portion de ${item.name}`}
                            className="h-7 w-8 rounded-full bg-[#FAF4EC] hover:bg-[#EFE7DC] font-bold text-sm cursor-pointer"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            onClick={() => adjust(item, 1)}
                            aria-label={`Ajouter une portion de ${item.name}`}
                            className="h-7 w-8 rounded-full bg-[#FAF4EC] hover:bg-[#EFE7DC] font-bold text-sm cursor-pointer"
                          >
                            +
                          </button>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-[#66615B]">
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            aria-label={`Modifier ${item.name}`}
                            className="p-1.5 rounded-full hover:bg-[#FAF4EC] text-[#151515] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setMovingItemId(isMoving ? null : item.id)}
                            aria-label={`Déplacer ${item.name}`}
                            className="p-1.5 rounded-full hover:bg-[#FAF4EC] text-[#151515] cursor-pointer"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => dispatch({ type: 'MARK_EMPTY', id: item.id })}
                            aria-label={`Marquer ${item.name} épuisé`}
                            className="p-1.5 rounded-full hover:bg-[#FAF4EC] text-[#151515] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => dispatch({ type: 'DELETE_ITEM', id: item.id })}
                            aria-label={`Supprimer ${item.name}`}
                            className="p-1.5 rounded-full hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {isExpanded && isMoving && (
                      <div className="mt-2 flex flex-wrap gap-1.5 bg-[#FAF4EC] p-2 rounded-xl">
                        {ALL_ZONES.filter((z) => z !== zoneId).map((target) => (
                          <button
                            key={target}
                            type="button"
                            onClick={() => {
                              dispatch({ type: 'MOVE_ITEM', id: item.id, toZone: target });
                              setMovingItemId(null);
                            }}
                            className="px-2.5 py-1 rounded-full bg-white text-[11px] font-bold text-[#151515] hover:bg-[#FBD160] cursor-pointer"
                          >
                            {ZONE_META[target].shortLabel}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => onAdd(zoneId)}
              className="mijote-btn-primary inline-flex items-center gap-2 px-7 py-3 text-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </div>
        </section>
      )}

      {/* Bottom spatial room-angle switcher (pivot directly between zones) */}
      <nav
        aria-label="Changer d'angle dans la cuisine"
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 max-w-[94vw] overflow-x-auto no-scrollbar bg-white/88 backdrop-blur-md px-2 py-1.5 rounded-full shadow-lg"
      >
        {ALL_ZONES.map((z) => {
          const active = z === zoneId;
          return (
            <button
              key={z}
              type="button"
              onClick={() => onSelectZone(z)}
              aria-current={active ? 'page' : undefined}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#151515] text-white'
                  : 'text-[#66615B] hover:text-[#151515] hover:bg-[#FAF4EC]'
              }`}
            >
              {ZONE_META[z].shortLabel}
            </button>
          );
        })}
      </nav>
    </main>
  );
};
