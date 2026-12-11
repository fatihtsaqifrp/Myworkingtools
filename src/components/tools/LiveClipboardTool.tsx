import { useEffect, useRef, useState } from 'react';
import { compressClipImage, createClipKey, importClipKey, openClip, sealClip, type ClipContent } from '../../utils/live-clipboard';
import { enterRoom, exitRoom, inviteCode, inviteUrl, postEvent, useRoomStream, type Membership } from '../../utils/live-room';
import { LiveInvite, LivePanel, useLiveError, useLiveLabels } from './live/ui';

type Item = ClipContent & { id: string; sent: boolean; time: number };
function keyFromHash() {
  return new URLSearchParams(location.hash.slice(1)).get('key') ?? '';
}

export default function LiveClipboardTool() {
  const t = useLiveLabels();
  const errorLabel = useLiveError();
  const [code, setCode] = useState(() => inviteCode('clipboard'));
  const [room, setRoom] = useState<Membership | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState('');
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const key = useRef<CryptoKey | null>(null);
  const current = useRef<Membership | null>(null);
  const sending = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      current.current = null;
      key.current = null;
    };
  }, []);

  function add(content: ClipContent, sent: boolean, time = Date.now()) {
    const id = crypto.randomUUID();
    setItems(items => [...items, { ...content, id, sent, time }].sort((a, b) => b.time - a.time).slice(0, 15));
  }

  function reset() {
    current.current = null;
    key.current = null;
    setRoom(null);
    setCode('');
    setItems([]);
    setText('');
    setManual(false);
    if (location.hash.startsWith('#key=') || inviteCode('clipboard')) history.replaceState(history.state, '', '/');
  }

  const { presence, connected } = useRoomStream(room, event => {
    const session = current.current;
    if (session && key.current) {
      void openClip(key.current, session.roomCode, event.payload).then(item => {
        if (item && current.current === session) add(item, false, event.at);
      });
    }
  }, () => {
    reset();
    setNotice(t('Sesi ditutup atau kedaluwarsa.', 'The session was closed or expired.'));
  });

  async function join(create: boolean) {
    setBusy(true);
    setNotice('');
    try {
      if (!crypto.subtle) throw new Error('secure');
      const secret = create ? createClipKey() : keyFromHash();
      const { key: imported, proof } = await importClipKey(secret);
      const membership = await enterRoom('clipboard', create ? '' : code.trim().toUpperCase(), { proof });
      if (!mounted.current) {
        void exitRoom(membership, create).catch(() => {});
        return;
      }
      key.current = imported;
      current.current = membership;
      history.replaceState(history.state, '', inviteUrl('clipboard', membership.roomCode, 'key=' + secret));
      setRoom(membership);
    } catch (error) {
      setNotice(error instanceof Error && error.message === 'secure' ? t('Buka situs melalui HTTPS untuk memakai enkripsi.', 'Open the site over HTTPS to use encryption.') : errorLabel(error));
    } finally {
      setBusy(false);
    }
  }

  async function send(content: () => Promise<ClipContent>) {
    if (!room || !key.current || !connected || sending.current) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    try {
      const encryptionKey = key.current;
      const item = await content();
      if (current.current !== room || !item.value) return;
      await postEvent(room, await sealClip(encryptionKey, room.roomCode, item));
      if (current.current === room) add(item, true);
    } catch (error) {
      if (current.current === room) setNotice(error instanceof Error && error.message === 'image' ? t('Pilih gambar maksimal 25 MB.', 'Choose an image up to 25 MB.') : errorLabel(error));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const latestSend = useRef(send);
  latestSend.current = send;
  useEffect(() => {
    if (!room || !connected) return;
    function paste(event: ClipboardEvent) {
      const file = [...(event.clipboardData?.files ?? [])].find(file => file.type.startsWith('image/'));
      if (!file || sending.current) return;
      event.preventDefault();
      void latestSend.current(() => compressClipImage(file));
    }
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [room, connected]);

  async function close() {
    if (!room) return;
    setBusy(true);
    try {
      await exitRoom(room, true);
      reset();
      setNotice(t('Sesi ditutup dan riwayat dihapus.', 'The session was closed and its history cleared.'));
    } catch (error) {
      if (error instanceof Error && error.message === 'missing') reset();
      else setNotice(errorLabel(error));
    } finally {
      setBusy(false);
    }
  }

  return <LivePanel title="Universal Clipboard & Live Drop" description={t('Kirim teks dan gambar antarperangkat dengan enkripsi ujung ke ujung.', 'Send text and images across devices with end-to-end encryption.')}>
    {notice && <p role="status" className="live-box">{notice}</p>}
    {!room ? <div className="grid gap-4 md:grid-cols-2">
      <div className="live-box space-y-3">
        <h2 className="font-semibold">{t('Bagikan clipboard', 'Share your clipboard')}</h2>
        <button className="live-button primary" disabled={busy} onClick={() => void join(true)}>{t('Buat sesi baru', 'Create a session')}</button>
      </div>
      <form className="live-box space-y-3" onSubmit={event => { event.preventDefault(); void join(false); }}>
        <h2 className="font-semibold">{t('Gabung dengan PIN', 'Join with a PIN')}</h2>
        <label className="block">{t('PIN sesi', 'Session PIN')}<input required className="live-input uppercase" value={code} maxLength={6} pattern="[A-HJ-NP-Za-hj-np-z2-9]{6}" onChange={event => setCode(event.target.value)} /></label>
        <label className="block">{t('Kunci dari link undangan setelah #key=', 'Invitation key after #key=')}
          <input aria-label={t('Kunci undangan', 'Invitation key')} type="password" required autoComplete="off" className="live-input" defaultValue={keyFromHash()} onChange={event => {
            const url = new URL(location.href);
            url.hash = event.target.value ? 'key=' + event.target.value.trim() : '';
            history.replaceState(history.state, '', url);
          }} />
        </label>
        <button className="live-button" disabled={busy}>{t('Gabung sesi', 'Join session')}</button>
      </form>
    </div> : <div className="space-y-4">
      <LiveInvite code={room.roomCode} url={inviteUrl('clipboard', room.roomCode, location.hash)} />
      <div className="live-box space-y-3">
        <p role="status">{connected ? t('Terhubung · Enkripsi ujung ke ujung', 'Connected · End-to-end encrypted') : t('Menghubungkan…', 'Connecting…')}{presence && ' · ' + presence.players.filter(player => player.connected).length}</p>
        <div className="flex flex-wrap gap-2">
          <button className="live-button primary" disabled={!connected || busy} onClick={async () => {
            try {
              const value = await navigator.clipboard.readText();
              if (!value) return setManual(true);
              await send(async () => ({ kind: 'text', value }));
            } catch { setManual(true); }
          }}>{t('Tempel & kirim dari clipboard', 'Paste & send from clipboard')}</button>
          <button className="live-button" onClick={() => setManual(!manual)}>{t('Masukkan teks', 'Enter text')}</button>
          <label className="live-button cursor-pointer focus-within:outline-2 focus-within:outline-blue-400">
            {t('Pilih gambar', 'Choose image')}
            <input type="file" accept="image/*" className="sr-only" disabled={!connected || busy} onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void send(() => compressClipImage(file));
            }} />
          </label>
          <button className="live-button" disabled={busy} onClick={() => void close()}>{t('Hapus & tutup sesi', 'Clear & close session')}</button>
        </div>
        <p className="text-sm">{t('Tempel screenshot langsung di halaman dengan Ctrl+V atau Cmd+V. Menutup sesi menghapus riwayat di semua perangkat yang terhubung.', 'Paste a screenshot anywhere here with Ctrl+V or Cmd+V. Closing the session clears history on connected devices.')}</p>
        {manual && <form className="space-y-2" onSubmit={event => {
          event.preventDefault();
          void send(async () => ({ kind: 'text', value: text }));
        }}>
          <textarea className="live-input" aria-label={t('Teks untuk dikirim', 'Text to send')} value={text} onChange={event => setText(event.target.value)} rows={3} />
          <button className="live-button" disabled={!text || !connected || busy}>{t('Kirim teks', 'Send text')}</button>
        </form>}
      </div>
      {!!items.length && <h2 className="font-semibold">{t('Riwayat sesi', 'Session history')}</h2>}
      {items.map(item => <article key={item.id} className="live-box space-y-2">
        <p className="text-sm">{item.sent ? t('Terkirim', 'Sent') : t('Diterima', 'Received')} · {new Date(item.time).toLocaleTimeString()}</p>
        {item.kind === 'text' ? <>
          <p className="max-h-48 overflow-auto wrap-anywhere whitespace-pre-wrap">{item.value}</p>
          <button className="live-button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(item.value);
              setNotice(t('Teks disalin.', 'Text copied.'));
            } catch (error) { setNotice(errorLabel(error)); }
          }}>{t('Salin teks', 'Copy text')}</button>
        </> : <>
          <img className="max-h-56 rounded-lg object-contain" src={item.value} alt={t('Gambar clipboard', 'Clipboard image')} />
          <a className="live-button inline-block" href={item.value} download="live-drop.jpg">{t('Unduh gambar', 'Download image')}</a>
        </>}
      </article>)}
    </div>}
  </LivePanel>;
}
