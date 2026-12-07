import copy
import json
from pathlib import Path

import pytest

from import_mitra.cod import project_records
from import_mitra.mapping import parse_source, project
from import_mitra.settings import load_config

ROOT = Path(__file__).parents[1]

LEGACY_TA_SOURCE = {
    'title': 'ta',
    'group': 'FO',
    'sheet': 'TIF ORDER',
    'start': 2,
    'header_aliases': {'SUBSTATUS': 'STATUS VERIFIKASI COD'},
    'required_headers': ['STATUS VERIFIKASI COD'],
    'status_verifikasi_cod_map': {
        '00.DROP SMILE': '00. DROP',
        '00.DROP NDE': '00. DROP',
        '00.PLAN DROP': '00. PLAN DROP',
        '01.HOLD': '00. HOLD',
        '02.OGP SURVEY': '03. L0 - Survey',
        '03.NEED APP DESAIN': '04. L0 - DRM - NY Approve',
        '04.PERIZINAN': '05. L0 - Perizinan',
        '05.MATDEL': '07. L0 - Material Delivery',
        '07.INSTALASI': '08. L0 - Progress Instalasi',
        '08.RFS': '10. L0 - Ready',
        '09.CT': '10. L0 - Ready CT',
        '10.UT': '10. L0 - Ready UT',
        '11.BAST': '14. Done BAST',
    },
}


def test_ta_config_points_to_data_diapakan_and_parses_standard_schema():
    config = load_config(ROOT / 'config/mitra.json')
    source = next(s for s in config['sources'] if s['title'] == 'ta')
    assert source['id'] == '19N-Y-ZEsaK3_63UvT81YrKNSITCDGJ-lL_PJtUlbWWg'
    assert source['sheet'] == 'Data_diapakan'
    assert source['start'] == 2
    assert source['required_headers'] == ['STATUS VERIFIKASI COD']

    headers = config['partner_fo_headers'] + ['GM TERRITORY', 'WITEL LAMA (61)']
    row = [''] * len(headers)
    row[headers.index('NO')] = 1
    row[headers.index('SITE ID')] = 'NAD221'
    row[headers.index('SP')] = 'TIF - SP#31'
    row[headers.index('REGIONAL TIF')] = 'SUMBAGUT'
    row[headers.index('WITEL')] = 'Aceh'
    row[headers.index('STATUS VERIFIKASI COD')] = '14. Done BAST'
    row[headers.index('Tanggal Inhand')] = '26/02/2026'
    row[headers.index('Real Start Progress')] = '07/12/2026'
    row[headers.index('GM TERRITORY')] = 'GM AREA MEDAN'
    row[headers.index('WITEL LAMA (61)')] = 'ACEH'

    data = parse_source([headers, row], source, config['aliases'])
    assert project(data, ['STATUS VERIFIKASI COD', 'FLAGGING FO/RADIO', 'REGIONAL TIF', 'WITEL'], config['aliases']) == [
        ['14. Done BAST', '14. Done BAST', 'SUMBAGUT', 'Aceh']
    ]
    profile = json.loads((ROOT / 'config/cod2026.json').read_text())
    records, _ = project_records([data], profile['groups']['fo'], config['aliases'], 'FO')
    idx_status = profile['groups']['fo']['managed_columns'].index(22)
    idx_gm = profile['groups']['fo']['managed_columns'].index(6)
    idx_w61 = profile['groups']['fo']['managed_columns'].index(8)
    assert records[0]['values'][idx_status] == '14. Done BAST'
    assert records[0]['values'][idx_gm] == 'GM AREA MEDAN'
    assert records[0]['values'][idx_w61] == 'ACEH'


@pytest.mark.parametrize('rekap', [False, True])
def test_ta_substatus_reaches_rekap_cod_and_flagging(rekap):
    config = load_config(ROOT / 'config/mitra.json')
    source = copy.deepcopy(LEGACY_TA_SOURCE)
    headers = ['SITE ID', 'SP', 'STATUS', 'SUBSTATUS', 'KETERANGAN UPDATE']
    rows = [['LBP124', 'SP7', '09. Finish Install', '08.RFS', 'remark'],
            ['EMPTY', 'SP8', '01. Survey', '', 'no status yet']]
    if rekap:
        headers = ['MITRA'] + headers
        rows = [['TA'] + r for r in rows]
    data = parse_source([headers] + rows, source, config['aliases'])
    assert project(data, ['STATUS VERIFIKASI COD', 'FLAGGING FO/RADIO'], config['aliases']) == [
        ['10. L0 - Ready', '10. L0 - Ready'], ['', '']]
    profile = json.loads((ROOT / 'config/cod2026.json').read_text())
    records, _ = project_records([data], profile['groups']['fo'], config['aliases'], 'FO')
    idx = profile['groups']['fo']['managed_columns'].index(22)
    assert [r['values'][idx] for r in records] == ['10. L0 - Ready', '']
    # Raw partner rows retain the source SUBSTATUS value.
    assert data.rows[0][headers.index('SUBSTATUS')] == '08.RFS'
    # The generic STATUS column must not be confused with verification status.
    assert project(data, ['STATUS'], config['aliases'])[0] == ['09. Finish Install']


