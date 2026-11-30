import json, re
from openpyxl import load_workbook
from openpyxl.worksheet.cell_range import MultiCellRange
from update_icd10_template import add_master_sheet
SRC='/mnt/user-data/uploads/DATA_BOT_iLOGBOOK_RFS_BG_100.xlsx'
wb=load_workbook(SRC)
p=wb['PETUNJUK']
for r in p['A1:B20']:
    for c in r: c.value=None
lines=[("iLOGBOOK AUTO-INPUT","Template data"),
(1,"Isi sheet sesuai jenis logbook: RS_UKP, RS_TM, PKM_UKP, PKM_TM, PKM_UKM. Baris 1 = header, jangan diubah."),
(2,"Tanggal wajib format YYYY-MM-DD, contoh 2026-06-20."),
(3,"Kolom pilihan (jenis_kelamin, sumber_data, dst) pakai dropdown; nilainya berasal dari sheet CODEBOOK."),
(4,"Diagnosis / diagnosis_banding: ICD-10 bahasa Inggris, pisahkan beberapa diagnosis dengan titik koma (;)."),
(5,"Gunakan inisial pasien saja. Jangan menulis nama lengkap / identitas lain."),
(6,"Upload file ini di web app, cek hasil validasi, jalankan DRY RUN dulu sebelum submit sungguhan."),
(7,"Sheet yang tidak dipakai boleh dikosongkan."),
(8,"Gunakan MASTER_ICD10 untuk menyalin label diagnosis yang tersedia pada dropdown iLogbook."),
(9,"MASTER_ICD10 adalah snapshot 100 label yang termuat saat diambil; bukan katalog ICD-10 lengkap dan tidak memuat kode.")]
for i,(a,b) in enumerate(lines,1):
    p.cell(i,1,a); p.cell(i,2,b)
data=['RS_UKP','RS_TM','PKM_UKP','PKM_TM','PKM_UKM']
master=json.load(open('config/icd10-master.json',encoding='utf-8'))
add_master_sheet(wb,master)
for n in data:
    ws=wb[n]
    for row in ws.iter_rows(min_row=2,max_row=ws.max_row):
        for c in row: c.value=None
    hdr=[c.value for c in ws[1]]
    dcol=hdr.index('tanggal_pelayanan')+1
    for r in range(2,202): ws.cell(r,dcol).number_format='yyyy-mm-dd'
    for dv in ws.data_validations.dataValidation:
        col=re.match(r'[A-Z]+',str(dv.sqref).split()[0]).group(0)
        dv.sqref=MultiCellRange(f'{col}2:{col}201')
ws=wb['RS_UKP']
ex=['2026-06-20','Medik','000000','Rawat Jalan','AB','Laki-laki','Dewasa','Non-Covid',65,170,
 'CONTOH: demam 2 hari disertai batuk.','CONTOH: KU cukup, CM, TD 120/80.','tdk','Fever, unspecified; Cough','Paracetamol 3x500mg','tdk','Monitor keluhan','Acute nasopharyngitis [common cold]','Tidak rujuk']
for i,v in enumerate(ex,1): ws.cell(2,i,v)
wb.save('templates/TEMPLATE_iLOGBOOK.xlsx')
DATE={'tanggal_pelayanan'}; NUM={'berat_badan_kg','tinggi_badan_cm','peserta_hadir'}
SEL={'jenis_tindakan','sumber_data','jenis_kelamin','kategori_pasien','kategori_kasus','status_rujukan','tindakan_medis','kategori','tipe_kegiatan','jenis_iks','jenis_ukbm','tema_penyuluhan','sasaran'}
AUTO={'diagnosis','diagnosis_banding'}
cfg={"headless":True,"delayMs":1500,
"login":{"url":"https://internsip-logbook.kemkes.go.id/peserta/",
 "username":"input[name='email'], input[name='username'], input[type='email'], input[type='text']",
 "password":"input[type='password']",
 "captchaImg":"img[src*='captcha' i], img[alt*='captcha' i], canvas",
 "captchaInput":"input[name*='captcha' i], input[id*='captcha' i], input[placeholder*='captcha' i]",
 "submit":"button[type='submit'], input[type='submit']",
 "successSelector":"a[href*='logout' i], a:has-text('Logout'), a:has-text('Keluar'), button:has-text('Keluar')"},
"sheets":{}}
for n in data:
    hdr=[c.value for c in wb[n][1]]
    f={}
    for h in hdr:
        t='date' if h in DATE else 'number' if h in NUM else 'select' if h in SEL else 'autocomplete' if h in AUTO else 'text'
        e={"selector":f"[name='{h}']","type":t}
        if t=='autocomplete': e.update({"multi":True,"separator":";","optionSelector":"[role='option'], .select2-results__option, .dropdown-item, li"})
        f[h]=e
    cfg['sheets'][n]={"formUrl":"GANTI_DENGAN_URL_FORM_"+n,"submit":"button[type='submit']","successSelector":".alert-success, .toast-success, .swal2-success","fields":f}
json.dump(cfg,open('config/selectors.json','w'),indent=2,ensure_ascii=False)
print('ok')
