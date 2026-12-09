import { useState } from 'react';
import { addressName, id, type Address, type JobSnapshot, type MailingState } from '../../../utils/smart-mailing/model';
import PrintPreview from './PrintPreview';
import { Button, Field, useMailingText, type Update } from './controls';
import type { Draft } from './QuickPrint';

type Props = {
  state: MailingState; update: Update; edit: (snapshot: JobSnapshot, latest: boolean) => void;
  record: (snapshot: JobSnapshot, status: 'generated' | 'print-requested', pages: number, existingId?: string) => void;
  saveBatch: (snapshot: JobSnapshot) => void;
};

function currentSnapshot(snapshot: JobSnapshot, state: MailingState): JobSnapshot {
  const byId = new Map(state.addresses.map((address) => [address.id, address]));
  const resolve = (address?: Address) => {
    if (!address) return undefined;
    const current = byId.get(address.id) ?? address;
    return { ...current, sources: [], lastUsedAt: undefined };
  };
  return { ...snapshot, shipments: snapshot.shipments.map((item) => ({ ...item, recipient: resolve(item.recipient), sender: resolve(item.sender) })) };
}

export default function PrintHistory({ state, update, edit, record, saveBatch }: Props) {
  const { en, t } = useMailingText();
  const [source, setSource] = useState<'snapshot' | 'latest'>('snapshot');
  const [preview, setPreview] = useState<(Draft & { jobId?: string }) | null>(null);
  const [limit, setLimit] = useState(30);
  const statusNames = {
    generated: t('PDF dibuat', 'Generated'),
    'print-requested': t('Cetak diminta', 'Print requested'),
    printed: t('Dicetak menurut pengguna', 'User-confirmed printed'),
  };
  const show = (snapshot: JobSnapshot, jobId?: string) => setPreview({
    snapshot: source === 'latest' ? currentSnapshot(snapshot, state) : snapshot,
    latest: source === 'latest', jobId: source === 'snapshot' ? jobId : undefined,
  });
  return <div className="smail-stack">
    <section className="smail-panel smail-stack">
      <div className="smail-row smail-split smail-bottom">
        <Field label={t('Alamat untuk cetak ulang', 'Addresses for reprint')}><select value={source} onChange={(event) => setSource(event.target.value as typeof source)}>
          <option value="snapshot">{t('Snapshot saat dibuat', 'Original snapshot')}</option>
          <option value="latest">{t('Master terbaru jika tersedia', 'Latest address book when available')}</option>
        </select></Field>
        <Button className="smail-danger" disabled={!state.history.length} onClick={() => {
          if (window.confirm(t('Hapus semua riwayat cetak?', 'Clear all print history?')) && update((current) => ({ ...current, history: [] }))) setPreview(null);
        }}>{t('Bersihkan riwayat', 'Clear history')}</Button>
      </div>
      {!state.history.length && <p>{t('Riwayat muncul setelah PDF diunduh atau diminta untuk dicetak.', 'History appears after a PDF is downloaded or print is requested.')}</p>}
      {state.history.slice(0, limit).map((job) => {
        const { snapshot } = job;
        const senders = [...new Set(snapshot.shipments.flatMap((item) => item.sender ? [addressName(item.sender)] : []))];
        return <article className="smail-queue-row" key={job.id}>
          <div className="smail-row smail-split">
            <strong>{snapshot.template.name} · {new Date(job.createdAt ?? snapshot.date).toLocaleString(en ? 'en' : 'id-ID')}</strong>
            <span>{job.pages} {t('halaman', 'pages')} · {statusNames[job.status]}</span>
          </div>
          <small>{senders.join(' · ')} · {snapshot.shipments.length} {t('entri antrean', 'queue entries')}</small>
          <details><summary>{t('Rincian batch', 'Batch details')}</summary>
            <div className="smail-details smail-stack">
              <small>{job.id} · {snapshot.paper.size} · {snapshot.mode}</small>
              {snapshot.shipments.map((item, index) => <p key={index}>{item.recipient ? addressName(item.recipient) : item.sender ? addressName(item.sender) : ''} ·
                {' '}{snapshot.mode === 'sender' ? item.senderCopies : item.copies}{snapshot.mode === 'independent' ? ' / ' + item.senderCopies : ''}</p>)}
            </div>
          </details>
          <div className="smail-row">
            <Button className="smail-primary" onClick={() => show(snapshot, job.id)}>{t('Cetak ulang', 'Reprint')}</Button>
            <Button onClick={() => edit(snapshot, source === 'latest')}>{t('Edit dan cetak ulang', 'Edit and reprint')}</Button>
            <Button onClick={() => update((current) => ({
              ...current, history: [{ ...job, id: id(), status: 'generated', createdAt: new Date().toISOString() }, ...current.history],
            }))}>{t('Duplikat pekerjaan', 'Duplicate job')}</Button>
            <Button onClick={() => saveBatch(snapshot)}>{t('Simpan sebagai batch', 'Save as batch')}</Button>
            {job.status === 'print-requested' && <Button onClick={() => update((current) => ({
              ...current, history: current.history.map((entry) => entry.id === job.id ? { ...entry, status: 'printed' } : entry),
            }))}>{t('Konfirmasi sudah dicetak', 'Confirm printed')}</Button>}
            <Button className="smail-danger" onClick={() => {
              if (update((current) => ({ ...current, history: current.history.filter((entry) => entry.id !== job.id) }))
                && preview?.jobId === job.id) setPreview(null);
            }}>{t('Hapus', 'Delete')}</Button>
          </div>
        </article>;
      })}
      {state.history.length > limit && <Button onClick={() => setLimit(limit + 30)}>{t('Muat riwayat lain', 'Load more history')}</Button>}
    </section>
    {!!state.batches.length && <section className="smail-panel smail-stack">
      <h2>{t('Batch tersimpan', 'Saved batches')}</h2>
      {state.batches.map((batch) => <article className="smail-list-row" key={batch.id}>
        <strong className="smail-list-content">{batch.name}</strong>
        <Button onClick={() => show(batch.snapshot)}>{t('Pratinjau batch', 'Preview batch')}</Button>
        <Button onClick={() => edit(batch.snapshot, source === 'latest')}>{t('Edit untuk cetak', 'Edit to print')}</Button>
        <Button className="smail-danger" onClick={() => update((current) => ({ ...current, batches: current.batches.filter((entry) => entry.id !== batch.id) }))}>{t('Hapus', 'Delete')}</Button>
      </article>)}
    </section>}
    {preview && <div className="smail-stack"><Button onClick={() => setPreview(null)}>{t('Tutup pratinjau riwayat', 'Close history preview')}</Button>
      <PrintPreview snapshot={preview.snapshot} record={(status, pages) => record(preview.snapshot, status, pages, preview.jobId)}/>
    </div>}
  </div>;
}