@pytest.mark.parametrize('raw_substatus,expected', [
    ('00.DROP SMILE', '00. DROP'),
    ('00.DROP NDE', '00. DROP'),
    ('00.PLAN DROP', '00. PLAN DROP'),
    ('01.HOLD', '00. HOLD'),
    ('02.OGP SURVEY', '03. L0 - Survey'),
    ('03.NEED APP DESAIN', '04. L0 - DRM - NY Approve'),
    ('04.PERIZINAN', '05. L0 - Perizinan'),
    ('05.MATDEL', '07. L0 - Material Delivery'),
    ('07.INSTALASI', '08. L0 - Progress Instalasi'),
    ('08.RFS', '10. L0 - Ready'),
    ('09.CT', '10. L0 - Ready CT'),
    ('10.UT', '10. L0 - Ready UT'),
    ('11.BAST', '14. Done BAST'),
    ('10. L0 - Ready', '10. L0 - Ready'),
    ('STATUS BARU', 'STATUS BARU'),
    ('#N/A', '#N/A'),
    ('', ''),
])
def test_ta_status_map_covers_all_ta_labels_and_keeps_errors_and_new_labels(raw_substatus, expected):
    config = load_config(ROOT / 'config/mitra.json')
    source = copy.deepcopy(LEGACY_TA_SOURCE)
    data = parse_source([['SITE ID', 'SP', 'SUBSTATUS'], ['S1', 'SP1', raw_substatus]], source, config['aliases'])
    assert project(data, ['STATUS VERIFIKASI COD', 'FLAGGING FO/RADIO'], config['aliases']) == [[expected, expected]]
    profile = json.loads((ROOT / 'config/cod2026.json').read_text())
    records, _ = project_records([data], profile['groups']['fo'], config['aliases'], 'FO')
    idx = profile['groups']['fo']['managed_columns'].index(22)
    assert records[0]['values'][idx] == expected


def test_ta_status_map_is_scoped_to_ta_only():
    config = load_config(ROOT / 'config/mitra.json')
    bto = copy.deepcopy(next(s for s in config['sources'] if s['title'] == 'bto'))
    bto['start'] = 2
    data = parse_source([['SITE ID', 'SP', 'STATUS VERIFIKASI COD'], ['S1', 'SP1', '08.RFS']], bto, config['aliases'])
    assert project(data, ['STATUS VERIFIKASI COD'], config['aliases']) == [['08.RFS']]


def test_ta_header_drift_fails_before_writing_and_alias_is_scoped():
    config = load_config(ROOT / 'config/mitra.json')
    source = next(s for s in config['sources'] if s['title'] == 'ta')
    with pytest.raises(ValueError, match='kolom wajib hilang'):
        parse_source([['SITE ID', 'STATUS'], ['A', '08.RFS']], source, config['aliases'])
    other = {'title': 'other', 'group': 'RADIO', 'start': 2}
    data = parse_source([['SITE ID', 'SUBSTATUS'], ['A', '08.RFS']], other, config['aliases'])
    assert project(data, ['STATUS VERIFIKASI COD'], config['aliases']) == [['']]


def test_cod_formats_fix_money_percent_and_status_without_touching_values():
    from import_mitra.cod import cod_number_formats
    p = json.loads((ROOT / 'config/cod2026.json').read_text())
    requests = cod_number_formats(p['groups']['fo'], 13752)
    assert [r['repeatCell']['range']['startColumnIndex'] for r in requests[:4]] == [16, 17, 18, 21]
    assert [r['repeatCell']['cell']['userEnteredFormat']['numberFormat']['type'] for r in requests[:4]] == [
        'NUMBER', 'NUMBER', 'PERCENT', 'TEXT']
    assert all(r['repeatCell']['fields'] == 'userEnteredFormat.numberFormat' for r in requests)
    radio = cod_number_formats(p['groups']['radio'], 100)
    assert len(radio) == 14
    assert [r['repeatCell']['cell']['userEnteredFormat']['numberFormat']['type'] for r in radio] == ['DATE'] * 13 + ['NUMBER']


def test_legacy_duplicates_do_not_trigger_identity_drift_guard():
    from import_mitra.cod import keep_row_positions
    keys = [('A', 'SP', 'TA'), ('B', 'SP', 'TA'), ('C', 'SP', 'TA')]
    records = [{'key': k, 'values': [k[0]]} for k in keys]
    slots, stats = keep_row_positions(records, keys + keys + keys)
    assert stats == {'retained': 3, 'added': 0, 'removed': 6, 'rows': 3, 'last_row': 10, 'append_start': 11}
    assert slots[:3] == records
    assert slots[3:] == [None] * 6
    second, again = keep_row_positions(records, [r['key'] if r else None for r in slots])
    assert again['added'] == again['removed'] == 0
    assert second[:3] == records
    # Duplicate cleanup must not bypass drift detection for unrelated identities.
    with pytest.raises(ValueError, match='kunci lama'):
        keep_row_positions(records[:1], keys + keys)
