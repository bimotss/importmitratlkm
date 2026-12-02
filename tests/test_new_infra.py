import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from import_mitra.cod_tools_queue import process_cod_tools
from import_mitra.jobs import BusyError, JobRunner
from import_mitra.new_infra import (
    LOKER_COLUMNS,
    RESET_ADD_OA_PAIRS,
    AddOAReset,
    NewInfraUpdater,
    parse_gsheet_link,
)


def test_parse_gsheet_link_variants_and_validation():
    sid, gid = parse_gsheet_link(
        "https://docs.google.com/spreadsheets/d/1ABCdefGhIjkLmNoPqRsTuVwXyZ012345/edit?gid=818451261#gid=818451261"
    )
    assert sid == "1ABCdefGhIjkLmNoPqRsTuVwXyZ012345"
    assert gid == 818451261

    sid2, gid2 = parse_gsheet_link("1ABCdefGhIjkLmNoPqRsTuVwXyZ012345")
    assert sid2 == "1ABCdefGhIjkLmNoPqRsTuVwXyZ012345"
    assert gid2 is None

    with pytest.raises(ValueError, match="Looker Studio"):
        parse_gsheet_link("https://lookerstudio.google.com/u/0/reporting/36276bad/page/p_kzg4e16j0d")

    with pytest.raises(ValueError):
        parse_gsheet_link("not a valid url")


class FakeSheetsAPI:
    def __init__(self, source_rows, old_target_rows, cells_row2=None):
        self.source_rows = source_rows
        self.old_target_rows = old_target_rows
        self.cells_row2 = cells_row2 if cells_row2 is not None else []
        self.writes = []
        self.write_many_calls = []
        self.batches = []

    def metadata(self, spreadsheet_id):
        if spreadsheet_id == "SOURCE_SHEET_ID_1234567890":
            return {"sheets": [{"properties": {"sheetId": 123, "title": "CP_Table"}}]}
        return {
            "sheets": [
                {
                    "properties": {
                        "sheetId": 777,
                        "title": "Loker New Infra 2026",
                        "gridProperties": {"rowCount": 100, "columnCount": 33},
                    }
                }
            ]
        }

    def read(self, spreadsheet_id, a1, **_kwargs):
        if spreadsheet_id == "SOURCE_SHEET_ID_1234567890":
            return self.source_rows
        if "C1:AA1" in a1:
            return [LOKER_COLUMNS]
        return self.old_target_rows

    def read_many(self, spreadsheet_id, ranges, **_kwargs):
        values_map = {
            "'Daily ganti teroosss'!D5:D8": [[10], [20], [30], [40]],
            "'Daily ganti teroosss'!K5:K8": [[1], [2], [3], [4]],
            "'Daily ganti teroosss'!O5:O8": [[5], [6], [7], [8]],
            "'Daily ganti teroosss'!S5:S8": [[]],
            "'Daily ganti teroosss'!W5:W8": [[9], [10], [11], [12]],
            "'Daily ganti teroosss'!AA5:AA8": [[13], [14], [15], [16]],
            "'Daily ganti teroosss'!AE5:AE8": [[17], [18], [19], [20]],
            "'Daily ganti teroosss'!AM6": [[167]],
        }
        return [{"range": r, "values": values_map[r]} for r in ranges]

    def cells(self, spreadsheet_id, a1, **_kwargs):
        return [{"values": self.cells_row2}] if self.cells_row2 else []

    def write(self, spreadsheet_id, a1, values, **kwargs):
        self.writes.append((spreadsheet_id, a1, values, kwargs.get("value_input_option")))
        return {}

    def write_many(self, spreadsheet_id, data, **kwargs):
        self.write_many_calls.append((spreadsheet_id, data, kwargs.get("value_input_option")))
        return {}

    def batch(self, spreadsheet_id, requests_, **_kwargs):
        self.batches.append((spreadsheet_id, requests_))
        return {}


