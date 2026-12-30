import { useEffect, useRef, useState } from 'react';
import { Bell, Check, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { elapsedMs, formatDuration, remainingMs, validateDuration } from '../../utils/timer-stopwatch.mjs';

type Mode = 'timer' | 'stopwatch';
function playAlert(context: AudioContext | null) { if (!context || context.state !== 'running') return; const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.type = 'sine'; oscillator.frequency.value = 880; gain.gain.setValueAtTime(0.15, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.6); oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.6); }

export function TimerStopwatchTool() {
  const { language } = useLanguage(); const en = language === 'en';
  const [mode, setMode] = useState<Mode>('timer'); const [minutes, setMinutes] = useState('5'); const [seconds, setSeconds] = useState('0'); const [deadline, setDeadline] = useState<number | null>(null); const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false); const [timerStarted, setTimerStarted] = useState(false); const [stopwatchStart, setStopwatchStart] = useState<number | null>(null); const [stopwatchPaused, setStopwatchPaused] = useState(0); const [stopwatchValue, setStopwatchValue] = useState(0); const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState(''); const [permission, setPermission] = useState(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const audioRef = useRef<AudioContext | null>(null); const finishedRef = useRef(false);
  const text = en ? { title: 'Timer & Stopwatch', steps: 'Choose a timer or stopwatch. The display uses timestamps so background tabs do not accumulate drift.', timer: 'Countdown timer', stopwatch: 'Stopwatch', minutes: 'Minutes', seconds: 'Seconds', start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset', allow: 'Allow browser notifications', granted: 'Browser notifications are allowed.', denied: 'Notifications were blocked by the browser.', unsupported: 'This browser does not support notifications.', permissionDefault: 'Optional: allow a browser notification when the timer ends.', invalid: 'Choose a duration between 1 second and 24 hours.', finished: 'Time is up.', local: 'Timer, sound, and stopwatch run on this device. No data is saved or sent.', paused: 'Paused', running: 'Running', idle: 'Ready' }
    : { title: 'Timer & Stopwatch', steps: 'Pilih timer atau stopwatch. Tampilan memakai timestamp agar tab di latar tidak membuat hitungan meleset.', timer: 'Timer hitung mundur', stopwatch: 'Stopwatch', minutes: 'Menit', seconds: 'Detik', start: 'Mulai', pause: 'Jeda', resume: 'Lanjutkan', reset: 'Reset', allow: 'Izinkan notifikasi browser', granted: 'Notifikasi browser sudah diizinkan.', denied: 'Notifikasi ditolak oleh browser.', unsupported: 'Browser ini tidak mendukung notifikasi.', permissionDefault: 'Opsional: izinkan notifikasi saat timer selesai.', invalid: 'Pilih durasi antara 1 detik dan 24 jam.', finished: 'Waktu habis.', local: 'Timer, bunyi, dan stopwatch berjalan di perangkat ini. Data tidak disimpan atau dikirim.', paused: 'Dijeda', running: 'Berjalan', idle: 'Siap' };
  useEffect(() => { if (!running) return; const id = window.setInterval(() => setNow(Date.now()), 200); return () => window.clearInterval(id); }, [running]);
  useEffect(() => {
    if (mode === 'timer' && running && deadline !== null) {
      const next = remainingMs(deadline, now); setRemaining(next);
      if (next === 0 && !finishedRef.current) {
        finishedRef.current = true; setRunning(false); setNotice(text.finished); playAlert(audioRef.current);
        if (permission === 'granted') new Notification(text.title, { body: text.finished });
      }
    } else if (mode === 'stopwatch' && running && stopwatchStart !== null) setStopwatchValue(elapsedMs(stopwatchStart, stopwatchPaused, now));
  }, [now, mode, running, deadline, stopwatchStart, stopwatchPaused, permission, text.finished, text.title]);
  const ensureAudio = () => { if (!audioRef.current && typeof AudioContext !== 'undefined') audioRef.current = new AudioContext(); if (audioRef.current?.state === 'suspended') void audioRef.current.resume(); };
  const start = () => {
    ensureAudio(); setNotice('');
    if (mode === 'timer') {
      const current = Date.now(); setNow(current);
      if (timerStarted && remaining > 0) { finishedRef.current = false; setDeadline(current + remaining); setRunning(true); return; }
      const mins = Number(minutes); const secs = Number(seconds);
      if (!validateDuration(mins, secs)) { setNotice(text.invalid); return; }
      const duration = mins * 60_000 + secs * 1000; finishedRef.current = false; setTimerStarted(true); setRemaining(duration); setDeadline(current + duration); setRunning(true);
    } else {
      const startAt = Date.now(); setNow(startAt); setStopwatchStart(startAt); if (stopwatchValue === 0) setStopwatchPaused(0); setRunning(true);
    }
  };
  const pause = () => { const current = Date.now(); setNow(current); if (mode === 'timer' && deadline !== null) { const next = remainingMs(deadline, current); setRemaining(next); setDeadline(null); } else if (mode === 'stopwatch' && stopwatchStart !== null) { const elapsed = elapsedMs(stopwatchStart, stopwatchPaused, current); setStopwatchValue(elapsed); setStopwatchPaused(elapsed); setStopwatchStart(null); } setRunning(false); }
  const reset = () => { setNow(Date.now()); setRunning(false); setDeadline(null); setTimerStarted(false); setRemaining(0); setStopwatchStart(null); setStopwatchPaused(0); setStopwatchValue(0); finishedRef.current = false; setNotice(''); };
  const requestPermission = async () => { if (typeof Notification === 'undefined') { setPermission('unsupported'); return; } const result = await Notification.requestPermission(); setPermission(result); };
  const display = mode === 'timer' ? formatDuration(running && deadline !== null ? remainingMs(deadline, now) : remaining) : formatDuration(running && stopwatchStart !== null ? elapsedMs(stopwatchStart, stopwatchPaused, now) : stopwatchValue);
  const stateLabel = running ? text.running : mode === 'timer' && finishedRef.current ? text.finished : timerStarted || mode === 'stopwatch' && stopwatchStart === null && stopwatchValue > 0 ? text.paused : text.idle;
  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center gap-3"><Timer size={28} className="text-blue-700"/><div><h1 className="text-2xl font-bold text-slate-900">{text.title}</h1><p className="mt-1 text-sm text-slate-600">{text.steps}</p></div></div><p className="mt-4 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">{text.local}</p></header>
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm sm:p-7"><div className="flex flex-wrap justify-center gap-2"><button type="button" role="tab" aria-selected={mode==='timer'} onClick={() => { pause(); reset(); setMode('timer'); }} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${mode==='timer'?'border-blue-700 bg-blue-700 text-white':'border-slate-300 text-slate-700'}`}>{text.timer}</button><button type="button" role="tab" aria-selected={mode==='stopwatch'} onClick={() => { pause(); reset(); setMode('stopwatch'); }} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${mode==='stopwatch'?'border-blue-700 bg-blue-700 text-white':'border-slate-300 text-slate-700'}`}>{text.stopwatch}</button></div>
      {mode==='timer' && <div onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.repeat && !event.nativeEvent.isComposing && !running) {
          event.preventDefault();
          start();
        }
      }} className="mx-auto grid max-w-md grid-cols-2 gap-3 text-left"><label className="text-sm font-medium text-slate-700">{text.minutes}<input aria-label={text.minutes} type="number" min="0" max="1440" value={minutes} disabled={running} onChange={(e) => setMinutes(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-100"/></label><label className="text-sm font-medium text-slate-700">{text.seconds}<input aria-label={text.seconds} type="number" min="0" max="59" value={seconds} disabled={running} onChange={(e) => setSeconds(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-100"/></label></div>}
      <div role="timer" aria-label={stateLabel} className="font-mono text-5xl font-bold tabular-nums text-slate-900 sm:text-7xl">{display}</div><p className="text-sm text-slate-500" role="status">{stateLabel}</p><div className="flex flex-wrap justify-center gap-2">{running ? <button type="button" onClick={pause} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white"><Pause size={16}/>{text.pause}</button> : <button type="button" onClick={start} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white"><Play size={16}/>{mode==='timer' ? (timerStarted && remaining>0 ? text.resume : text.start) : (stopwatchValue>0 ? text.resume : text.start)}</button>}<button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"><RotateCcw size={16}/>{text.reset}</button></div>
      <div className="border-t border-slate-100 pt-4 text-left"><button type="button" disabled={permission==='granted'||permission==='denied'||permission==='unsupported'} onClick={() => void requestPermission()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-60"><Bell size={14}/>{permission==='granted'?<Check size={14}/>:null}{permission==='default'?text.allow:permission==='granted'?text.granted:permission==='denied'?text.denied:text.unsupported}</button>{permission==='default' && <p className="mt-2 text-xs text-slate-500">{text.permissionDefault}</p>}</div>{notice && <p role="status" className="text-sm font-medium text-slate-700">{notice}</p>}</section>
  </section>;
}
