// Only this small window keeps a cross-origin opener. Use a private port so
// navigating the portal severs the connection to the original document.
(() => {
  const portal = 'https://internsip-logbook.kemkes.go.id';
  const status = document.querySelector('p');
  if (!window.opener) return;
  const id = crypto.randomUUID();
  const discovery = new BroadcastChannel('fwt-ilogbook-links');
  const channel = new BroadcastChannel(id);
  const { port1, port2 } = new MessageChannel();
  let last = Date.now();
  let ready = false;
  let job = null;
  function announce() {
    if (ready) discovery.postMessage({ id, busy: !!job });
  }
  function end() {
    discovery.postMessage({ id, closed: true });
    port1.postMessage({ type: 'stop' });
    window.close();
  }
  window.addEventListener('pagehide', () => {
    discovery.postMessage({ id, closed: true });
    port1.postMessage({ type: 'stop' });
  });
  discovery.onmessage = ({ data }) => {
    if (data === 'discover') announce();
  };
  port1.onmessage = ({ data }) => {
    last = Date.now();
    if (data.type === 'closed') return end();
    if (data.type === 'ready') {
      ready = true;
      status.textContent =
        'Terhubung · ' + id.slice(0, 6) + '. Kembali ke Fatih Working Tools. Biarkan jendela ini dan tab iLogbook terbuka.';
      announce();
    }
    if (job && data.job === job && ['progress', 'done'].includes(data.type)) {
      channel.postMessage(data);
      if (data.type === 'done') {
        job = null;
        announce();
      }
    }
  };
  channel.onmessage = ({ data }) => {
    if (!ready || !data.job) return;
    if (data.type === 'start' && !job) {
      job = data.job;
      announce();
      port1.postMessage(data);
    } else if (data.type === 'start') {
      channel.postMessage({
        type: 'rejected',
        job: data.job,
        message: 'Antrean lain masih berjalan. Tunggu hingga selesai.',
      });
    } else if (data.type === 'stop' && job === data.job) port1.postMessage(data);
  };
  window.opener.postMessage('fwt-connect-1', portal, [port2]);
  document.querySelector('button').onclick = end;
  setInterval(() => {
    if (window.opener?.closed || Date.now() - last > 90000) return end();
    port1.postMessage({ type: 'ping' });
    announce();
  }, 2500);
})();
