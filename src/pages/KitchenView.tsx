import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  List,
  Pencil,
  Plus,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import type { AppRoute } from '../components/Header';
import { RECIPES } from '../domain/demoData';
import {
  STATUS_LABELS,
  ZONE_META,
  type InteractiveHotspotId,
  type InventoryItem,
  type KitchenZoneId,
} from '../domain/models';
import {
  daysUntil,
  formatQuantity,
  formatQuantityWithUnit,
  getStepForUnit,
} from '../domain/units';
import { aiAssistant } from '../services/aiAssistantService';
import { useKitchen } from '../store/KitchenContext';

interface KitchenViewProps {
  onNavigate: (route: AppRoute) => void;
  onQuickAdd: (zone: KitchenZoneId) => void;
  onEditItem: (item: InventoryItem) => void;
}

interface HotspotConfig {
  id: InteractiveHotspotId;
  label: string;
  top: string;
  left: string;
}

const DESKTOP_HOTSPOTS: HotspotConfig[] = [
  { id: 'fridge', label: 'Frigo', top: '49%', left: '28%' },
  { id: 'freezer', label: 'Congélateur', top: '74%', left: '28%' },
  { id: 'cupboard', label: 'Placard', top: '27%', left: '35%' },
  { id: 'pantry', label: 'Étagères', top: '27%', left: '63%' },
  { id: 'stovetop', label: 'Plaque', top: '52%', left: '46%' },
  { id: 'countertop', label: 'Plan de travail', top: '63%', left: '57%' },
  { id: 'drawers', label: 'Tiroirs', top: '72%', left: '76%' },
];

const ALL_ANGLES: InteractiveHotspotId[] = [
  'fridge',
  'freezer',
  'cupboard',
  'pantry',
  'stovetop',
  'drawers',
  'countertop',
];

const ALL_ZONES: KitchenZoneId[] = [
  'fridge',
  'freezer',
  'cupboard',
  'pantry',
  'drawers',
  'countertop',
];

const MOBILE_ZONES: { id: KitchenZoneId; label: string; subtitle: string; dotColor: string }[] = [
  { id: 'fridge', label: 'Frigo', subtitle: 'Frais, boissons & restes', dotColor: 'bg-[#938EC8]' },
  { id: 'freezer', label: 'Congélateur', subtitle: 'Surgelés & portions', dotColor: 'bg-[#7A74B8]' },
  { id: 'cupboard', label: 'Placard', subtitle: 'Pâtes, riz, farine, huiles', dotColor: 'bg-[#FBD160]' },
  { id: 'pantry', label: 'Étagères', subtitle: 'Épices & aromates', dotColor: 'bg-[#F4A08E]' },
  { id: 'countertop', label: 'Plan de travail', subtitle: 'Fruits & à utiliser vite', dotColor: 'bg-[#84A25E]' },
  { id: 'drawers', label: 'Tiroirs', subtitle: 'Accessoires & cuisson', dotColor: 'bg-[#C8B9A6]' },
];

