import json
from copy import copy
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.workbook.defined_name import DefinedName

ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = ROOT / 'templates' / 'TEMPLATE_iLOGBOOK.xlsx'
MASTER = ROOT / 'config' / 'icd10-master.json'
DATA_SHEETS = ('RS_UKP', 'RS_TM', 'PKM_UKP', 'PKM_TM', 'PKM_UKM')
CODEBOOK_FIELDS = {
    'jenis_tindakan': 'Jenis tindakan', 'sumber_data': 'Sumber data',
    'jenis_kelamin': 'Jenis kelamin', 'kategori_pasien': 'Kategori pasien',
    'kategori_kasus': 'Kategori kasus', 'status_rujukan': 'Status rujukan',
    'tindakan_medis': 'Tindakan medis', 'kategori': 'Kategori UKM',
    'tipe_kegiatan': 'Tipe kegiatan', 'jenis_iks': 'Jenis IKS',
    'jenis_ukbm': 'Jenis UKBM', 'tema_penyuluhan': 'Tema penyuluhan',
    'sasaran': 'Sasaran',
}
NAVY = '17324D'
TEAL = '087E8B'
PALE_BLUE = 'EAF3F8'
PALE_TEAL = 'E8F5F4'
PALE_YELLOW = 'FFF5D6'
WHITE = 'FFFFFF'
TEXT = '243746'
MUTED = '557080'
THIN = Side(style='thin', color='D7E2E8')


def add_master_sheet(workbook, master):
    sheet_name = 'MASTER_ICD10'
    if sheet_name in workbook.sheetnames:
        del workbook[sheet_name]

    diagnoses = master.get('diagnoses', [])
    banding = master.get('diagnosisBanding', diagnoses)
    sheet = workbook.create_sheet(sheet_name)
    sheet['A1'] = 'Master label diagnosis iLogbook'
    captured_at = master.get('capturedAt', 'unknown date')
    if master.get('complete'):
        note = f'{len(diagnoses)} diagnosis and {len(banding)} diagnosis-banding labels captured on {captured_at}. Labels only; ICD-10 codes are not included.'
    else:
        note = master.get('note', f'Snapshot of {len(diagnoses)} diagnosis labels; not a complete ICD-10 catalog and contains no codes.')
    sheet['A2'] = note
    sheet.merge_cells('A2:B2')
    sheet['A4'] = 'Diagnosis'
    sheet['B4'] = 'Diagnosis Banding'

    if 'RS_UKP' in workbook.sheetnames:
        source = workbook['RS_UKP']
        sheet['A4']._style = copy(source['A1']._style)
        sheet['B4']._style = copy(source['B1']._style)

    for row, label in enumerate(diagnoses, 5):
        sheet.cell(row, 1, label)
    for row, label in enumerate(banding, 5):
        sheet.cell(row, 2, label)

    sheet.column_dimensions['A'].width = 64
    sheet.column_dimensions['B'].width = 64
    sheet.freeze_panes = 'A5'
    last_row = 4 + max(len(diagnoses), len(banding))
    sheet.auto_filter.ref = f'A4:B{last_row}'
    sheet.sheet_view.showGridLines = False

    diagnosis_name = 'ICD10DiagnosisOptions'
    banding_name = 'ICD10DiagnosisBandingOptions'
    for name in (diagnosis_name, banding_name):
        if name in workbook.defined_names:
            del workbook.defined_names[name]
    workbook.defined_names.add(DefinedName(diagnosis_name, attr_text=f"'{sheet_name}'!$A$5:$A${4 + len(diagnoses)}"))
    workbook.defined_names.add(DefinedName(banding_name, attr_text=f"'{sheet_name}'!$B$5:$B${4 + len(banding)}"))

    diagnosis_sheets = {
        'RS_UKP': ('diagnosis', 'diagnosis_banding'),
        'PKM_UKP': ('diagnosis', 'diagnosis_banding'),
        'RS_TM': ('diagnosis',),
        'PKM_TM': ('diagnosis',),
    }
    for data_sheet, fields in diagnosis_sheets.items():
        if data_sheet not in workbook.sheetnames:
            continue
        ws = workbook[data_sheet]
        headers = {str(cell.value).strip(): cell.column for cell in ws[1] if cell.value}
        for dv in list(ws.data_validations.dataValidation):
            if any(str(dv.sqref).startswith(f'{ws.cell(1, headers[field]).column_letter}2:') for field in fields if field in headers):
                ws.data_validations.dataValidation.remove(dv)
        diagnosis_column, banding_column = 24, 25
        for column, options in (
            (diagnosis_column, diagnoses),
            (banding_column, banding),
        ):
            letter = ws.cell(1, column).column_letter
            ws.cell(1, column, None)
            ws.column_dimensions[letter].hidden = True
            for row, label in enumerate(options, 2):
                ws.cell(row, column, label)
        for field in fields:
            if field not in headers:
                continue
            column = banding_column if field == 'diagnosis_banding' else diagnosis_column
            letter = ws.cell(1, column).column_letter
            count = len(banding if field == 'diagnosis_banding' else diagnoses)
            validation = DataValidation(type='list', formula1=f'${letter}$2:${letter}${count + 1}', allow_blank=True)
            validation.showDropDown = False
            validation.showErrorMessage = True
            validation.errorTitle = 'Pilih diagnosis dari master'
            validation.error = 'Nilai harus dipilih dari dropdown MASTER_ICD10.'
            validation.showInputMessage = True
            validation.promptTitle = 'Master ICD-10'
            validation.prompt = 'Pilih satu label diagnosis yang tersedia di master.'
            column = ws.cell(1, headers[field]).column_letter
            validation.add(f'{column}2:{column}201')
            ws.add_data_validation(validation)

    add_codebook_validations(workbook)

    if 'PETUNJUK' in workbook.sheetnames:
        instructions = workbook['PETUNJUK']
        instructions['A8'] = 8
        instructions['B8'] = 'Kolom diagnosis dan diagnosis_banding di sheet RS/PKM memiliki dropdown dari MASTER_ICD10.'
        instructions['A9'] = 9
        instructions['B9'] = 'Pilih satu label diagnosis dari dropdown master. ' + note
        instructions['A10'] = 10
        instructions['B10'] = 'Klik sel di kolom pilihan untuk membuka dropdown. Nilai pilihan wajib berasal dari master; kolom catatan tetap diisi sebagai teks.'


