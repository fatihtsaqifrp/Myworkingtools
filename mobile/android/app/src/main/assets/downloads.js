(() => {
  let exporting = false;
  async function save(url, name) {
    if (exporting) return;
    exporting = true;
    try {
      const response = await fetch(url);
      const reader = response.body.getReader();
      FileExport.postMessage(JSON.stringify({ name }));
      let size = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 128 * 1024 * 1024) {
          await reader.cancel();
          throw new Error('File too large');
        }
        for (let offset = 0; offset < value.length; offset += 32768) {
          const part = value.subarray(offset, offset + 32768);
          FileExport.postMessage('+' + btoa(String.fromCharCode(...part)));
        }
      }
      FileExport.postMessage('!');
    } catch {
      FileExport.postMessage('?');
    } finally {
      exporting = false;
    }
  }
  window.saveWorkingToolsFile = save;
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[download]');
    if (!link || !['blob:', 'data:'].includes(link.protocol)) return;
    event.preventDefault();
    void save(link.href, link.download || 'WorkingTools');
  }, true);
})();