export const KitchenView: React.FC<KitchenViewProps> = ({
  onNavigate,
  onQuickAdd,
  onEditItem,
}) => {
  const { state, dispatch } = useKitchen();
  const [activeAngle, setActiveAngle] = useState<'overview' | InteractiveHotspotId>('overview');
  const [hoveredId, setHoveredId] = useState<InteractiveHotspotId | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [selectedCupboardItemId, setSelectedCupboardItemId] = useState<string | null>(null);
  const [cupboardListOpen, setCupboardListOpen] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [movingItemId, setMovingItemId] = useState<string | null>(null);

  // Preload zone HD images once for instant, zero-flicker crossfade
  useEffect(() => {
    const urls = [
      './assets/zone-fridge.jpg',
      './assets/zone-freezer.jpg',
      './assets/zone-cupboard.jpg',
      './assets/zone-pantry.jpg',
    ];
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    setExpandedItemId(null);
    setMovingItemId(null);
    setCupboardListOpen(false);
  }, [activeAngle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeAngle !== 'overview') {
        setActiveAngle('overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAngle]);

  const countInZone = (zoneId: KitchenZoneId) =>
    state.inventory.filter(
      (i) => i.location === zoneId && i.status !== 'empty' && i.remainingQuantity > 0,
    ).length;

  const activeZoneId: KitchenZoneId | null =
    activeAngle !== 'overview' && activeAngle !== 'stovetop' ? activeAngle : null;

  const zoneItems = activeZoneId
    ? state.inventory.filter(
        (item) =>
          item.location === activeZoneId &&
          item.status !== 'empty' &&
          item.remainingQuantity > 0,
      )
    : [];

  const cupboardSpotlight =
    activeAngle === 'cupboard'
      ? zoneItems.find((i) => i.id === selectedCupboardItemId) ??
        zoneItems.find((i) => i.name.toLowerCase().includes('penne')) ??
        zoneItems[0] ??
        null
      : null;

  const stovetopSuggestions = useMemo(() => {
    if (activeAngle !== 'stovetop') return [];
    return aiAssistant
      .evaluateRecipes(
        [...state.generatedRecipes, ...RECIPES],
        state.inventory,
        state.preferences,
        state.preferences.defaultServings,
      )
      .slice(0, 2);
  }, [activeAngle, state.generatedRecipes, state.inventory, state.preferences]);

  const adjust = (item: InventoryItem, sign: 1 | -1) => {
    const step = getStepForUnit(item.unit);
    dispatch({ type: 'ADJUST_QTY', id: item.id, delta: sign * step });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (activeAngle !== 'overview') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  };

  const zoneSceneImage =
    activeZoneId ? ZONE_META[activeZoneId].sceneImage : null;

  return (
    <main
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      className="bg-[#EEF7F2] md:h-[calc(100vh-4rem)] md:overflow-hidden flex flex-col relative"
    >
      {/* DESKTOP: Continuous 3D Clay Diorama + Smooth Camera Pan/Zoom */}
      <section className="hidden md:flex flex-1 flex-col items-center justify-between py-3 px-6 overflow-hidden relative">
        <div className="flex-1 w-full flex items-center justify-center min-h-0 relative">
          <div
            style={
              activeAngle === 'stovetop'
                ? {
                    transformOrigin: '46% 52%',
                    transform: 'scale(1.06)',
                  }
                : activeAngle !== 'overview'
                  ? {
                      transform: 'scale(1.03)',
                      opacity: 0,
                    }
                  : {
                      transform: `perspective(1400px) rotateY(${parallax.x * 1.2}deg) rotateX(${-parallax.y * 0.9}deg)`,
                      opacity: 1,
                    }
            }
            className="relative aspect-[16/9] h-full max-h-[calc(100vh-14.5rem)] max-w-[96vw] mx-auto transition-all duration-380 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          >
            <img
              src="./assets/kitchen-main.jpg"
              alt="Cuisine illustrée interactive mijoté"
              className="w-full h-full object-contain block select-none"
            />

            {activeAngle === 'overview' &&
              DESKTOP_HOTSPOTS.map((spot) => {
                const isHovered = hoveredId === spot.id;
                const count = spot.id === 'stovetop' ? null : countInZone(spot.id);
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setActiveAngle(spot.id)}
                    onMouseEnter={() => setHoveredId(spot.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(spot.id)}
                    onBlur={() => setHoveredId(null)}
                    aria-label={
                      count !== null
                        ? `S'approcher de ${spot.label} (${count} articles)`
                        : 'S’approcher de la plaque'
                    }
                    style={{ top: spot.top, left: spot.left }}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 cursor-pointer focus:outline-none"
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded-full border-2 border-white shadow-md transition-transform duration-150 ${
                        isHovered
                          ? 'scale-125 bg-[#151515]'
                          : 'bg-white/90 group-hover:scale-125'
                      }`}
                    />
                    <span
                      className={`px-3.5 py-1.5 rounded-full bg-white text-[#151515] text-[13px] font-bold shadow-[0_8px_24px_rgba(0,0,0,0.14)] whitespace-nowrap transition-all duration-150 ${
                        isHovered || spot.id === 'fridge'
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 translate-y-1 pointer-events-none'
                      }`}
                    >
                      {spot.label}
                      {count !== null && (
                        <span className="ml-1.5 text-[11px] font-semibold text-[#66615B]">
                          {count}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Full-bleed crisp closeup layer for open Fridge / Cupboard / Freezer / Pantry */}
        {zoneSceneImage && (
          <div
            className="absolute inset-0 z-10 pointer-events-none animate-camera-enter"
            key={activeZoneId}
          >
            <img
              src={zoneSceneImage}
              alt={activeZoneId ? ZONE_META[activeZoneId].label : ''}
              className="w-full h-full object-cover select-none"
            />
          </div>
        )}

        {/* Overview center-stage: "On mange quoi ?" */}
        {activeAngle === 'overview' && (
          <div className="relative z-20 flex flex-col items-center text-center pb-2 pt-1 shrink-0">
            <h1 className="text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#151515] leading-tight">
              On mange quoi ?
            </h1>
            <div className="mt-2.5 flex items-center gap-2.5 whitespace-nowrap">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'recipes' })}
                className="mijote-btn-primary px-8 py-2.5 text-sm sm:text-[15px] whitespace-nowrap cursor-pointer"
              >
                Voir les recettes
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'receipt' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/85 hover:bg-white text-[#151515] text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <ReceiptText className="h-3.5 w-3.5" />
                Scanner un ticket
              </button>
              <button
                type="button"
                onClick={() => onQuickAdd('fridge')}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-full bg-[#FBD160] hover:brightness-95 text-[#151515] text-xs sm:text-sm font-bold shadow-sm transition-all whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter
              </button>
            </div>
            {state.inventory.length === 0 && (
              <p className="mt-2 text-xs text-[#66615B]">
                Votre cuisine est vierge — commencez par ajouter un produit ou{' '}
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'RESET_DEMO_DATA' })}
                  className="underline font-semibold text-[#151515] hover:opacity-75 cursor-pointer"
                >
                  charger un exemple
                </button>
                .
              </p>
            )}
          </div>
        )}
      </section>

      {/* MOBILE: Dedicated touch-first experience */}
      <section className="md:hidden flex-1 px-4 py-4 space-y-5 pb-24">
        {activeAngle === 'overview' ? (
          <>
            <div className="relative rounded-[24px] overflow-hidden shadow-md bg-[#FAF4EC]">
              <img
                src="./assets/kitchen-main.jpg"
                alt="Ma cuisine mijoté"
                className="w-full h-48 object-cover"
              />
            </div>

            <div className="text-center space-y-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#151515]">
                On mange quoi ?
              </h1>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'recipes' })}
                className="mijote-btn-primary px-7 py-2.5 text-sm cursor-pointer"
              >
                Voir les recettes
              </button>
            </div>

            <div>
              <p className="text-xs font-bold text-[#66615B] uppercase tracking-wider mb-3 px-1">
                Explorer la cuisine
              </p>
              <div className="grid grid-cols-2 gap-3">
                {MOBILE_ZONES.map((z) => {
                  const count = countInZone(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setActiveAngle(z.id)}
                      className="text-left rounded-[22px] bg-white p-4 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className={`inline-block h-3 w-3 rounded-full ${z.dotColor}`} />
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FAF4EC] text-[#151515]">
                          {count}
                        </span>
                      </div>
                      <p className="font-extrabold text-[15px] text-[#151515]">{z.label}</p>
                      <p className="text-xs text-[#66615B] mt-0.5 line-clamp-1">{z.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fixed bottom-4 inset-x-4 z-30 flex items-center gap-2 bg-white/95 backdrop-blur-md p-2 rounded-full shadow-xl border border-black/5">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'receipt' })}
                className="flex-1 py-2.5 px-3 rounded-full bg-[#FAF4EC] text-xs font-bold text-[#151515] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ReceiptText className="h-4 w-4" />
                Ticket OCR
              </button>
              <button
                type="button"
                onClick={() => onQuickAdd('fridge')}
                className="flex-1 mijote-btn-primary py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Ajouter un produit
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-[24px] overflow-hidden shadow-md bg-white">
            <img
              src={zoneSceneImage ?? './assets/kitchen-main.jpg'}
              alt={activeZoneId ? ZONE_META[activeZoneId].label : 'Plaque de cuisson'}
              className="w-full h-56 object-cover"
            />
          </div>
        )}
      </section>

      {/* SHARED OVERLAYS WHEN FOCUSED ON A ZONE (Desktop & Mobile) */}
      {activeAngle !== 'overview' && (
        <>
          <div className="fixed md:absolute top-20 md:top-4 inset-x-4 sm:inset-x-8 z-20 flex items-center justify-between pointer-events-none">
            <button
              type="button"
              onClick={() => setActiveAngle('overview')}
              className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/92 backdrop-blur-md text-sm font-bold text-[#151515] shadow-md hover:bg-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Reculer
            </button>

            {activeAngle === 'cupboard' && (
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCupboardListOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/92 backdrop-blur-md text-xs sm:text-sm font-bold text-[#151515] shadow-md hover:bg-white cursor-pointer"
                >
                  <List className="h-4 w-4" />
                  {cupboardListOpen ? 'Voir le placard' : `Tout voir (${zoneItems.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAdd('cupboard')}
                  className="mijote-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm shadow-md cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Ajouter
                </button>
              </div>
            )}
          </div>

          {/* Cupboard floating -/+ bubble (mockup 6) */}
          {activeAngle === 'cupboard' && !cupboardListOpen && (
            <>
              {cupboardSpotlight && (
                <div
                  className="fixed md:absolute left-1/2 -translate-x-1/2 md:left-[54%] md:translate-x-0 bottom-28 md:bottom-auto md:top-[46%] md:-translate-y-1/2 z-20 w-fit animate-fade-up"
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
                        onClick={() => onEditItem(cupboardSpotlight)}
                        aria-label={`Modifier ${cupboardSpotlight.name}`}
                        className="h-9 w-9 rounded-full bg-[#FAF4EC] hover:bg-[#EFE7DC] flex items-center justify-center text-[#66615B] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {zoneItems.length > 1 && (
                <div className="fixed md:absolute bottom-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 max-w-[92vw] overflow-x-auto no-scrollbar bg-white/88 backdrop-blur-md px-3 py-1.5 rounded-full shadow-md">
                  {zoneItems.map((it) => {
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

          {/* Stovetop angle: suggestions right over the zoomed coral Dutch oven */}
          {activeAngle === 'stovetop' && (
            <section
              aria-label="Suggestions sur la plaque"
              className="fixed md:absolute inset-x-3 md:inset-x-auto bottom-16 md:bottom-auto md:right-8 lg:right-14 md:top-1/2 md:-translate-y-1/2 md:w-[360px] max-h-[46vh] md:max-h-[70vh] overflow-y-auto no-scrollbar z-20 mijote-card p-5 sm:p-6 animate-fade-up"
            >
              <h2 className="text-xl font-extrabold text-[#151515]">Sur le feu ce soir</h2>
              <p className="text-xs text-[#66615B] mt-0.5 mb-4">
                Recettes adaptées à votre stock et votre plaque.
              </p>
              <div className="space-y-3">
                {stovetopSuggestions.map((ev) => (
                  <button
                    key={ev.recipe.id}
                    type="button"
                    onClick={() =>
                      onNavigate({ name: 'recipe-detail', recipeId: ev.recipe.id })
                    }
                    className="w-full text-left flex items-center gap-3 p-2.5 rounded-2xl bg-[#FAF4EC] hover:bg-[#F3E9DB] transition-colors cursor-pointer"
                  >
                    <img
                      src={ev.recipe.image}
                      alt={ev.recipe.title}
                      className="h-14 w-14 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#151515] truncate">
                        {ev.recipe.title}
                      </p>
                      <p className="text-[11px] text-[#66615B] flex items-center gap-1 mt-0.5">
                        <Clock className="h-3 w-3" />
                        {ev.recipe.prepMinutes + ev.recipe.cookMinutes} min ·{' '}
                        {ev.availableRequiredCount}/{ev.totalRequiredCount} en stock
                      </p>
                    </div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'recipes' })}
                className="mt-4 w-full mijote-btn-primary py-2.5 text-sm cursor-pointer"
              >
                Toutes les recettes
              </button>
            </section>
          )}

          {/* Inventory floating card (mockup 5) */}
          {activeZoneId && (activeAngle !== 'cupboard' || cupboardListOpen) && (
            <section
              aria-label={ZONE_META[activeZoneId].label}
              className="fixed md:absolute inset-x-3 md:inset-x-auto bottom-16 md:bottom-auto md:right-8 lg:right-14 md:top-1/2 md:-translate-y-1/2 md:w-[370px] max-h-[46vh] md:max-h-[70vh] overflow-y-auto no-scrollbar z-20 mijote-card p-5 sm:p-6 animate-fade-up"
            >
              <div className="mb-3">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#151515] tracking-tight">
                  {ZONE_META[activeZoneId].label}
                </h1>
                <p className="text-xs text-[#66615B] mt-0.5">
                  {activeZoneId === 'drawers'
                    ? `${state.preferences.drawerCategoryLabel} · ${zoneItems.length} articles`
                    : `${zoneItems.length} ${zoneItems.length > 1 ? 'produits' : 'produit'}`}
                </p>
              </div>

              {zoneItems.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF4EC]/80 p-4 text-center my-3">
                  <p className="font-bold text-[#151515] text-sm">
                    Rien ici pour l’instant
                  </p>
                  <p className="text-xs text-[#66615B] mt-1">
                    Ajoutez un article manuellement ou scannez un ticket.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-black/5">
                  {zoneItems.map((item) => {
                    const dLeft = daysUntil(item.expiryDate);
                    const isExpiringSoon = dLeft !== null && dLeft <= 3;
                    const isExpanded = expandedItemId === item.id;
                    const isMoving = movingItemId === item.id;

                    return (
                      <li key={item.id} className="py-2.5 sm:py-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedItemId(isExpanded ? null : item.id)
                          }
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-[15px] sm:text-[16px] text-[#151515]">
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

                          <span className="font-semibold text-[14px] sm:text-[15px] text-[#151515] shrink-0">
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
                                onClick={() => onEditItem(item)}
                                aria-label={`Modifier ${item.name}`}
                                className="p-1.5 rounded-full hover:bg-[#FAF4EC] text-[#151515] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setMovingItemId(isMoving ? null : item.id)
                                }
                                aria-label={`Déplacer ${item.name}`}
                                className="p-1.5 rounded-full hover:bg-[#FAF4EC] text-[#151515] cursor-pointer"
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  dispatch({ type: 'MARK_EMPTY', id: item.id })
                                }
                                aria-label={`Marquer ${item.name} épuisé`}
                                className="p-1.5 rounded-full hover:bg-[#FAF4EC] text-[#151515] cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  dispatch({ type: 'DELETE_ITEM', id: item.id })
                                }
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
                            {ALL_ZONES.filter((z) => z !== activeZoneId).map(
                              (targetZone) => (
                                <button
                                  key={targetZone}
                                  type="button"
                                  onClick={() => {
                                    dispatch({
                                      type: 'MOVE_ITEM',
                                      id: item.id,
                                      toZone: targetZone,
                                    });
                                    setMovingItemId(null);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-white text-[11px] font-bold text-[#151515] hover:bg-[#FBD160] cursor-pointer"
                                >
                                  {ZONE_META[targetZone].shortLabel}
                                </button>
                              ),
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => onQuickAdd(activeZoneId)}
                  className="mijote-btn-primary inline-flex items-center gap-2 px-7 py-2.5 text-sm cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Ajouter
                </button>
              </div>
            </section>
          )}

          {/* Bottom camera angle switcher */}
          <nav
            aria-label="Changer d'angle dans la cuisine"
            className="fixed md:absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 max-w-[94vw] overflow-x-auto no-scrollbar bg-white/90 backdrop-blur-md px-2 py-1.5 rounded-full shadow-lg"
          >
            {ALL_ANGLES.map((angle) => {
              const active = angle === activeAngle;
              const label =
                angle === 'stovetop' ? 'Plaque' : ZONE_META[angle].shortLabel;
              return (
                <button
                  key={angle}
                  type="button"
                  onClick={() => setActiveAngle(angle)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#151515] text-white'
                      : 'text-[#66615B] hover:text-[#151515] hover:bg-[#FAF4EC]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </>
      )}
    </main>
  );
};