def test_new_infra_updater_writes_clears_backs_up_and_restores_helpers(tmp_path):
    cfg = tmp_path / "cod.json"
    cfg.write_text(json.dumps({"target_spreadsheet_id": "TARGET_COD_ID_12345678"}))
    s = SimpleNamespace(state_dir=tmp_path, cod_profile=cfg, credentials_file=tmp_path / "tok.json")

    src_headers = list(reversed(LOKER_COLUMNS[:10])) + LOKER_COLUMNS[10:]
    src_row1 = ["val_" + h for h in src_headers]
    old_rows = [["OLD1"] * 25, ["OLD2"] * 25, ["OLD3"] * 25]
    # Simulate A2 present, B2 & AC2:AF2 empty
    row2_cells = [{} for _ in range(32)]
    row2_cells[0] = {"userEnteredValue": {"formulaValue": "=ARRAYFORMULA(1)"}}

    api = FakeSheetsAPI([src_headers, src_row1], old_rows, cells_row2=row2_cells)
    dry = JobRunner(s, lambda: NewInfraUpdater(s, "SOURCE_SHEET_ID_1234567890", api=api)).run(
        dry_run=True, trigger="cli", job_type="update_new_infra"
    )
    assert dry["total"] == 1
    assert not api.writes

    res = JobRunner(s, lambda: NewInfraUpdater(s, "SOURCE_SHEET_ID_1234567890", api=api)).run(
        dry_run=False, trigger="web", job_type="update_new_infra"
    )
    assert res["total"] == 1
    assert res["cleared_rows"] == 2
    assert Path(res["backup_file"]).exists()
    assert len(api.writes) == 1
    assert api.writes[0][1] == "'Loker New Infra 2026'!C2:AA2"
    assert api.writes[0][2][0][0] == "val_Site ID"
    assert api.writes[0][3] == "RAW"
    # Excess old rows (3..4) cleared via updateCells
    assert len(api.batches) == 1
    # Missing helpers (B2, AC2:AF2) restored via USER_ENTERED, A2 untouched
    assert len(api.write_many_calls) == 1
    restored_ranges = [item["range"] for item in api.write_many_calls[0][1]]
    assert "'Loker New Infra 2026'!A2" not in restored_ranges
    assert "'Loker New Infra 2026'!B2" in restored_ranges
    assert "'Loker New Infra 2026'!AF2" in restored_ranges
    assert api.write_many_calls[0][2] == "USER_ENTERED"


def test_new_infra_normalizes_drop_status_final_to_open(tmp_path):
    cfg = tmp_path / "cod.json"
    cfg.write_text(json.dumps({"target_spreadsheet_id": "TARGET_COD_ID_12345678"}))
    s = SimpleNamespace(state_dir=tmp_path, cod_profile=cfg, credentials_file=tmp_path / "tok.json")
    row_open = ["val_" + h for h in LOKER_COLUMNS]
    row_open[LOKER_COLUMNS.index("Status Final")] = "OPEN"
    row_drop = ["drop_" + h for h in LOKER_COLUMNS]
    row_drop[LOKER_COLUMNS.index("Status Final")] = "DROP"
    row_drop_lc = ["drop2_" + h for h in LOKER_COLUMNS]
    row_drop_lc[LOKER_COLUMNS.index("Status Final")] = " drop "

    api = FakeSheetsAPI([LOKER_COLUMNS, row_open, row_drop, row_drop_lc], [], cells_row2=[{} for _ in range(32)])
    res = NewInfraUpdater(s, "SOURCE_SHEET_ID_1234567890", api=api).run()
    assert res["total"] == 3
    sf_idx = LOKER_COLUMNS.index("Status Final")
    written = api.writes[0][2]
    assert [r[sf_idx] for r in written] == ["OPEN", "OPEN", "OPEN"]


