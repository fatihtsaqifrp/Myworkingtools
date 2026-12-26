import { useEffect, useRef, useState } from 'react';

type Packet = { sheet: string; time: number; items: { number: number }[] };
type Queue = { packet: Packet; total: number; confirmed: number; log: string[]; stopped: boolean };

// Older bookmarks finish the whole job on a missing save receipt. Resume only
// when both the completed prefix and the exact Excel row match our packet.
function legacyTimeout(queue: Queue, message: string) {
  const match = message.match(
    /^(\d+) dari (\d+) draf terkonfirmasi\. Berhenti di baris (\d+)\. Penyimpanan belum terkonfirmasi\.(?: Periksa draf di iLogbook sebelum mengulang agar tidak ganda\.)?$/,
  );
  if (!match) return false;
  const [, done, total, row] = match.map(Number);
  const { items } = queue.packet;
  if (total !== items.length || items[done]?.number !== row) return false;
  queue.confirmed += done;
  queue.log.push('Baris ' + row + ' · Belum terkonfirmasi. Periksa draf di iLogbook sebelum mengulang.');
  queue.packet.items = items.slice(done + 1);
  return true;
}

export function useIlogbookLink(report: (text: string) => void) {
  const latest = useRef(report);
  latest.current = report;
  const queue = useRef<Queue | null>(null);
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const channel = useRef<BroadcastChannel | null>(null);
  const job = useRef('');
  function dispatch(port: BroadcastChannel, packet: Packet) {
    job.current = crypto.randomUUID();
    port.postMessage({ type: 'start', job: job.current, packet });
  }
  useEffect(() => {
    if (!window.BroadcastChannel) return;
    const discovery = new BroadcastChannel('fwt-ilogbook-links');
    let active = '';
    let last = 0;
    function disconnect() {
      channel.current?.close();
      channel.current = null;
      setStatus(
        job.current ? 'Koneksi terputus. Periksa draf terakhir di iLogbook sebelum melanjutkan.' : 'Koneksi ditutup.',
      );
      queue.current = null;
      job.current = active = '';
      setId('');
      setBusy(false);
    }
    discovery.onmessage = ({ data }) => {
      if (typeof data?.id !== 'string' || !data.id || (active && active !== data.id)) return;
      if (data.closed) {
        if (active) disconnect();
        return;
      }
      last = Date.now();
      if (!active) {
        active = data.id;
        setId(active);
        const port = new BroadcastChannel(active);
        channel.current = port;
        port.onmessage = ({ data }) => {
          if (!job.current || data.job !== job.current || !['progress', 'done', 'rejected'].includes(data.type)) return;
          const run = queue.current;
          if (!run || typeof data.message !== 'string') return;
          let message = data.message;
          if (data.type === 'done' && legacyTimeout(run, message)) {
            const next = run.packet.items[0];
            if (next && !run.stopped && Math.abs(Date.now() - run.packet.time) <= 600000) {
              setStatus(['Melanjutkan ke baris ' + next.number + '…', ...run.log].join('\n'));
              dispatch(port, run.packet);
              return;
            }
            message = next
              ? run.stopped
                ? 'Antrean dihentikan.'
                : 'Antrean kedaluwarsa. Lanjutkan dari baris ' + next.number + '.'
              : '';
          }
          if (run.log.length) {
            const success = message.match(
              /^(\d+) draf terkonfirmasi\. Periksa hasil di iLogbook\. Tidak ada pengiriman final\.$/,
            );
            if (
              data.type === 'done' &&
              (!run.packet.items.length || (success && Number(success[1]) === run.packet.items.length))
            ) {
              message = run.confirmed + run.packet.items.length + ' draf terkonfirmasi dari ' + run.total + ' baris.';
            }
            message = [message, ...run.log].join('\n');
          }
          setStatus(message);
          if (data.type === 'done') latest.current(run.packet.sheet + ' · ' + message);
          if (data.type === 'done' || data.type === 'rejected') {
            queue.current = null;
            job.current = '';
            setBusy(data.type === 'rejected');
          }
        };
      }
      setBusy(!!data.busy || !!job.current);
    };
    discovery.postMessage('discover');
    const timer = setInterval(() => {
      if (active && Date.now() - last > 95000) disconnect();
    }, 3000);
    return () => {
      clearInterval(timer);
      discovery.close();
      channel.current?.close();
    };
  }, []);

  function start(text: string, expected: string) {
    if (!channel.current || channel.current.name !== expected || job.current) throw Error('Periksa koneksi iLogbook.');
    const packet = JSON.parse(text);
    queue.current = { packet, total: packet.items.length, confirmed: 0, log: [], stopped: false };
    setStatus('Menunggu iLogbook…');
    setBusy(true);
    dispatch(channel.current, packet);
  }
  function stop() {
    if (queue.current) queue.current.stopped = true;
    if (job.current) channel.current?.postMessage({ type: 'stop', job: job.current });
  }
  function clearStatus() {
    if (!job.current) setStatus('');
  }
  return { id, busy, status, start, stop, clearStatus, report, running: !!job.current };
}
