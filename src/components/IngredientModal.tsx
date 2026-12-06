import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Search, X } from 'lucide-react';
import { GENERIC_PRODUCTS } from '../domain/demoData';
import {
  ZONE_META,
  type AllergenInfo,
  type InventoryItem,
  type ItemStatus,
  type KitchenZoneId,
  type Unit,
} from '../domain/models';
import {
  searchCatalogProducts,
  type CatalogProductHit,
} from '../services/backendClient';

interface IngredientModalProps {
  open: boolean;
  defaultZone: KitchenZoneId;
  editingItem?: InventoryItem | null;
  onClose: () => void;
  onSave: (item: InventoryItem, isEdit: boolean) => void;
}

const UNITS: Unit[] = ['g', 'kg', 'ml', 'L', 'pièces', 'portions', 'c. à s.', 'sachets'];
const ZONES: KitchenZoneId[] = ['fridge', 'freezer', 'cupboard', 'pantry', 'drawers', 'countertop'];

export const IngredientModal: React.FC<IngredientModalProps> = ({
  open,
  defaultZone,
  editingItem,
  onClose,
  onSave,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [name, setName] = useState('');
  const [remainingQuantity, setRemainingQuantity] = useState<string>('1');
  const [unit, setUnit] = useState<Unit>('pièces');
  const [location, setLocation] = useState<KitchenZoneId>(defaultZone);
  const [showDetails, setShowDetails] = useState(false);

  const [initialPackageSize, setInitialPackageSize] = useState<string>('');
  const [status, setStatus] = useState<ItemStatus>('unopened');
  const [brand, setBrand] = useState('');
  const [reference, setReference] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [frozenDate, setFrozenDate] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('');
  const [allergenText, setAllergenText] = useState('');
  const [allergenCertainty, setAllergenCertainty] = useState<'confirmed' | 'uncertain'>('confirmed');
  const [touchedName, setTouchedName] = useState(false);
  const [catalogSource, setCatalogSource] = useState<'manual' | 'verified_catalog'>('manual');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogHits, setCatalogHits] = useState<CatalogProductHit[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      if (editingItem) {
        setName(editingItem.name);
        setRemainingQuantity(String(editingItem.remainingQuantity));
        setUnit(editingItem.unit);
        setLocation(editingItem.location);
        setInitialPackageSize(
          editingItem.initialPackageSize !== undefined
            ? String(editingItem.initialPackageSize)
            : '',
        );
        setStatus(editingItem.status);
        setBrand(editingItem.commercialRef?.brand ?? '');
        setReference(editingItem.commercialRef?.reference ?? '');
        setPurchaseDate(editingItem.purchaseDate ?? '');
        setExpiryDate(editingItem.expiryDate ?? '');
        setFrozenDate(editingItem.frozenDate ?? '');
        setLowStockThreshold(
          editingItem.lowStockThreshold !== undefined
            ? String(editingItem.lowStockThreshold)
            : '',
        );
        setAllergenText(editingItem.allergens.map((a) => a.name).join(', '));
        setAllergenCertainty(editingItem.allergens[0]?.certainty ?? 'confirmed');
        setCatalogSource(editingItem.commercialRef?.source ?? 'manual');
        setShowDetails(false);
      } else {
        setName('');
        setRemainingQuantity('1');
        setUnit('pièces');
        setLocation(defaultZone);
        setInitialPackageSize('');
        setStatus(defaultZone === 'freezer' ? 'frozen' : 'unopened');
        setBrand('');
        setReference('');
        setPurchaseDate(new Date().toISOString().slice(0, 10));
        setExpiryDate('');
        setFrozenDate(defaultZone === 'freezer' ? new Date().toISOString().slice(0, 10) : '');
        setLowStockThreshold('');
        setAllergenText('');
        setAllergenCertainty('confirmed');
        setCatalogSource('manual');
        setShowDetails(false);
      }
      setCatalogHits([]);
      setCatalogError(null);
      setTouchedName(false);
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, editingItem, defaultZone]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const handleSelectSuggestion = (gpId: string) => {
    const gp = GENERIC_PRODUCTS.find((p) => p.id === gpId);
    if (!gp) return;
    setName(gp.name);
    setUnit(gp.defaultUnit);
    if (!editingItem) {
      setLocation(gp.suggestedZone);
      setLowStockThreshold(String(gp.defaultLowStockThreshold));
      if (gp.commonAllergens.length > 0) {
        setAllergenText(gp.commonAllergens.join(', '));
        setAllergenCertainty('uncertain');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedName(true);
    const trimmed = name.trim();
    if (!trimmed) return;

    const qty = Math.max(0, Number(remainingQuantity.replace(',', '.')) || 0);
    const pkgSizeNum = initialPackageSize.trim()
      ? Math.max(0, Number(initialPackageSize.replace(',', '.')) || 0)
      : undefined;
    const thresholdNum = lowStockThreshold.trim()
      ? Math.max(0, Number(lowStockThreshold.replace(',', '.')) || 0)
      : undefined;

    const matchedGeneric = GENERIC_PRODUCTS.find(
      (gp) => gp.name.toLowerCase() === trimmed.toLowerCase(),
    );

    const parsedAllergens: AllergenInfo[] = allergenText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((algName) => ({ name: algName, certainty: allergenCertainty }));

    const nextItem: InventoryItem = {
      id: editingItem?.id ?? `item-${Date.now()}`,
      genericProductId: editingItem?.genericProductId ?? matchedGeneric?.id,
      name: trimmed,
      commercialRef:
        brand.trim() || reference.trim()
          ? {
              brand: brand.trim() || undefined,
              reference: reference.trim() || undefined,
              packageSize: pkgSizeNum,
              packageUnit: pkgSizeNum ? unit : undefined,
              source: catalogSource,
            }
          : undefined,
      remainingQuantity: qty,
      initialPackageSize: pkgSizeNum,
      unit,
      location,
      purchaseDate: purchaseDate || undefined,
      expiryDate: expiryDate || undefined,
      frozenDate: frozenDate || undefined,
      status:
        qty === 0
          ? 'empty'
          : pkgSizeNum && qty < pkgSizeNum && status === 'unopened'
            ? 'started'
            : status,
      allergens: parsedAllergens,
      provenance: editingItem ? editingItem.provenance : 'manual',
      confidence: 1,
      manualCorrections: editingItem
        ? [...editingItem.manualCorrections, `Modifié le ${new Date().toLocaleDateString('fr-FR')}`]
        : [],
      lowStockThreshold: thresholdNum,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };

    onSave(nextItem, Boolean(editingItem));
    onClose();
  };

  const nameInvalid = touchedName && !name.trim();
  const quickSuggestions = name.trim().length >= 1
    ? GENERIC_PRODUCTS.filter(
        (gp) =>
          gp.name.toLowerCase().includes(name.trim().toLowerCase()) &&
          gp.name.toLowerCase() !== name.trim().toLowerCase(),
      ).slice(0, 4)
    : [];

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="ingredient-modal-title"
      className="mijote-dialog"
    >
      <div className="mijote-card p-6 sm:p-7 max-h-[88vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between mb-5">
          <h2 id="ingredient-modal-title" className="text-xl font-extrabold text-[#151515]">
            {editingItem ? `Modifier ${editingItem.name}` : 'Ajouter un produit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="h-9 w-9 rounded-full flex items-center justify-center bg-[#FAF4EC] text-[#151515] hover:bg-[#EFE7DC] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="ing-name" className="block text-sm font-semibold mb-1.5">
              Nom de l’ingrédient
            </label>
            <input
              id="ing-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouchedName(true)}
              placeholder="Ex. Tomates, Lait, Penne…"
              aria-invalid={nameInvalid}
              className={`w-full rounded-2xl border px-4 py-3 text-[15px] bg-[#FAF4EC]/60 focus:bg-white transition-colors ${
                nameInvalid ? 'border-red-500' : 'border-black/10'
              }`}
              autoFocus
            />
            {nameInvalid && (
              <p className="mt-1 text-xs font-medium text-red-600">
                Indiquez le nom du produit.
              </p>
            )}
            {quickSuggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {quickSuggestions.map((gp) => (
                  <button
                    key={gp.id}
                    type="button"
                    onClick={() => handleSelectSuggestion(gp.id)}
                    className="text-xs font-semibold px-3 py-1 rounded-full bg-[#FAF4EC] hover:bg-[#FBD160]/50 text-[#151515] cursor-pointer"
                  >
                    {gp.name} ({gp.defaultUnit})
                  </button>
                ))}
              </div>
            )}

            {name.trim().length >= 2 && (
              <div className="mt-2 space-y-2">
                <button
                  type="button"
                  disabled={catalogLoading}
                  onClick={async () => {
                    setCatalogLoading(true);
                    setCatalogError(null);
                    const res = await searchCatalogProducts(name.trim());
                    setCatalogLoading(false);
                    if (!res.ok) {
                      setCatalogError(res.error ?? 'Indisponible');
                      setCatalogHits([]);
                    } else {
                      setCatalogHits(res.results);
                      if (res.results.length === 0) {
                        setCatalogError('Aucun produit trouvé sur Open Food Facts.');
                      }
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#938EC8] hover:text-[#151515] cursor-pointer"
                >
                  {catalogLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Chercher « {name.trim()} » sur Open Food Facts
                </button>

                {catalogError && (
                  <p className="text-[11px] text-[#66615B]">{catalogError}</p>
                )}

                {catalogHits.length > 0 && (
                  <ul className="space-y-1.5 rounded-2xl bg-[#EEF7F2] p-2.5">
                    {catalogHits.map((hit) => (
                      <li key={hit.code || hit.name}>
                        <button
                          type="button"
                          onClick={() => {
                            setName(hit.name);
                            if (hit.brand) setBrand(hit.brand);
                            if (hit.reference) setReference(hit.reference);
                            if (hit.packageSize && hit.packageUnit) {
                              setRemainingQuantity(String(hit.packageSize));
                              setInitialPackageSize(String(hit.packageSize));
                              setUnit(hit.packageUnit);
                            }
                            if (hit.allergens.length > 0) {
                              setAllergenText(hit.allergens.map((a) => a.name).join(', '));
                              setAllergenCertainty('confirmed');
                            }
                            setCatalogSource('verified_catalog');
                            setShowDetails(true);
                            setCatalogHits([]);
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-[#FAF4EC] transition-colors cursor-pointer"
                        >
                          <p className="text-xs font-bold text-[#151515]">
                            {hit.name}
                            {hit.brand ? ` · ${hit.brand}` : ''}
                          </p>
                          <p className="text-[11px] text-[#66615B]">
                            {hit.quantityLabel ? `${hit.quantityLabel} · ` : ''}
                            {hit.allergens.length > 0
                              ? `Allergènes : ${hit.allergens.map((a) => a.name).join(', ')}`
                              : 'Aucun allergène déclaré'}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ing-qty" className="block text-sm font-semibold mb-1.5">
                Quantité restante
              </label>
              <input
                id="ing-qty"
                type="number"
                step="any"
                min="0"
                value={remainingQuantity}
                onChange={(e) => setRemainingQuantity(e.target.value)}
                className="w-full rounded-2xl border border-black/10 px-4 py-3 text-[15px] bg-[#FAF4EC]/60 focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="ing-unit" className="block text-sm font-semibold mb-1.5">
                Unité
              </label>
              <select
                id="ing-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as Unit)}
                className="w-full rounded-2xl border border-black/10 px-4 py-3 text-[15px] bg-[#FAF4EC]/60 focus:bg-white"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ing-zone" className="block text-sm font-semibold mb-1.5">
                Emplacement dans la cuisine
              </label>
              <select
                id="ing-zone"
                value={location}
                onChange={(e) => setLocation(e.target.value as KitchenZoneId)}
                className="w-full rounded-2xl border border-black/10 px-4 py-3 text-[15px] bg-[#FAF4EC]/60 focus:bg-white"
              >
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {ZONE_META[z].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={location === 'freezer' ? 'ing-frozen-main' : 'ing-expiry-main'}
                className="block text-sm font-semibold mb-1.5"
              >
                {location === 'freezer' ? 'Date de congélation' : 'Date limite (DLC / DDM)'}
              </label>
              <input
                id={location === 'freezer' ? 'ing-frozen-main' : 'ing-expiry-main'}
                type="date"
                value={location === 'freezer' ? frozenDate : expiryDate}
                onChange={(e) =>
                  location === 'freezer'
                    ? setFrozenDate(e.target.value)
                    : setExpiryDate(e.target.value)
                }
                className="w-full rounded-2xl border border-black/10 px-4 py-3 text-[15px] bg-[#FAF4EC]/60 focus:bg-white"
              />
            </div>
          </div>

          {location !== 'freezer' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#66615B] mr-1">Raccourci :</span>
              {[
                { label: '+3 j', days: 3 },
                { label: '+7 j', days: 7 },
                { label: '+14 j', days: 14 },
                { label: '+1 mois', days: 30 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() + preset.days);
                    setExpiryDate(d.toISOString().slice(0, 10));
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#FAF4EC] hover:bg-[#FBD160]/50 text-[11px] font-bold text-[#151515] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
              {expiryDate && (
                <button
                  type="button"
                  onClick={() => setExpiryDate('')}
                  className="px-2.5 py-1 rounded-full bg-black/5 hover:bg-black/10 text-[11px] font-semibold text-[#66615B] cursor-pointer"
                >
                  Effacer
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="flex items-center gap-1.5 text-sm font-semibold text-[#66615B] hover:text-[#151515] py-1 cursor-pointer"
          >
            {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            Plus de détails (emballage, dates, allergènes…)
          </button>

          {showDetails && (
            <div className="space-y-3 rounded-2xl bg-[#FAF4EC]/70 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ing-pkg" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Taille du paquet initial ({unit})
                  </label>
                  <input
                    id="ing-pkg"
                    type="number"
                    step="any"
                    min="0"
                    value={initialPackageSize}
                    onChange={(e) => setInitialPackageSize(e.target.value)}
                    placeholder="Ex. 500"
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="ing-status" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Statut
                  </label>
                  <select
                    id="ing-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ItemStatus)}
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  >
                    <option value="unopened">Non ouvert</option>
                    <option value="opened">Ouvert</option>
                    <option value="started">Entamé</option>
                    <option value="frozen">Congelé</option>
                    <option value="low">Bientôt épuisé</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ing-purchase" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Date d’achat
                  </label>
                  <input
                    id="ing-purchase"
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="ing-threshold" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Seuil d’alerte ({unit})
                  </label>
                  <input
                    id="ing-threshold"
                    type="number"
                    step="any"
                    min="0"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    placeholder="Ex. 150"
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ing-brand" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Marque (si confirmée)
                  </label>
                  <input
                    id="ing-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="ing-ref" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Référence commerciale
                  </label>
                  <input
                    id="ing-ref"
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ing-allergens" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Allergènes (séparés par virgule)
                  </label>
                  <input
                    id="ing-allergens"
                    type="text"
                    value={allergenText}
                    onChange={(e) => setAllergenText(e.target.value)}
                    placeholder="Ex. Gluten, Lait"
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="ing-alg-cert" className="block text-xs font-semibold text-[#66615B] mb-1">
                    Certitude allergènes
                  </label>
                  <select
                    id="ing-alg-cert"
                    value={allergenCertainty}
                    onChange={(e) =>
                      setAllergenCertainty(e.target.value as 'confirmed' | 'uncertain')
                    }
                    className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm bg-white"
                  >
                    <option value="confirmed">Confirmé sur emballage</option>
                    <option value="uncertain">À vérifier</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full text-sm font-semibold text-[#66615B] hover:bg-[#FAF4EC] cursor-pointer"
            >
              Annuler
            </button>
            <button type="submit" className="mijote-btn-primary px-6 py-2.5 text-sm cursor-pointer">
              {editingItem ? 'Enregistrer' : 'Ajouter à ma cuisine'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
