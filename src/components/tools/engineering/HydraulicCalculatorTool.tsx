import { useMemo, useState } from 'react';
import { NumericInput } from '../../common/NumericInput';

type HydraulicTab = 'cylinder' | 'pipe' | 'accumulator' | 'press';

function Field({ label, value, onChange, unit, min = 0, max, step = 1 }: { label: string; value: number; onChange: (value: number) => void; unit: string; min?: number; max?: number; step?: number }) {
  return <label className="block text-xs font-medium text-slate-600">{label}<div className="mt-1 flex items-center gap-2"><NumericInput min={min} max={max} step={step} value={value} onValueChange={(next) => onChange(Math.max(min, next))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/><span className="w-14 shrink-0 text-xs text-slate-400">{unit}</span></div></label>;
}

function Result({ label, value, unit, good }: { label: string; value: string; unit?: string; good?: boolean }) {
  return <div className={`rounded-xl border p-3 ${good === undefined ? 'border-slate-200 bg-slate-50' : good ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-semibold text-slate-900">{value} <span className="text-xs font-normal text-slate-500">{unit}</span></p></div>;
}

function ForceChart({ pressure, bore, rod }: { pressure: number; bore: number; rod: number }) {
  const width = 760;
  const height = 240;
  const left = 52;
  const top = 16;
  const bottom = 34;
  const maxForce = Math.max(1, (pressure * 1e5 * Math.PI * (bore / 1000) ** 2 / 4) / 1000);
  const x = (value: number) => left + value / Math.max(pressure, 1) * (width - left - 18);
  const y = (value: number) => top + (height - top - bottom) * (1 - value / maxForce);
  const extension = (pressure * 1e5 * Math.PI * (bore / 1000) ** 2 / 4) / 1000;
  const retraction = (pressure * 1e5 * Math.PI * ((bore / 1000) ** 2 - (rod / 1000) ** 2) / 4) / 1000;
  const steps = Array.from({ length: 21 }, (_, index) => pressure * index / 20);
  const extendPath = steps.map((value, index) => `${index ? 'L' : 'M'} ${x(value)} ${y(extension * value / Math.max(pressure, 1))}`).join(' ');
  const retractPath = steps.map((value, index) => `${index ? 'L' : 'M'} ${x(value)} ${y(retraction * value / Math.max(pressure, 1))}`).join(' ');
  return <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full" role="img" aria-label="Grafik gaya silinder terhadap tekanan">
    {[0, .25, .5, .75, 1].map((step) => <g key={step}><line x1={left} y1={top + step * (height - top - bottom)} x2={width - 18} y2={top + step * (height - top - bottom)} stroke="#e2e8f0"/><text x={left - 8} y={top + step * (height - top - bottom) + 4} textAnchor="end" fontSize="10" fill="#64748b">{(maxForce * (1 - step)).toFixed(0)}</text></g>)}
    <path d={extendPath} fill="none" stroke="#2563eb" strokeWidth="3"/><path d={retractPath} fill="none" stroke="#f97316" strokeWidth="3"/>
    <text x={left} y={height - 8} fontSize="10" fill="#64748b">0 bar</text><text x={width - 18} y={height - 8} textAnchor="end" fontSize="10" fill="#64748b">{pressure} bar</text>
    <text x={left + 8} y={top + 14} fontSize="11" fill="#2563eb">Dorong</text><text x={left + 75} y={top + 14} fontSize="11" fill="#f97316">Tarik</text>
  </svg>;
}

export function HydraulicCalculatorTool() {
  const [tab, setTab] = useState<HydraulicTab>('cylinder');
  const [pressure, setPressure] = useState(180);
  const [bore, setBore] = useState(80);
  const [rod, setRod] = useState(35);
  const [flow, setFlow] = useState(30);
  const [stroke, setStroke] = useState(700);
  const [efficiency, setEfficiency] = useState(90);
  const [outerDiameter, setOuterDiameter] = useState(42.7);
  const [wallThickness, setWallThickness] = useState(3.6);
  const [materialStrength, setMaterialStrength] = useState(380);
  const [safetyFactor, setSafetyFactor] = useState(6);
  const [requiredPressure, setRequiredPressure] = useState(120);
  const [accumulatorPressure, setAccumulatorPressure] = useState(180);
  const [prechargeRatio, setPrechargeRatio] = useState(75);
  const [minPressure, setMinPressure] = useState(150);
  const [gasVolume, setGasVolume] = useState(1600);
  const [polytropic, setPolytropic] = useState(1.41);
  const [accumulatorEfficiency, setAccumulatorEfficiency] = useState(90);
  const [cylinderCount, setCylinderCount] = useState(3);
  const [accumulatorBore, setAccumulatorBore] = useState(180);
  const [accumulatorStroke, setAccumulatorStroke] = useState(2500);
  const [cylinderSpeed, setCylinderSpeed] = useState(120);
  const [pumpFlow, setPumpFlow] = useState(150);
  const [pumpCount, setPumpCount] = useState(2);
  const [pressForce, setPressForce] = useState(81000);
  const [pressForceLimit, setPressForceLimit] = useState(50000);
  const [pressBore, setPressBore] = useState(70);
  const [pressRod, setPressRod] = useState(40);
  const [pressStroke, setPressStroke] = useState(700);
  const [pressMaxPressure, setPressMaxPressure] = useState(250);
  const [cycleTime, setCycleTime] = useState(10);
  const [pumpDisplacement, setPumpDisplacement] = useState(12);
  const [rpm, setRpm] = useState(1500);
  const [pressEfficiency, setPressEfficiency] = useState(93);
  const [motorEfficiency, setMotorEfficiency] = useState(95);

  const results = useMemo(() => {
    const pistonArea = Math.PI * (bore / 1000) ** 2 / 4;
    const rodArea = Math.PI * (rod / 1000) ** 2 / 4;
    const annularArea = Math.max(pistonArea - rodArea, 0.000001);
    const pressurePa = pressure * 100000;
    const flowM3s = flow / 60000;
    const extendForce = pressurePa * pistonArea / 1000;
    const retractForce = pressurePa * annularArea / 1000;
    const extendSpeed = flowM3s / pistonArea * 1000;
    const retractSpeed = flowM3s / annularArea * 1000;
    const maxPressurePipe = outerDiameter > wallThickness * 2
      ? 20 * wallThickness * materialStrength / ((outerDiameter - 2 * wallThickness) * Math.max(safetyFactor, 0.01))
      : 0;
    const requiredThickness = requiredPressure * safetyFactor * outerDiameter / (20 * materialStrength + 2 * requiredPressure * safetyFactor);
    const precharge = accumulatorPressure * prechargeRatio / 100;
    const usableAccumulator = minPressure > precharge && accumulatorPressure > minPressure
      ? gasVolume * accumulatorEfficiency / 100 * precharge * ((accumulatorPressure / minPressure) ** (1 / polytropic) - 1) / (minPressure * (accumulatorPressure / minPressure) ** (1 / polytropic))
      : 0;
    const cylinderAreaMm2 = Math.PI * accumulatorBore ** 2 / 4;
    const demandLps = cylinderSpeed * cylinderAreaMm2 * cylinderCount / 1_000_000;
    const supplyLps = pumpFlow * pumpCount / 60;
    const sequenceTime = accumulatorStroke / Math.max(cylinderSpeed, 0.001);
    const requiredAccumulator = Math.max(0, (demandLps - supplyLps) * sequenceTime);
    const pressArea = Math.PI * (pressBore / 1000) ** 2 / 4;
    const pressAnnularArea = Math.max(pressArea - Math.PI * (pressRod / 1000) ** 2 / 4, 0.000001);
    const pressPressure = pressForce / Math.max(pressArea, 1e-9) / 100000;
    const pressVolume = pressArea * pressStroke / 1000;
    const pressFlow = pressVolume / Math.max(cycleTime, .001) * 60000;
    const availableFlow = pumpDisplacement * rpm / 1000;
    const hydraulicPower = pressPressure * pressFlow / 600;
    const requiredMotorPower = hydraulicPower / Math.max(pressEfficiency / 100 * motorEfficiency / 100, 0.01);
    return { pistonArea, rodArea, annularArea, extendForce, retractForce, extendSpeed, retractSpeed, extendTime: stroke / Math.max(extendSpeed, .001), retractTime: stroke / Math.max(retractSpeed, .001), power: pressure * flow / 600 / Math.max(efficiency / 100, 0.01), maxPressurePipe, requiredThickness, precharge, usableAccumulator, demandLps, supplyLps, sequenceTime, requiredAccumulator, accumulatorOk: usableAccumulator >= requiredAccumulator, pressPressure, pressFlow, availableFlow, hydraulicPower, requiredMotorPower, motorHp: requiredMotorPower * 1.34102, pressExtendForce: pressMaxPressure * 1e5 * pressArea / 1000, pressRetractForce: pressMaxPressure * 1e5 * pressAnnularArea / 1000 };
  }, [pressure, bore, rod, flow, stroke, efficiency, outerDiameter, wallThickness, materialStrength, safetyFactor, requiredPressure, accumulatorPressure, prechargeRatio, minPressure, gasVolume, polytropic, accumulatorEfficiency, cylinderCount, accumulatorBore, accumulatorStroke, cylinderSpeed, pumpFlow, pumpCount, pressForce, pressForceLimit, pressBore, pressRod, pressStroke, pressMaxPressure, cycleTime, pumpDisplacement, rpm, pressEfficiency, motorEfficiency]);

  const tabs: { id: HydraulicTab; title: string }[] = [
    { id: 'cylinder', title: 'Silinder' }, { id: 'pipe', title: 'Pipa' }, { id: 'accumulator', title: 'Akumulator' }, { id: 'press', title: 'Mesin press' },
  ];
  const reset = () => { setPressure(180); setBore(80); setRod(35); setFlow(30); setStroke(700); setEfficiency(90); };

  return <section className="mx-auto max-w-6xl space-y-5">
    <header><h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Kalkulator Hidrolik</h1><p className="mt-1 text-sm text-gray-500">Ubah ukuran dan tekanan untuk melihat gaya, kecepatan, kebutuhan oli, serta hasilnya di grafik.</p></header>
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <nav className="flex gap-1 overflow-x-auto border-b bg-slate-50 p-2">{tabs.map((item) => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium ${tab === item.id ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:bg-white'}`}>{item.title}</button>)}</nav>
      <div className="space-y-5 p-4 sm:p-6">
        {tab === 'cylinder' && <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Field label="Tekanan kerja" value={pressure} onChange={setPressure} unit="bar" max={700} step={5}/><Field label="Diameter piston" value={bore} onChange={setBore} unit="mm" min={1} max={500} step={5}/><Field label="Diameter batang" value={rod} onChange={(value) => setRod(Math.min(value, Math.max(0, bore - 1)))} unit="mm" max={Math.max(0, bore - 1)} step={5}/><Field label="Debit pompa" value={flow} onChange={setFlow} unit="L/min" max={1000} step={5}/><Field label="Panjang langkah" value={stroke} onChange={setStroke} unit="mm" max={10000} step={50}/><Field label="Efisiensi" value={efficiency} onChange={setEfficiency} unit="%" min={1} max={100}/></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Result label="Gaya dorong" value={results.extendForce.toFixed(1)} unit="kN"/><Result label="Gaya tarik" value={results.retractForce.toFixed(1)} unit="kN"/><Result label="Waktu maju / mundur" value={`${results.extendTime.toFixed(1)} / ${results.retractTime.toFixed(1)}`} unit="detik"/><Result label="Daya pompa" value={results.power.toFixed(2)} unit="kW"/></div>
          <section className="rounded-xl border border-slate-200 p-3"><div className="mb-1"><h2 className="text-sm font-semibold text-slate-800">Perubahan gaya saat tekanan naik</h2><p className="text-xs text-slate-500">Garis biru: dorong · oranye: tarik · sumbu bawah: tekanan · sumbu samping: gaya kN</p></div><ForceChart pressure={pressure} bore={bore} rod={Math.min(rod, bore - 0.1)}/></section>
          <button type="button" onClick={reset} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Kembali ke contoh awal</button>
        </>}

        {tab === 'pipe' && <><p className="text-sm text-slate-600">Periksa apakah ketebalan pipa cukup untuk tekanan kerja, atau cari ketebalan minimum yang dibutuhkan.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Field label="Diameter luar" value={outerDiameter} onChange={setOuterDiameter} unit="mm" step={.1}/><Field label="Ketebalan dinding" value={wallThickness} onChange={setWallThickness} unit="mm" step={.1}/><Field label="Kekuatan bahan" value={materialStrength} onChange={setMaterialStrength} unit="MPa" step={10}/><Field label="Faktor keamanan" value={safetyFactor} onChange={setSafetyFactor} unit="kali" min={1} max={12} step={.5}/><Field label="Tekanan yang dibutuhkan" value={requiredPressure} onChange={setRequiredPressure} unit="bar" step={10}/></div><div className="grid gap-3 sm:grid-cols-3"><Result label="Tekanan maksimum perkiraan" value={results.maxPressurePipe.toFixed(1)} unit="bar" good={results.maxPressurePipe >= requiredPressure}/><Result label="Ketebalan minimum" value={results.requiredThickness.toFixed(2)} unit="mm"/><Result label="Pemeriksaan" value={results.maxPressurePipe >= requiredPressure ? 'Cukup' : 'Perlu diperiksa'} good={results.maxPressurePipe >= requiredPressure}/></div><p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Ini mengikuti rumus perkiraan pada workbook. Periksa standar material, sambungan, korosi, jenis jalur, dan ketentuan desain sebelum dipakai untuk menentukan komponen nyata.</p></>}

        {tab === 'accumulator' && <><p className="text-sm text-slate-600">Bandingkan oli yang bisa disuplai akumulator dengan kebutuhan beberapa silinder.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Field label="Tekanan sistem" value={accumulatorPressure} onChange={setAccumulatorPressure} unit="bar" step={10}/><Field label="Pre-charge" value={prechargeRatio} onChange={setPrechargeRatio} unit="%" min={1} max={95}/><Field label="Tekanan minimum" value={minPressure} onChange={setMinPressure} unit="bar" step={10}/><Field label="Volume tabung" value={gasVolume} onChange={setGasVolume} unit="L" step={10}/><Field label="Efisiensi" value={accumulatorEfficiency} onChange={setAccumulatorEfficiency} unit="%" min={1} max={100}/><Field label="Jumlah silinder" value={cylinderCount} onChange={setCylinderCount} unit="buah" min={1}/><Field label="Diameter piston" value={accumulatorBore} onChange={setAccumulatorBore} unit="mm" step={10}/><Field label="Kecepatan silinder" value={cylinderSpeed} onChange={setCylinderSpeed} unit="mm/s" step={10}/><Field label="Langkah silinder" value={accumulatorStroke} onChange={setAccumulatorStroke} unit="mm" step={50}/><Field label="Debit tiap pompa" value={pumpFlow} onChange={setPumpFlow} unit="L/min" step={10}/><Field label="Jumlah pompa" value={pumpCount} onChange={setPumpCount} unit="buah" min={1}/><Field label="Eksponen gas" value={polytropic} onChange={setPolytropic} unit="n" min={1} max={1.6} step={.01}/></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Result label="Tekanan pre-charge" value={results.precharge.toFixed(1)} unit="bar"/><Result label="Kebutuhan silinder" value={results.demandLps.toFixed(2)} unit="L/s"/><Result label="Oli tersedia dari pompa" value={results.supplyLps.toFixed(2)} unit="L/s"/><Result label="Oli dapat disuplai akumulator" value={results.usableAccumulator.toFixed(1)} unit="L"/><Result label="Kekurangan suplai selama langkah" value={results.requiredAccumulator.toFixed(1)} unit="L"/><Result label="Hasil pemeriksaan" value={results.accumulatorOk ? 'Kapasitas cukup' : 'Kapasitas kurang'} good={results.accumulatorOk}/></div></>}

        {tab === 'press' && <><p className="text-sm text-slate-600">Perkirakan tekanan, debit pompa, dan daya untuk mencapai gaya tekan dalam waktu yang dipilih.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Field label="Gaya tekan hasil hitung" value={pressForce} onChange={setPressForce} unit="N" step={1000}/><Field label="Batas gaya mesin" value={pressForceLimit} onChange={setPressForceLimit} unit="N" step={1000}/><Field label="Batas tekanan sistem" value={pressMaxPressure} onChange={setPressMaxPressure} unit="bar" step={10}/><Field label="Diameter piston" value={pressBore} onChange={setPressBore} unit="mm" step={5}/><Field label="Diameter batang" value={pressRod} onChange={(value) => setPressRod(Math.min(value, Math.max(0, pressBore - 1)))} unit="mm" max={Math.max(0, pressBore - 1)} step={5}/><Field label="Panjang langkah" value={pressStroke} onChange={setPressStroke} unit="mm" step={50}/><Field label="Waktu maju" value={cycleTime} onChange={setCycleTime} unit="detik" min={.1} step={1}/><Field label="Isi pompa per putaran" value={pumpDisplacement} onChange={setPumpDisplacement} unit="cc/rev" step={1}/><Field label="Putaran motor" value={rpm} onChange={setRpm} unit="RPM" step={100}/><Field label="Efisiensi hidrolik" value={pressEfficiency} onChange={setPressEfficiency} unit="%" min={1} max={100}/><Field label="Efisiensi motor" value={motorEfficiency} onChange={setMotorEfficiency} unit="%" min={1} max={100}/></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Result label="Tekanan yang dibutuhkan" value={results.pressPressure.toFixed(1)} unit="bar"/><Result label="Gaya dorong pada tekanan maksimum" value={results.pressExtendForce.toFixed(1)} unit="kN"/><Result label="Gaya tarik pada tekanan maksimum" value={results.pressRetractForce.toFixed(1)} unit="kN"/><Result label="Kapasitas gaya" value={results.pressExtendForce * 1000 >= pressForce ? 'Cukup' : 'Kurang'} good={results.pressExtendForce * 1000 >= pressForce}/><Result label="Debit untuk waktu ini" value={results.pressFlow.toFixed(1)} unit="L/min"/><Result label="Debit pompa pilihan" value={results.availableFlow.toFixed(1)} unit="L/min" good={results.availableFlow >= results.pressFlow}/><Result label="Daya motor perkiraan" value={results.motorHp.toFixed(2)} unit="HP"/><Result label="Daya hidrolik" value={results.hydraulicPower.toFixed(2)} unit="kW"/><Result label="Batas gaya dari workbook" value={pressForce <= pressForceLimit ? 'Di bawah batas' : 'Melebihi batas'} good={pressForce <= pressForceLimit}/><Result label="Kecukupan pompa" value={results.availableFlow >= results.pressFlow ? 'Debit cukup' : 'Debit kurang'} good={results.availableFlow >= results.pressFlow}/></div></>}
      </div>
    </div>
  </section>;
}