def add_codebook_validations(workbook):
    if 'CODEBOOK' not in workbook.sheetnames:
        return
    codebook = workbook['CODEBOOK']
    headers = {str(cell.value).strip(): cell.column for cell in codebook[1] if cell.value}
    for name in list(workbook.defined_names):
        if name.startswith('Choices_'):
            del workbook.defined_names[name]

    inline_choices = {}
    range_choices = {}
    for label, column in headers.items():
        values = [codebook.cell(row, column).value for row in range(2, codebook.max_row + 1)]
        values = [str(value).strip() for value in values if value not in (None, '')]
        if not values:
            continue
        inline = ','.join(values)
        if all(',' not in value for value in values) and len(inline) + 2 <= 255:
            inline_choices[label] = f'"{inline}"'
        else:
            range_choices[label] = values

    for sheet_name in DATA_SHEETS:
        if sheet_name not in workbook.sheetnames:
            continue
        ws = workbook[sheet_name]
        headers = {str(cell.value).strip(): cell.column for cell in ws[1] if cell.value}
        target_columns = {
            ws.cell(1, headers[field]).column_letter
            for field, label in CODEBOOK_FIELDS.items()
            if field in headers and label in inline_choices | range_choices
        }
        for validation in list(ws.data_validations.dataValidation):
            if any(str(validation.sqref).startswith(f'{column}2:') for column in target_columns):
                ws.data_validations.dataValidation.remove(validation)
        helper_column = 26
        for field, label in CODEBOOK_FIELDS.items():
            formula = inline_choices.get(label)
            if label in range_choices:
                letter = ws.cell(1, helper_column).column_letter
                ws.cell(1, helper_column, None)
                ws.column_dimensions[letter].hidden = True
                for row, value in enumerate(range_choices[label], 2):
                    ws.cell(row, helper_column, value)
                formula = f'${letter}$2:${letter}${len(range_choices[label]) + 1}'
                helper_column += 1
            if field not in headers or not formula:
                continue
            validation = DataValidation(type='list', formula1=formula, allow_blank=True)
            validation.showDropDown = False
            validation.showErrorMessage = True
            validation.errorTitle = 'Pilihan tidak tersedia'
            validation.error = 'Pilih nilai dari dropdown CODEBOOK.'
            validation.showInputMessage = True
            validation.promptTitle = 'Pilihan dari CODEBOOK'
            validation.prompt = 'Pilih salah satu nilai yang tersedia.'
            column = ws.cell(1, headers[field]).column_letter
            validation.add(f'{column}2:{column}201')
            ws.add_data_validation(validation)