def test_reset_add_oa_copies_all_eight_pairs(tmp_path):
    cfg = tmp_path / "cod.json"
    cfg.write_text(json.dumps({"target_spreadsheet_id": "TARGET_COD_ID_12345678"}))
    s = SimpleNamespace(state_dir=tmp_path, cod_profile=cfg, credentials_file=tmp_path / "tok.json")
    api = FakeSheetsAPI([], [])
    res = JobRunner(s, lambda: AddOAReset(s, api=api)).run(dry_run=False, trigger="cli", job_type="reset_add_oa")
    assert res["pairs_updated"] == len(RESET_ADD_OA_PAIRS)
    assert len(api.write_many_calls) == 1
    payload = api.write_many_calls[0][1]
    by_range = {item["range"]: item["values"] for item in payload}
    assert by_range["'Daily ganti teroosss'!AR5:AR8"] == [[10], [20], [30], [40]]
    assert by_range["'Daily ganti teroosss'!BG5:BG8"] == [[0], [0], [0], [0]]
    assert by_range["'Daily ganti teroosss'!CA6"] == [[167]]


def test_cod_tools_queue_processes_and_retries_busy(tmp_path, monkeypatch):
    qdir = tmp_path / "queue"
    qdir.mkdir()
    (qdir / "001-ni.json").write_text(json.dumps({
        "action": "update_new_infra",
        "source_url": "SOURCE_SHEET_ID_1234567890",
        "requested_by": "admin",
        "trigger": "web",
    }))
    (qdir / "002-oa.json").write_text(json.dumps({
        "action": "reset_add_oa",
        "requested_by": "scheduler",
        "trigger": "scheduler",
    }))
    calls = []

    class Runner:
        def __init__(self, _settings, _factory):
            pass

        def run(self, **kwargs):
            calls.append(kwargs)
            if len(calls) == 1:
                raise BusyError("busy")
            if kwargs["job_type"] == "update_new_infra":
                return {"total": 42, "source_id": "SRC", "source_sheet": "CP", "cleared_rows": 0, "missing_columns": []}
            return {"total": 29, "pairs_updated": 8}

    monkeypatch.setattr("import_mitra.cod_tools_queue.JobRunner", Runner)
    monkeypatch.setattr("import_mitra.cod_tools_queue.time.sleep", lambda _s: None)
    s = SimpleNamespace(cod_tools_dir=tmp_path)

    count = process_cod_tools(s)
    assert count == 2
    assert not (qdir / "001-ni.json").exists()
    assert not (qdir / "002-oa.json").exists()
    ni_status = json.loads((tmp_path / "new-infra-status.json").read_text())
    oa_status = json.loads((tmp_path / "reset-oa-status.json").read_text())
    assert ni_status["status"] == "success"
    assert ni_status["total"] == 42
    assert oa_status["status"] == "success"
    assert oa_status["pairs_updated"] == 8


def test_import_mitra_dashboard_uses_warm_orange_no_green():
    html = Path("/Users/daffa/Documents/Code/ImportMitra/import_mitra/dashboard.html").read_text()
    assert "#196e50" not in html
    assert "#ea580c" in html
    assert "#141210" in html


def test_new_infra_and_reset_oa_emit_granular_progress_phases(tmp_path):
    cfg = tmp_path / "cod.json"
    cfg.write_text(json.dumps({"target_spreadsheet_id": "TARGET_COD_ID_12345678"}))
    s = SimpleNamespace(state_dir=tmp_path, cod_profile=cfg, credentials_file=tmp_path / "tok.json")
    row2_cells = [{} for _ in range(32)]
    api = FakeSheetsAPI([LOKER_COLUMNS, ["val_" + h for h in LOKER_COLUMNS]], [["OLD"] * 25, ["OLD2"] * 25], cells_row2=row2_cells)

    ni_events = []
    NewInfraUpdater(s, "SOURCE_SHEET_ID_1234567890", api=api).run(
        progress_callback=lambda **kw: ni_events.append(kw)
    )
    ni_phases = [ev.get("phase") for ev in ni_events]
    assert {"ni_backup", "ni_writing", "ni_cleanup", "ni_helpers"}.issubset(set(ni_phases))

    oa_events = []
    AddOAReset(s, api=api).run(progress_callback=lambda **kw: oa_events.append(kw))
    oa_phases = [ev.get("phase") for ev in oa_events]
    assert "write_daily" in oa_phases
