// Run: node --test tests/test_data_ta_transform.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const script = fs.readFileSync(path.join(__dirname, '../apps_script/DataTaTransform.gs'), 'utf8');
const context = vm.createContext({
  Date,
  Utilities: {
    formatDate: (date, timezone) => new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(date)
  }
});
vm.runInContext(script, context);

test('DATA_TA_HEADERS matches 57 partner_fo_headers plus GM TERRITORY and WITEL LAMA (61)', () => {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/mitra.json'), 'utf8'));
  const headers = JSON.parse(vm.runInContext('JSON.stringify(DATA_TA_HEADERS)', context));
  assert.equal(headers.length, 59);
  assert.deepEqual(headers.slice(0, 57), config.partner_fo_headers);
  assert.deepEqual(headers.slice(57), ['GM TERRITORY', 'WITEL LAMA (61)']);
});

const SOURCE_HEADERS = [
  'ID LensaCFB', 'iHLD LoP ID', 'Program', 'Nama Lokasi', 'Nama LOP Smile', 'Site ID', 'Nama Site',
  'Tahun Project', 'PID SAP', 'PID Proactive', 'Nama Batch', 'Tanggal Order (Batch)', 'Tgl Order Diterima',
  'Cek WO', 'Nomor WO SMILE', 'SP TIF', 'Tgl SP', 'Tgl TOC SP', 'Area TSEL', 'Regional TSEL', 'Branch TSEL',
  'STO', 'Mitra', 'Mandor', 'PM', 'Waspang', 'Admin', 'Skema Pekerjaan', 'PIC CMB', 'Status Konstruksi',
  'Grouping / Layer', 'Aging Layer (hari)', 'Grouping Aging Layer', 'Keterangan', 'Status Infra Tsel',
  'Alasan Drop', 'Tgl Done Survey', 'Tgl Done Approval Desain', 'Tgl Done Perizinan', 'Tgl Done MOS',
  'Plan FI (RFS)', 'Week Plan FI (RFS)', 'TGL FI', 'Week Real FI (RFS)', 'Tgl On Air', 'Target L1',
  'RFS Percepatan Dropcore', 'Nilai WO', 'Nilai SP', 'Nilai Rekon', 'Nilai OnHand', 'Nilai Prelim',
  'Status Proses Settlement', 'Status Approval Smile', 'Nomor BAUT', 'Tgl BAUT', 'Nomor BA Rekon',
  'Tgl BA Rekon', 'UT Onsite / Online', 'Tematik', 'Project Owner', 'SOW', 'Jarak FO WO (m)',
  'Jarak FO Approved (m)', 'Kelas Jarak FO', 'Latitude', 'Longitude', 'Catuan PO'
];

function makeSourceRow(overrides) {
  const row = Array(SOURCE_HEADERS.length).fill('');
  for (const [k, v] of Object.entries(overrides)) {
    const idx = SOURCE_HEADERS.indexOf(k);
    if (idx < 0) throw new Error('Unknown header: ' + k);
    row[idx] = v;
  }
  return row;
}