def polish_template(workbook):
    for ws in workbook.worksheets:
        ws.sheet_view.showGridLines = False
        ws.sheet_view.zoomScale = 85 if ws.title in DATA_SHEETS else 95
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.sheet_properties.tabColor = TEAL if ws.title in DATA_SHEETS else NAVY

    for name in DATA_SHEETS:
        if name not in workbook.sheetnames:
            continue
        ws = workbook[name]
        ws.freeze_panes = 'A2'
        ws.auto_filter.ref = None
        ws.row_dimensions[1].height = 34
        headers = {str(cell.value).strip(): cell.column for cell in ws[1] if cell.value}
        for cell in ws[1]:
            cell.fill = PatternFill('solid', fgColor=NAVY)
            cell.font = Font(name='Aptos', size=10, bold=True, color=WHITE)
            cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            cell.border = Border(bottom=Side(style='medium', color=TEAL))
        for row in range(2, 202):
            ws.row_dimensions[row].height = 24
            for cell in ws[row]:
                cell.fill = PatternFill('solid', fgColor=WHITE if row % 2 == 0 else 'F5F8FA')
                cell.font = Font(name='Aptos', size=10, color=TEXT)
                cell.alignment = Alignment(vertical='top', wrap_text=True)
                cell.border = Border(bottom=THIN)
        for header, column in headers.items():
            if header in {'anamnesis', 'pemeriksaan_fisik', 'pemeriksaan_penunjang', 'farmakoterapi', 'non_farmakoterapi', 'monitoring_evaluasi', 'diagnosis', 'diagnosis_banding', 'tindakan_medis', 'sop', 'judul', 'latar_belakang', 'gambaran_pelaksanaan', 'hasil_pelaksanaan', 'permasalahan', 'perencanaan_intervensi', 'ringkasan_pelaksanaan', 'hasil_saran'}:
                width = 32 if header in {'diagnosis', 'diagnosis_banding', 'judul'} else 38
            elif header in {'tanggal_pelayanan'}:
                width = 17
            elif header in {'no_rekam_medis', 'inisial_pasien', 'berat_badan_kg', 'tinggi_badan_cm', 'peserta_hadir'}:
                width = 17
            else:
                width = min(max(len(header) + 3, 16), 25)
            ws.column_dimensions[ws.cell(1, column).column_letter].width = width
        for header in ('tanggal_pelayanan',):
            if header in headers:
                col = ws.cell(1, headers[header]).column_letter
                for row in range(2, 202):
                    ws[f'{col}{row}'].number_format = 'yyyy-mm-dd'

    if 'CODEBOOK' in workbook.sheetnames:
        ws = workbook['CODEBOOK']
        ws.freeze_panes = 'A2'
        ws.auto_filter.ref = None
        ws.row_dimensions[1].height = 34
        for cell in ws[1]:
            cell.fill = PatternFill('solid', fgColor=TEAL)
            cell.font = Font(name='Aptos', size=10, bold=True, color=WHITE)
            cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        for column in range(1, ws.max_column + 1):
            letter = ws.cell(1, column).column_letter
            ws.column_dimensions[letter].width = min(max(len(str(ws.cell(1, column).value or '')) + 6, 20), 32)
            for row in range(2, ws.max_row + 1):
                cell = ws.cell(row, column)
                cell.fill = PatternFill('solid', fgColor=WHITE if row % 2 == 0 else 'F1F7F8')
                cell.font = Font(name='Aptos', size=10, color=TEXT)
                cell.alignment = Alignment(vertical='center', wrap_text=True)
                cell.border = Border(bottom=THIN)

    if 'PETUNJUK' in workbook.sheetnames:
        ws = workbook['PETUNJUK']
        ws.sheet_view.showGridLines = False
        ws.freeze_panes = 'A2'
        ws.column_dimensions['A'].width = 7
        ws.column_dimensions['B'].width = 112
        ws.row_dimensions[1].height = 38
        ws['A1'] = 'iLOGBOOK'
        ws['B1'] = 'PANDUAN PENGISIAN TEMPLATE'
        for cell in ws[1]:
            cell.fill = PatternFill('solid', fgColor=NAVY)
            cell.font = Font(name='Aptos Display', size=14, bold=True, color=WHITE)
            cell.alignment = Alignment(vertical='center', wrap_text=True)
        for row in range(2, ws.max_row + 1):
            ws.row_dimensions[row].height = 38
            ws.cell(row, 1).fill = PatternFill('solid', fgColor=PALE_TEAL)
            ws.cell(row, 1).font = Font(name='Aptos', size=11, bold=True, color=TEAL)
            ws.cell(row, 1).alignment = Alignment(horizontal='center', vertical='center')
            ws.cell(row, 2).fill = PatternFill('solid', fgColor=WHITE if row % 2 == 0 else 'F5F8FA')
            ws.cell(row, 2).font = Font(name='Aptos', size=10, color=TEXT)
            ws.cell(row, 2).alignment = Alignment(vertical='center', wrap_text=True)
            ws.cell(row, 2).border = Border(bottom=THIN)
        ws.freeze_panes = 'A2'

    if 'MASTER_ICD10' in workbook.sheetnames:
        ws = workbook['MASTER_ICD10']
        ws.sheet_view.showGridLines = False
        ws.sheet_view.zoomScale = 90
        ws.freeze_panes = 'A5'
        ws.row_dimensions[4].height = 30
        for cell in ws[4]:
            cell.fill = PatternFill('solid', fgColor=TEAL)
            cell.font = Font(name='Aptos', size=10, bold=True, color=WHITE)
            cell.alignment = Alignment(vertical='center', wrap_text=True)
        ws['A1'].font = Font(name='Aptos Display', size=15, bold=True, color=NAVY)
        ws['A2'].font = Font(name='Aptos', size=10, italic=True, color=MUTED)
        ws['A2'].alignment = Alignment(wrap_text=True, vertical='center')
        ws.row_dimensions[2].height = 38
        for column in ('A', 'B'):
            ws.column_dimensions[column].width = 64
        ws.auto_filter.ref = None


def update_template():
    with MASTER.open(encoding='utf-8') as source:
        master = json.load(source)
    workbook = load_workbook(TEMPLATE)
    for name in DATA_SHEETS:
        if name not in workbook.sheetnames:
            continue
        sheet = workbook[name]
        for row in sheet.iter_rows(min_row=2, max_row=max(sheet.max_row, 201)):
            for cell in row:
                cell.value = None
    add_master_sheet(workbook, master)
    polish_template(workbook)
    workbook.save(TEMPLATE)
    print(f"Updated {TEMPLATE} with {len(master.get('diagnoses', []))} diagnosis labels")


if __name__ == '__main__':
    update_template()
