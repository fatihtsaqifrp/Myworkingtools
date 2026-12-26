import { useEffect, useRef, useState } from 'react';

export function useIlogbookLink(report: (text: string) => void) {
  const latest = useRef(report);
  latest.current = report;
  const sheet = useRef('');
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const channel = useRef<BroadcastChannel | null>(null);
  const job = useRef('');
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
          setStatus(data.message);
          if (data.type === 'done') latest.current(sheet.current + ' · ' + data.message);
          if (data.type === 'done' || data.type === 'rejected') {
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
    sheet.current = packet.sheet;
    job.current = crypto.randomUUID();
    setStatus('Menunggu iLogbook…');
    setBusy(true);
    channel.current.postMessage({ type: 'start', job: job.current, packet });
  }
  function stop() {
    if (job.current) channel.current?.postMessage({ type: 'stop', job: job.current });
  }
  function clearStatus() {
    if (!job.current) setStatus('');
  }
  return { id, busy, status, start, stop, clearStatus, report, running: !!job.current };
}
