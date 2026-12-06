import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  FileText,
  ReceiptText,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ZONE_META,
  type KitchenZoneId,
  type OcrLineCandidate,
  type Provenance,
  type Unit,
} from '../domain/models';
import { scanImageWithBackend } from '../services/backendClient';
import { ocrImportService } from '../services/ocrImportService';
import { useKitchen } from '../store/KitchenContext';

interface ReceiptImportViewProps {
  onBack: () => void;
}

type ImportMode = 'receipt_demo' | 'basket_demo' | 'text_list';

const CONFIDENCE_BADGE: Record<
  OcrLineCandidate['confidence'],
  { label: string; cls: string }
> = {
  high: { label: 'Sûr', cls: 'bg-[#84A25E]/20 text-[#3B5220]' },
  medium: { label: 'À vérifier', cls: 'bg-[#FBD160]/50 text-[#614700]' },
  low: { label: 'Incertain', cls: 'bg-[#F4A08E]/35 text-[#8A2B18]' },
};

export const ReceiptImportView: React.FC<ReceiptImportViewProps> = ({ onBack }) => {
  const { state, dispatch } = useKitchen();
  const [mode, setMode] = useState<ImportMode>('receipt_demo');
  const [loading, setLoading] = useState(false);
  const [isLiveOcr, setIsLiveOcr] = useState(false);
  const [textInput, setTextInput] = useState('Lait 1 L\nPâtes 500 g\nPommes 1 kg');
  const [candidates, setCandidates] = useState<OcrLineCandidate[]>([
    {
      id: 'init-1',
      detectedName: 'LAIT 1L',
      genericProductId: 'gp-lait',
      matchedName: 'Lait',
      quantity: 1,
      unit: 'L',
      suggestedZone: 'fridge',
      confidence: 'high',
      confidenceNote: 'Exemple prêt à vérifier',
    },
    {
      id: 'init-2',
      detectedName: 'PATES 500G',
      genericProductId: 'gp-penne',
      matchedName: 'Pâtes',
      quantity: 500,
      unit: 'g',
      suggestedZone: 'cupboard',
      confidence: 'high',
      confidenceNote: 'Exemple prêt à vérifier',
    },
    {
      id: 'init-3',
      detectedName: 'POMMES 1KG',
      genericProductId: 'gp-pommes',
      matchedName: 'Pommes',
      quantity: 1,
      unit: 'kg',
      suggestedZone: 'countertop',
      confidence: 'medium',
      confidenceNote: 'Poids estimé (mode démo)',
    },
  ]);

  const runDemoScan = async (targetMode: 'receipt_demo' | 'basket_demo', fileName?: string) => {
    setLoading(true);
    setIsLiveOcr(false);
    try {
      const lines =
        targetMode === 'receipt_demo'
          ? await ocrImportService.scanReceiptDemo(fileName)
          : await ocrImportService.scanBasketPhotoDemo(fileName);
      setCandidates(lines);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file: File, targetMode: 'receipt_demo' | 'basket_demo') => {
    setLoading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Lecture fichier impossible'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const backendRes = await scanImageWithBackend({
        base64,
        mimeType: file.type || 'image/jpeg',
        mode: targetMode === 'basket_demo' ? 'basket' : 'receipt',
      });

      if (backendRes.ok && !backendRes.simulated && backendRes.candidates) {
        setIsLiveOcr(true);
        setCandidates(backendRes.candidates);
        dispatch({
          type: 'SHOW_TOAST',
          text: 'Photo analysée via Gemini côté serveur',
          tone: 'success',
        });
      } else {
        setIsLiveOcr(false);
        const fallbackLines =
          targetMode === 'receipt_demo'
            ? await ocrImportService.scanReceiptDemo(file.name)
            : await ocrImportService.scanBasketPhotoDemo(file.name);
        setCandidates(fallbackLines);
        dispatch({
          type: 'SHOW_TOAST',
          text: backendRes.reason || 'Mode démonstration utilisé (GEMINI_API_KEY absente)',
          tone: 'info',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const runTextParse = () => {
    const lines = ocrImportService.parseTextList(textInput);
    setCandidates(lines);
  };

  const updateCandidate = (id: string, patch: Partial<OcrLineCandidate>) => {
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeCandidate = (id: string) => {
    setCandidates((prev) => prev.filter((c) => c.id !== id));
  };

  const findManualConflict = (cand: OcrLineCandidate) =>
    state.inventory.find(
      (it) =>
        it.status !== 'empty' &&
        (it.genericProductId && cand.genericProductId
          ? it.genericProductId === cand.genericProductId
          : it.name.toLowerCase().trim() === cand.matchedName.toLowerCase().trim()),
    );

  const handleConfirmImport = () => {
    if (candidates.length === 0) return;
    const provenance: Provenance =
      mode === 'receipt_demo'
        ? 'ocr_receipt'
        : mode === 'basket_demo'
          ? 'visual_photo'
          : 'confirmed_import';
    dispatch({
      type: 'IMPORT_OCR_ITEMS',
      candidates,
      provenance,
    });
    onBack();
  };

  return (
    <main className="relative min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] lg:overflow-hidden bg-[#FAF4EC]">
      {/* Full-bleed 3D clay receipt scene (matching mockup 8) */}
      <img
        src="./assets/scene-receipt.jpg"
        alt="Ticket de caisse et sac de courses sur le plan de travail"
        className="hidden lg:block absolute inset-0 w-full h-full object-cover animate-camera-enter select-none"
      />
      {/* Green laser beam over the receipt */}
      <div
        aria-hidden="true"
        className="hidden lg:block animate-scan-beam pointer-events-none absolute left-[28%] w-[22%] h-1 rounded-full bg-emerald-400 shadow-[0_0_18px_5px_rgba(52,211,153,0.75)] z-10"
      />

      <div className="relative z-20 mx-auto max-w-7xl h-full px-4 sm:px-8 py-5 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/92 backdrop-blur-md text-sm font-bold text-[#151515] shadow-md hover:bg-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Reculer
          </button>

          <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md text-[#66615B] shadow-sm">
            {mode === 'text_list'
              ? 'Parseur de liste actif'
              : isLiveOcr
                ? 'OCR Gemini connecté'
                : 'Mode démonstration (OCR / Vision simulé)'}
          </span>
        </div>

        <div className="flex flex-col lg:flex-row items-end lg:items-center justify-between gap-6 my-auto py-4">
          {/* Mobile preview + compact source switcher */}
          <div className="w-full lg:w-[44%] space-y-3">
            <div className="lg:hidden relative rounded-[24px] overflow-hidden shadow-md bg-white">
              <img
                src="./assets/scene-receipt.jpg"
                alt="Ticket de caisse et sac de courses sur le plan de travail"
                className="w-full h-48 object-cover"
              />
              <div
                aria-hidden="true"
                className="animate-scan-beam pointer-events-none absolute left-[28%] right-[28%] h-1 rounded-full bg-emerald-400 shadow-[0_0_18px_5px_rgba(52,211,153,0.75)]"
              />
            </div>

            {/* Source selector */}
            <div className="bg-white/90 backdrop-blur-md rounded-[24px] p-4 shadow-lg space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('receipt_demo');
                    runDemoScan('receipt_demo');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    mode === 'receipt_demo'
                      ? 'bg-[#151515] text-white'
                      : 'bg-[#FAF4EC] text-[#151515]'
                  }`}
                >
                  <ReceiptText className="h-3.5 w-3.5" />
                  Ticket photo (démo)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('basket_demo');
                    runDemoScan('basket_demo');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    mode === 'basket_demo'
                      ? 'bg-[#151515] text-white'
                      : 'bg-[#FAF4EC] text-[#151515]'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Photo de panier (démo)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text_list')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    mode === 'text_list'
                      ? 'bg-[#151515] text-white'
                      : 'bg-[#FAF4EC] text-[#151515]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Coller une liste
                </button>
              </div>

              {mode === 'text_list' ? (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Ex: Lait 1 L, 6 œufs, Farine 500 g…"
                    aria-label="Liste de courses à analyser"
                    className="w-full rounded-2xl border border-black/10 p-3 text-sm bg-[#FAF4EC]/50"
                  />
                  <button
                    type="button"
                    onClick={runTextParse}
                    className="mijote-btn-primary px-4 py-2 text-xs cursor-pointer"
                  >
                    Analyser la liste
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-black/15 bg-[#FAF4EC]/60 px-4 py-3 cursor-pointer hover:bg-[#FAF4EC]">
                  <span className="text-xs font-semibold text-[#66615B]">
                    Importer une photo locale (simulation OCR sans envoi serveur)
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-xs font-bold shadow-xs">
                    <Upload className="h-3.5 w-3.5" />
                    Choisir
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(f, mode);
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Right: Floating white validation card (matching mockup 8) */}
          <section
            aria-label="Vérifier le ticket"
            className="w-full lg:w-[46%] lg:max-h-[76vh] lg:overflow-y-auto no-scrollbar mijote-card p-5 sm:p-7 animate-fade-up"
          >
            <h1 className="text-2xl font-extrabold text-[#151515] mb-1">
              Vérifier le ticket
            </h1>
            <p className="text-xs text-[#66615B] mb-5">
              Confirmez ou corrigez chaque ligne avant d’ajouter les produits à votre cuisine.
            </p>

            {loading ? (
              <div className="py-12 text-center text-sm font-semibold text-[#66615B]">
                Analyse en cours…
              </div>
            ) : candidates.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF4EC] p-6 text-center text-sm text-[#66615B]">
                Aucun article détecté. Essayez un autre mode ci-contre.
              </div>
            ) : (
              <ul className="space-y-3 mb-6">
                {candidates.map((cand) => {
                  const badge = CONFIDENCE_BADGE[cand.confidence];
                  const conflict = findManualConflict(cand);

                  return (
                    <li
                      key={cand.id}
                      className="rounded-2xl bg-[#FAF4EC] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={cand.matchedName}
                          onChange={(e) =>
                            updateCandidate(cand.id, { matchedName: e.target.value })
                          }
                          aria-label="Nom du produit reconnu"
                          className="font-bold text-[15px] text-[#151515] bg-white/80 rounded-xl px-2.5 py-1 flex-1 min-w-0"
                        />

                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min="0.1"
                            step="any"
                            value={cand.quantity}
                            onChange={(e) =>
                              updateCandidate(cand.id, {
                                quantity: Math.max(0.1, Number(e.target.value) || 1),
                              })
                            }
                            aria-label="Quantité"
                            className="w-16 text-right font-bold text-sm bg-white/80 rounded-xl px-2 py-1"
                          />
                          <select
                            value={cand.unit}
                            onChange={(e) =>
                              updateCandidate(cand.id, { unit: e.target.value as Unit })
                            }
                            aria-label="Unité"
                            className="text-xs font-bold bg-white/80 rounded-xl px-2 py-1.5"
                          >
                            <option value="g">g</option>
                            <option value="kg">kg</option>
                            <option value="ml">ml</option>
                            <option value="L">L</option>
                            <option value="pièces">pcs</option>
                            <option value="sachets">sachets</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => removeCandidate(cand.id)}
                            aria-label={`Retirer ${cand.matchedName}`}
                            className="p-1.5 rounded-full text-[#66615B] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold px-2 py-0.5 rounded-full ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="text-[#66615B]">
                            Détecté : « {cand.detectedName} »
                          </span>
                        </div>

                        <select
                          value={cand.suggestedZone}
                          onChange={(e) =>
                            updateCandidate(cand.id, {
                              suggestedZone: e.target.value as KitchenZoneId,
                            })
                          }
                          aria-label="Zone de rangement"
                          className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-[#151515]"
                        >
                          {(Object.keys(ZONE_META) as KitchenZoneId[]).map((z) => (
                            <option key={z} value={z}>
                              {ZONE_META[z].shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>

                      {conflict && (
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 text-[#66615B]">
                            <AlertCircle className="h-3.5 w-3.5 text-[#938EC8] shrink-0" />
                            Déjà en stock ({conflict.remainingQuantity} {conflict.unit})
                          </span>
                          <select
                            value={cand.conflictResolution ?? 'keep_separate'}
                            onChange={(e) =>
                              updateCandidate(cand.id, {
                                conflictResolution: e.target.value as
                                  | 'add_to_existing'
                                  | 'keep_separate',
                              })
                            }
                            className="rounded-lg bg-[#FAF4EC] px-2 py-1 font-bold text-[#151515]"
                          >
                            <option value="keep_separate">Garder séparé</option>
                            <option value="add_to_existing">Additionner au stock</option>
                          </select>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              disabled={candidates.length === 0 || loading}
              onClick={handleConfirmImport}
              className="w-full mijote-btn-butter py-3.5 text-[15px] disabled:opacity-45 cursor-pointer"
            >
              Ajouter à ma cuisine
            </button>
          </section>
        </div>
      </div>
    </main>
  );
};
