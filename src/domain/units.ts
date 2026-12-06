import type { Unit } from './models';

/**
 * Converts a quantity to a base unit when compatible (g <-> kg, ml <-> L).
 * Returns null if units are incompatible.
 */
export function convertToCompatibleUnit(
  quantity: number,
  fromUnit: Unit,
  toUnit: Unit,
): number | null {
  if (fromUnit === toUnit) return quantity;
  if (fromUnit === 'g' && toUnit === 'kg') return quantity / 1000;
  if (fromUnit === 'kg' && toUnit === 'g') return quantity * 1000;
  if (fromUnit === 'ml' && toUnit === 'L') return quantity / 1000;
  if (fromUnit === 'L' && toUnit === 'ml') return quantity * 1000;
  return null;
}

export function formatQuantity(qty: number, unit: Unit): string {
  const rounded =
    qty >= 100 || Number.isInteger(qty)
      ? Math.round(qty)
      : Math.round(qty * 10) / 10;
  const formattedNumber = String(rounded).replace('.', ',');
  if (unit === 'pièces') {
    return `${formattedNumber}`;
  }
  return `${formattedNumber} ${unit}`;
}

export function formatQuantityWithUnit(qty: number, unit: Unit): string {
  const rounded =
    qty >= 100 || Number.isInteger(qty)
      ? Math.round(qty)
      : Math.round(qty * 10) / 10;
  const formattedNumber = String(rounded).replace('.', ',');
  return `${formattedNumber} ${unit}`;
}

export function scaleQuantity(
  baseQty: number,
  defaultServings: number,
  targetServings: number,
  unit: Unit,
): number {
  if (defaultServings <= 0) return baseQty;
  const raw = (baseQty * targetServings) / defaultServings;
  if (unit === 'pièces' || unit === 'portions' || unit === 'sachets') {
    return Math.max(0.5, Math.round(raw * 2) / 2);
  }
  if (unit === 'g' || unit === 'ml') {
    if (raw >= 50) return Math.round(raw / 5) * 5;
    return Math.max(1, Math.round(raw));
  }
  return Math.round(raw * 100) / 100;
}

export function getStepForUnit(unit: Unit): number {
  switch (unit) {
    case 'g':
    case 'ml':
      return 50;
    case 'kg':
    case 'L':
      return 0.25;
    case 'pièces':
    case 'portions':
    case 'sachets':
    case 'c. à s.':
      return 1;
  }
}

export function daysUntil(isoDate?: string, referenceDate = new Date()): number | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const startOfRef = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const startOfTarget = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
  );
  return Math.round(
    (startOfTarget.getTime() - startOfRef.getTime()) / (1000 * 60 * 60 * 24),
  );
}
