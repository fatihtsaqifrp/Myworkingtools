export function convertLabValue(value, analyte, fromUnit, toUnit) {
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000) throw new RangeError('Nilai harus antara 0 dan 1.000.000.');
  if (analyte.conversion === 'hba1c') {
    if (fromUnit === 'ngsp' && toUnit === 'ifcc') return (value - 2.15) * 10.929;
    if (fromUnit === 'ifcc' && toUnit === 'ngsp') return value / 10.929 + 2.15;
    return value;
  }
  const from = analyte.units.find((unit) => unit.id === fromUnit);
  const to = analyte.units.find((unit) => unit.id === toUnit);
  if (!from || !to) throw new RangeError('Satuan tidak dikenal.');
  return value * from.toBase / to.toBase;
}
