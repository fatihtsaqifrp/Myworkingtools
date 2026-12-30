# Working Tools & Portofolio

Dokumen penghubung antara implementasi, keputusan proyek dan bukti pengujian. Jira dan Confluence memerlukan izin workspace.

[Ringkasan proyek](https://fatihtools.atlassian.net/wiki/spaces/PM/pages/66061) · [Spesifikasi fungsional](https://fatihtools.atlassian.net/wiki/spaces/PM/pages/66017) · [ERD](https://fatihtools.atlassian.net/wiki/spaces/PM/pages/66030) · [Matriks pengujian](https://fatihtools.atlassian.net/wiki/spaces/PM/pages/327876)

## Alur yang diperiksa

| Kebutuhan | Kode dan pengujian | Penerimaan |
|---|---|---|
| Gabungkan PDF | [Worker](../src/workers/merge.worker.ts) dan [tes browser](../tests/merge-smoke.mjs) | [WTP-14](https://fatihtools.atlassian.net/browse/WTP-14) |
| Pulihkan data | [Validator](../src/utils/site-data-backup.ts) dan [tes snapshot](../tests/site-data-backup.test.mjs) | [WTP-18](https://fatihtools.atlassian.net/browse/WTP-18) |
| Impor CSV | [Parser](../src/utils/finance-csv.mjs) dan [tes format](../tests/finance-csv.test.mjs) | [WTP-16](https://fatihtools.atlassian.net/browse/WTP-16) |

## Model data logis

Referensi berikut menggambarkan objek browser. Relasi akun sumber dan tujuan bersifat opsional agar catatan lama tetap dapat dibaca.

```mermaid
erDiagram
    Profile ||--o{ LedgerAccount : memiliki
    Profile ||--o{ Entry : mencatat
    LedgerAccount o|--o{ Entry : sumber
    LedgerAccount o|--o{ Entry : tujuan
    Entry ||--o| Receipt : menyertakan
    Group }o--o{ Address : memuat
    Template ||--o{ LabelElement : menyusun
    LabelElement ||--o{ Binding : mengikat
    AssetMetadata o|--o{ LabelElement : aset
    Job ||--|| JobSnapshot : merekam
    JobSnapshot ||--o{ Shipment : memuat
```

[Definisi keuangan](../src/components/tools/FinanceTool.tsx) · [Definisi Smart Mailing](../src/utils/smart-mailing/model.ts) · [Arsitektur](ARCHITECTURE.md) · [API](API.md) · [Wiki](https://github.com/fatihtsaqifrp/Myworkingtools/wiki)

Jalankan `node --experimental-strip-types --test tests/*.test.mjs` dan `node scripts/check-wiki.mjs` dari akar repositori dengan Node.js 24.

## Jejak perubahan

Gunakan kode tiket WTP yang sesuai dalam nama cabang, pesan commit dan judul pull request. Sertakan skenario uji, hasil dan batas pemeriksaan. Gunakan [WTP-13](https://fatihtools.atlassian.net/browse/WTP-13) untuk menelusuri bukti dokumentasi lintas repositori. Hindari data pribadi dan kredensial pada contoh.
