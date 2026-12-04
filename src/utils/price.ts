/** Angka Rupiah yang dipakai form: bulat, positif, dan masih aman di JavaScript. */
export function parsePositiveInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/**
 * Aturan harga yang dipakai bersama oleh Kelola Harga dan editor halaman.
 * Harga coret boleh kosong; bila diisi harus lebih besar dari harga jual.
 */
export function validatePricePair(priceRaw: string, compareRaw: string): string | null {
  if (parsePositiveInteger(priceRaw) === null) return 'Harga jual harus berupa angka bulat lebih dari 0.';
  if (compareRaw.trim() === '') return null;
  const compare = parsePositiveInteger(compareRaw);
  if (compare === null) return 'Harga coret harus berupa angka bulat lebih dari 0.';
  if (compare <= parsePositiveInteger(priceRaw)!) return 'Harga coret harus lebih besar dari harga jual.';
  return null;
}
