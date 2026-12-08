export interface LabUnitDefinition { id: string; label: string; toBase: number; source: string }
export interface LabAnalyteDefinition { id: string; name: string; units: LabUnitDefinition[]; conversion?: string }
export function convertLabValue(value: number, analyte: LabAnalyteDefinition, fromUnit: string, toUnit: string): number;