test('transforms CNOP and shifted OLO rows cleanly into 59-column schema', () => {
  const cnopRow = makeSourceRow({
    'ID LensaCFB': 'L-148897',
    'iHLD LoP ID': 'CNOP-TANPA-000492',
    'Program': 'CNOP',
    'Nama Lokasi': 'NAD221 MC LAKSANA 3',
    'Site ID': 'NAD221',
    'Nama Site': 'MC LAKSANA 3',
    'Tahun Project': '2026',
    'PID Proactive': 'TIF-13060/2026',
    'Nama Batch': 'TIF - CNOP BATCH 8',
    'Tanggal Order (Batch)': '26/02/2026',
    'SP TIF': 'SP#31 · K.TEL.108/HK.810/JIFC-0000000/2026',
    'Regional TSEL': 'SUMBAGUT',
    'Branch TSEL': 'BANDA ACEH',
    'STO': 'BNA',
    'Mitra': 'PT TRIPOLA PANATA',
    'Status Konstruksi': '05. Go Live',
    'Keterangan': 'Done UT lapangan',
    'Tgl Done MOS': '06/03/2026',
    'Plan FI (RFS)': '14/08/2026',
    'TGL FI': '23/07/2026',
    'Nilai WO': '2549156',
    'Nilai Rekon': '2549156',
    'Status Proses Settlement': '13. BAST',
    'Status Approval Smile': '19. BAST',
    'Tematik': 'New Infra CP',
    'Project Owner': 'TIF - HQ',
    'Jarak FO WO (m)': '100',
    'Jarak FO Approved (m)': '110',
    'Catuan PO': 'ODP-BNA-FA/001'
  });

  const oloRow = makeSourceRow({
    'ID LensaCFB': 'L-154477',
    'iHLD LoP ID': '13407854',
    'Program': 'OLO',
    'Nama Lokasi': '1ACH OLO PT3 TKN-FAE MMS SP UTAMA',
    'Site ID': '',
    'Nama Site': '',
    'Tahun Project': '2026',
    'PID Proactive': 'TIF-19084/2026',
    'Nama Batch': 'TIF - OLO BATCH 3',
    'Tanggal Order (Batch)': '21/02/2026',
    'Regional TSEL': 'SUMBAGTENG',
    'Branch TSEL': 'BUKIT TINGGI',
    'STO': '',
    'Mitra': 'PT TELKOM AKSES',
    'Skema Pekerjaan': '5. SWAKELOLA KEMANDORAN',
    'Status Konstruksi': '05. Go Live',
    'RFS Percepatan Dropcore': '159736926',
    'Nilai Rekon': '159736926',
    'Nilai Prelim': '10. Upload Actual UAT',
    'Status Proses Settlement': '13. Revisi Actual UAT',
    'UT Onsite / Online': 'TIF - HQ',
    'Catuan PO': '0'
  });

  const now = new Date('2026-12-07T10:00:00+07:00');
  const matrix = context.transformDataAsliRows_([SOURCE_HEADERS, cnopRow, oloRow], now);
  assert.equal(matrix.length, 3);
  const h = matrix[0];
  const col = name => h.indexOf(name);

  const r1 = matrix[1];
  assert.equal(r1[col('NO')], 1);
  assert.equal(r1[col('UNIQUE')], 'NAD221/TIF - SP#31');
  assert.equal(r1[col('SITE ID')], 'NAD221');
  assert.equal(r1[col('SITE NAME')], 'MC LAKSANA 3');
  assert.equal(r1[col('SP')], 'TIF - SP#31');
  assert.equal(r1[col('REGIONAL TIF')], 'SUMBAGUT');
  assert.equal(r1[col('WITEL')], 'Aceh');
  assert.equal(r1[col('Grouping')], 'MBB');
  assert.equal(r1[col('DASAR ORDER')], 'TIF - CNOP Batch 8');
  assert.equal(r1[col('TEMATIK')], 'New Infra');
  assert.equal(r1[col('NILAI DRM/WO')], 2549156);
  assert.equal(r1[col('STATUS VERIFIKASI COD')], '14. Done BAST');
  assert.equal(r1[col('SUBKON')], 'PT. TRIPOLA PANATA');
  assert.equal(r1[col('Jarak WO')], 110);
  assert.equal(r1[col('Catuan WO')], 'ODP-BNA-FA/001');
  assert.equal(r1[col('GM TERRITORY')], 'GM AREA MEDAN');
  assert.equal(r1[col('WITEL LAMA (61)')], 'ACEH');

  const r2 = matrix[2];
  assert.equal(r2[col('NO')], 2);
  assert.equal(r2[col('SITE ID')], '13407854');
  assert.equal(r2[col('SITE NAME')], '1ACH OLO PT3 TKN-FAE MMS SP UTAMA');
  assert.equal(r2[col('WITEL')], 'Sumbar Jambi');
  assert.equal(r2[col('WITEL LAMA (61)')], 'PADANG');
  assert.equal(r2[col('GM TERRITORY')], 'GM AREA PEKANBARU');
  assert.equal(r2[col('PROJECT OWNER')], 'TIF - HQ');
  assert.equal(r2[col('TEMATIK')], 'OLO');
  assert.equal(r2[col('NILAI DRM/WO')], 159736926);
  assert.equal(r2[col('STATUS VERIFIKASI COD')], '10. L0 - Ready BAST');
  assert.equal(r2[col('SUBKON')], 'PT. TELKOM AKSES (SWAKELOLA)');
  assert.equal(r2[col('Catuan WO')], '');
});

test('buildDataDiapakan writes sheet, formulas, dropdown validation, notes, and hides trailing columns', () => {
  const row = makeSourceRow({
    'ID LensaCFB': 'L-1',
    'Program': 'CNOP',
    'Site ID': 'KTP231',
    'Nama Site': 'CMI_DERANUK',
    'Regional TSEL': 'KALIMANTAN',
    'Branch TSEL': 'PONTIANAK',
    'STO': 'KWN',
    'Status Konstruksi': '01. Persiapan',
    'Grouping / Layer': '3. OGP Survey',
    'Nilai WO': '1000',
    'Nilai Rekon': '1200'
  });

  function makeMockSheet(name, initialData) {
    let grid = initialData ? initialData.map(r => r.slice()) : [[]];
    let maxRows = Math.max(grid.length, 10);
    let maxCols = Math.max(grid[0]?.length || 0, 59);
    const notes = {}, formulas = {}, formats = {}, validations = {};
    const hiddenCols = [];
    let frozenRows = 0;
    return {
      getName: () => name,
      getMaxRows: () => maxRows,
      getMaxColumns: () => maxCols,
      getLastColumn: () => grid[0].length,
      getLastRow: () => grid.length,
      clear() { grid = [[]]; },
      insertRowsAfter(_, n) { maxRows += n; },
      insertColumnsAfter(_, n) { maxCols += n; },
      setFrozenRows(n) { frozenRows = n; },
      setRowHeight() {},
      hideColumns(start, count) { hiddenCols.push([start, count]); },
      getDataRange() { return this.getRange(1, 1, grid.length, grid[0].length); },
      getRange(r, c, h = 1, w = 1) {
        return {
          getValues: () => grid.slice(r - 1, r - 1 + h).map(row => row.slice(c - 1, c - 1 + w)),
          setValues(vals) {
            for (let i = 0; i < h; i++) {
              if (!grid[r - 1 + i]) grid[r - 1 + i] = [];
              for (let j = 0; j < w; j++) grid[r - 1 + i][c - 1 + j] = vals[i][j];
            }
            return this;
          },
          setFormulas(f) { formulas[`${r}:${c}`] = f; return this; },
          setNumberFormat(fmt) { formats[`${r}:${c}`] = fmt; return this; },
          setDataValidation(rule) { validations[`${r}:${c}`] = rule; return this; },
          setNotes(n) { notes[`${r}:${c}`] = n; return this; },
          setFontWeight() { return this; },
          setHorizontalAlignment() { return this; },
          setVerticalAlignment() { return this; },
          setWrap() { return this; },
          setBackground() { return this; },
          setFontColor() { return this; }
        };
      },
      _meta: () => ({ grid, notes, formulas, formats, validations, hiddenCols, frozenRows })
    };
  }

  const srcSheet = makeMockSheet('Data_asli', [SOURCE_HEADERS, row]);
  const dstSheet = makeMockSheet('Data_diapakan', [[]]);
  let tzSet = '';
  const fakeBook = {
    setSpreadsheetTimeZone(tz) { tzSet = tz; },
    getSpreadsheetTimeZone() { return tzSet || 'Asia/Jakarta'; },
    getSheetByName(n) { return n === 'Data_asli' ? srcSheet : n === 'Data_diapakan' ? dstSheet : null; },
    insertSheet() { return dstSheet; }
  };

  context.SpreadsheetApp = {
    getActiveSpreadsheet: () => fakeBook,
    flush() {},
    newDataValidation: () => ({
      requireValueInList: (list) => ({
        setAllowInvalid: () => ({ build: () => ({ list }) })
      })
    })
  };

  context.buildDataDiapakan();
  const meta = dstSheet._meta();
  assert.equal(tzSet, 'Asia/Jakarta');
  assert.equal(meta.frozenRows, 1);
  assert.deepEqual(meta.hiddenCols, [[58, 2]]);
  assert.equal(meta.grid.length, 2);
  assert.equal(meta.grid[0].length, 59);
  assert.equal(meta.formulas['2:19'][0][0], '=IF(OR(Q2="",Q2=0,R2=""),"",(R2-Q2)/Q2)');
  assert.equal(meta.validations['2:22'].list.length, 17);
  assert.ok(meta.notes['2:22'][0][0].includes('"progress":"03. L0 - Survey"'));
});
