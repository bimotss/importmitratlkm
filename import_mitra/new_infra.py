"""Update Loker New Infra 2026 dari link Google Sheets & Reset Add OA Daily."""

from __future__ import annotations

import json
import logging
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from .google_api import GoogleSheets

LOG = logging.getLogger(__name__)

TARGET_SHEET = "Loker New Infra 2026"
DAILY_SHEET = "Daily ganti teroosss"
TARGET_START_COL = 3  # Column C
TARGET_END_COL = 27   # Column AA (inclusive)
WRITE_CHUNK_ROWS = 5000

LOKER_COLUMNS = [
    "Site ID", "Site Name", "Alpro Owner", "Start date", "ND NIM", "BW Order",
    "Region Tsel", "Order Batch", "Program", "Infra_Type", "TP Site Tsel",
    "INFRA", "PS", "EQP", "Status Integrated", "TREG", "PO", "MITRA",
    "Target OA", "Plan Deploy", "ON Air Date", "Status Final", "Ket Progress",
    "Detail Ket", "Site ID FIN",
]

HELPER_FORMULAS = {
    "A2": '=ARRAYFORMULA(IF(C2:C="";"";C2:C&G2:G))',
    "B2": '=ARRAYFORMULA(IF(C2:C<>"";"ADA";""))',
    "AC2": (
        '=ARRAYFORMULA(IF(I2:I="";"";SWITCH(I2:I; "R02 Sumbagsel"; "01. SUMBAGSEL"; '
        '"R10 Sumbagteng"; "02. SUMBAGTENG"; "R01 Sumbagut"; "03. SUMBAGUT"; '
        '"R12 Jabotabek Outer"; "04. EASTERN JABOTABEK"; "R04 Jawa Barat"; "05. JAWA BARAT"; '
        '"R03 Jabotabek Inner"; "06. JAKARTA BANTEN"; "R07 Bali Nusra"; "07. BALI NUSRA"; '
        '"R05 Jawa Tengah"; "08. JAWA TENGAH & DIY"; "R06 Jawa Timur"; "09. JAWA TIMUR"; '
        '"R08 Kalimantan"; "10. KALIMANTAN"; "R11 Papua Maluku"; "11. MALUKU PAPUA"; '
        '"R09 Sulawesi"; "12. SULAWESI"; "" )))'
    ),
    "AD2": (
        '=ARRAYFORMULA(IF(R2:R="";"";SWITCH(R2:R; "TREG 1";"AREA 1"; "TREG 2";"AREA 2"; '
        '"TREG 3";"AREA 3"; "TREG 4";"AREA 4"; "TREG 5";"AREA 4"; "TREG 6";"AREA 4"; '
        '"TREG 7";"AREA 4"; "")))'
    ),
    "AE2": (
        '=ARRAYFORMULA(IF(C2:C="";"";IFNA(IF(XLOOKUP(C2:C;\'Data TIF FO\'!B:B;\'Data TIF FO\'!CO:CO;'
        'XLOOKUP(C2:C;\'Data TIF Radio\'!K:K;\'Data TIF Radio\'!BW:BW;"02. Preparing"))="";"02. Preparing";'
        'XLOOKUP(C2:C;\'Data TIF FO\'!B:B;\'Data TIF FO\'!CO:CO;'
        'XLOOKUP(C2:C;\'Data TIF Radio\'!K:K;\'Data TIF Radio\'!BW:BW;"02. Preparing")));"02. Preparing")))'
    ),
    "AF2": (
        '=ARRAYFORMULA(IF(C2:C="";"";LET(\n'
        'hasil;XLOOKUP(C2:C;\'Data TIF FO\'!B:B;\'Data TIF FO\'!CK:CK;'
        'XLOOKUP(C2:C;\'Data TIF Radio\'!K:K;\'Data TIF Radio\'!BT:BT;"<1 minggu"));\n'
        'IF(hasil="";"<1 minggu";hasil)\n)))'
    ),
}

RESET_ADD_OA_PAIRS = [
    ("D5:D8", "AR5:AR8", 4),
    ("K5:K8", "AY5:AY8", 4),
    ("O5:O8", "BC5:BC8", 4),
    ("S5:S8", "BG5:BG8", 4),
    ("W5:W8", "BK5:BK8", 4),
    ("AA5:AA8", "BO5:BO8", 4),
    ("AE5:AE8", "BS5:BS8", 4),
    ("AM6", "CA6", 1),
]

_SPREADSHEET_ID_RE = re.compile(r"^[A-Za-z0-9_-]{20,120}$")
_SHEETS_PATH_RE = re.compile(r"^/spreadsheets/d/([A-Za-z0-9_-]{20,120})(?:/|$)")


def parse_gsheet_link(raw: str) -> tuple[str, int | None]:
    """Ekstrak spreadsheet ID dan gid opsional dari link Google Sheets atau ID langsung."""
    value = (raw or "").strip()
    if not value:
        raise ValueError("Masukkan link Google Sheets atau Spreadsheet ID hasil export Looker.")
    if _SPREADSHEET_ID_RE.fullmatch(value):
        return value, None
    parsed = urlparse(value)
    host = (parsed.netloc or "").lower()
    if parsed.scheme not in {"http", "https"} or not host:
        raise ValueError("Masukkan link Google Sheets atau Spreadsheet ID yang valid.")
    if "lookerstudio.google.com" in host or "datastudio.google.com" in host:
        raise ValueError("Masukkan link Google Sheets hasil export Looker (bukan link Looker Studio).")
    if host != "docs.google.com":
        raise ValueError("URL harus berasal dari Google Sheets (docs.google.com/spreadsheets/d/...).")
    match = _SHEETS_PATH_RE.match(parsed.path or "")
    if not match:
        raise ValueError("URL Google Sheets harus memiliki format /spreadsheets/d/<ID>.")
    gid: int | None = None
    for part in (parsed.query, parsed.fragment):
        params = parse_qs(part)
        if "gid" in params and params["gid"]:
            try:
                gid = int(params["gid"][0])
                break
            except ValueError:
                pass
    return match.group(1), gid


def _quote_title(title: str) -> str:
    return "'" + title.replace("'", "''") + "'"


def _norm_header(text: Any) -> str:
    return re.sub(r"\s+", " ", str(text or "").strip()).lower()


def _cell_empty(val: Any) -> bool:
    return val is None or (isinstance(val, str) and val.strip() == "")


def _normalize_status_final(val: Any) -> Any:
    """Masukkan Status Final DROP ke OPEN agar selaras dengan rekap COD 2026."""
    if isinstance(val, str) and val.strip().upper() == "DROP":
        return "OPEN"
    return val


def _map_looker_rows(source_rows: list[list[Any]], target_headers: list[str]) -> tuple[list[list[Any]], list[str]]:
    """Petakan baris sumber berdasarkan nama kolom terhadap Loker New Infra 2026!C1:AA1."""
    if len(source_rows) < 2:
        raise ValueError("Spreadsheet sumber kosong atau hanya berisi header tanpa data.")
    src_headers = source_rows[0]
    src_index_by_norm: dict[str, int] = {}
    for idx, col in enumerate(src_headers):
        key = _norm_header(col)
        if key and key not in src_index_by_norm:
            src_index_by_norm[key] = idx

    if "site id" not in src_index_by_norm:
        raise ValueError("Kolom wajib 'Site ID' tidak ditemukan pada baris header spreadsheet sumber.")

    matched = 0
    mapping: list[int | None] = []
    missing_cols: list[str] = []
    for hdr in target_headers:
        idx = src_index_by_norm.get(_norm_header(hdr))
        mapping.append(idx)
        if idx is None:
            missing_cols.append(hdr)
        else:
            matched += 1

    if matched < 8:
        raise ValueError(
            f"Struktur kolom sumber tidak cocok dengan {TARGET_SHEET} (hanya {matched} kolom cocok)."
        )

    is_status_final = [_norm_header(hdr) == "status final" for hdr in target_headers]
    mapped: list[list[Any]] = []
    for row in source_rows[1:]:
        out = []
        for t_i, src_i in enumerate(mapping):
            val = row[src_i] if src_i is not None and src_i < len(row) and row[src_i] is not None else ""
            if is_status_final[t_i]:
                val = _normalize_status_final(val)
            out.append(val)
        if any(not _cell_empty(cell) for cell in out):
            mapped.append(out)

    if not mapped:
        raise ValueError("Tidak ada baris data valid di spreadsheet sumber.")
    return mapped, missing_cols


def _col_index(col_letters: str) -> int:
    idx = 0
    for ch in col_letters.upper():
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def _write_backup(state_dir: Path, prefix: str, payload: dict[str, Any], keep: int = 24) -> Path:
    backup_dir = Path(state_dir) / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True, mode=0o750)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out = backup_dir / f"{prefix}-{stamp}.json"
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False))
    tmp.replace(out)
    old = sorted(backup_dir.glob(f"{prefix}-*.json"))
    for stale in old[:-max(1, keep)]:
        stale.unlink(missing_ok=True)
    return out


def _target_spreadsheet_id(settings: Any) -> str:
    cfg_path = getattr(settings, "cod_profile", None)
    if cfg_path and Path(cfg_path).exists():
        cfg = json.loads(Path(cfg_path).read_text())
        if cfg.get("target_spreadsheet_id"):
            return str(cfg["target_spreadsheet_id"])
    return "1pJUhUZ4BkH0zJHdgE-I2ZzMcOFV7nleEdtXE7pDEOIk"


class NewInfraUpdater:
    """Impor data Loker New Infra 2026 dari Google Sheets export Looker."""

    def __init__(self, settings: Any, source_link_or_id: str, api: GoogleSheets | None = None):
        self.settings = settings
        self.source_id, self.source_gid = parse_gsheet_link(source_link_or_id)
        self.api = api or GoogleSheets(
            settings.credentials_file,
            requests_per_minute=getattr(settings, "requests_per_minute", 45),
        )
        self.target_id = _target_spreadsheet_id(settings)

    def _pick_source_sheet(self, meta: dict[str, Any]) -> str:
        sheets = meta.get("sheets") or []
        if not sheets:
            raise ValueError("Spreadsheet sumber tidak memiliki tab sheet.")
        if self.source_gid is not None:
            for sheet in sheets:
                props = sheet.get("properties") or {}
                if props.get("sheetId") == self.source_gid:
                    return str(props["title"])
        for sheet in sheets:
            props = sheet.get("properties") or {}
            if not props.get("hidden"):
                return str(props["title"])
        return str((sheets[0].get("properties") or {})["title"])

    def _ensure_helpers(self) -> None:
        row_data = self.api.cells(self.target_id, f"{_quote_title(TARGET_SHEET)}!A2:AF2")
        values = (row_data[0].get("values") or []) if row_data else []
        to_write: list[dict[str, Any]] = []
        for cell_ref, formula in HELPER_FORMULAS.items():
            col_i = _col_index(cell_ref.rstrip("0123456789"))
            entered = (values[col_i].get("userEnteredValue") or {}) if col_i < len(values) else {}
            if not entered:
                to_write.append({"range": f"{_quote_title(TARGET_SHEET)}!{cell_ref}", "values": [[formula]]})
        if to_write:
            self.api.write_many(self.target_id, to_write, value_input_option="USER_ENTERED")

    def run(self, progress_callback=None, dry_run: bool = False) -> dict[str, Any]:
        if progress_callback:
            progress_callback(phase="read_source", message="Membaca spreadsheet Looker New Infra")
        src_meta = self.api.metadata(self.source_id)
        src_title = self._pick_source_sheet(src_meta)
        src_rows = self.api.read(
            self.source_id,
            f"{_quote_title(src_title)}!A1:AZ",
            value_render_option="UNFORMATTED_VALUE",
            date_time_render_option="SERIAL_NUMBER",
        )

        tgt_meta = self.api.metadata(self.target_id)
        tgt_sheet = next(
            (s for s in tgt_meta.get("sheets", []) if (s.get("properties") or {}).get("title") == TARGET_SHEET),
            None,
        )
        if tgt_sheet is None:
            raise ValueError(f"Tab '{TARGET_SHEET}' tidak ditemukan di COD 2026.")
        tgt_props = tgt_sheet["properties"]
        tgt_sheet_id = tgt_props["sheetId"]
        grid = tgt_props.get("gridProperties") or {}

        existing_hdr_rows = self.api.read(
            self.target_id,
            f"{_quote_title(TARGET_SHEET)}!C1:AA1",
            value_render_option="FORMATTED_VALUE",
        )
        target_headers = list(existing_hdr_rows[0]) if existing_hdr_rows and existing_hdr_rows[0] else list(LOKER_COLUMNS)
        if len(target_headers) < len(LOKER_COLUMNS):
            target_headers.extend(LOKER_COLUMNS[len(target_headers):])

        mapped_rows, missing_cols = _map_looker_rows(src_rows, target_headers)
        old_rows = self.api.read(
            self.target_id,
            f"{_quote_title(TARGET_SHEET)}!C2:AA",
            value_render_option="UNFORMATTED_VALUE",
            date_time_render_option="SERIAL_NUMBER",
        )

        if dry_run:
            return {
                "dry_run": True,
                "source_id": self.source_id,
                "source_sheet": src_title,
                "total": len(mapped_rows),
                "previous_rows": len(old_rows),
                "missing_columns": missing_cols,
            }

        if progress_callback:
            progress_callback(phase="ni_backup", message="Menyimpan backup Loker New Infra 2026")
        backup_file = _write_backup(
            self.settings.state_dir,
            "new-infra",
            {
                "spreadsheet_id": self.target_id,
                "sheet": TARGET_SHEET,
                "source_id": self.source_id,
                "source_sheet": src_title,
                "rows": old_rows,
            },
            keep=getattr(self.settings, "cod_backup_keep", 24),
        )

        needed_rows = len(mapped_rows) + 1
        current_row_count = int(grid.get("rowCount", 0))
        current_col_count = int(grid.get("columnCount", 0))
        resize_reqs: list[dict[str, Any]] = []
        if current_row_count < needed_rows:
            resize_reqs.append({
                "appendDimension": {"sheetId": tgt_sheet_id, "dimension": "ROWS", "length": needed_rows - current_row_count}
            })
        if current_col_count < 33:
            resize_reqs.append({
                "appendDimension": {"sheetId": tgt_sheet_id, "dimension": "COLUMNS", "length": 33 - current_col_count}
            })
        if resize_reqs:
            self.api.batch(self.target_id, resize_reqs, idempotent=False)

        if progress_callback:
            progress_callback(phase="ni_writing", message=f"Menulis {len(mapped_rows):,} baris ke Loker New Infra 2026")
        for start in range(0, len(mapped_rows), WRITE_CHUNK_ROWS):
            chunk = mapped_rows[start:start + WRITE_CHUNK_ROWS]
            r1 = 2 + start
            r2 = r1 + len(chunk) - 1
            self.api.write(
                self.target_id,
                f"{_quote_title(TARGET_SHEET)}!C{r1}:AA{r2}",
                chunk,
                value_input_option="RAW",
            )

        cleared_rows = max(0, len(old_rows) - len(mapped_rows))
        if cleared_rows > 0:
            if progress_callback:
                progress_callback(phase="ni_cleanup", message=f"Membersihkan {cleared_rows:,} baris lama")
            clear_start = 2 + len(mapped_rows)
            clear_end = 1 + len(old_rows)
            self.api.batch(self.target_id, [{
                "updateCells": {
                    "range": {
                        "sheetId": tgt_sheet_id,
                        "startRowIndex": clear_start - 1,
                        "endRowIndex": clear_end,
                        "startColumnIndex": TARGET_START_COL - 1,
                        "endColumnIndex": TARGET_END_COL,
                    },
                    "fields": "userEnteredValue",
                }
            }], idempotent=True)

        if progress_callback:
            progress_callback(phase="ni_helpers", message="Memastikan rumus bantu Loker New Infra 2026")
        self._ensure_helpers()
        return {
            "source_id": self.source_id,
            "source_sheet": src_title,
            "total": len(mapped_rows),
            "previous_rows": len(old_rows),
            "cleared_rows": cleared_rows,
            "missing_columns": missing_cols,
            "backup_file": str(backup_file),
        }


class AddOAReset:
    """Salin nilai closed terkini ke baseline Add OA Daily pada tab Daily ganti teroosss."""

    def __init__(self, settings: Any, api: GoogleSheets | None = None):
        self.settings = settings
        self.api = api or GoogleSheets(
            settings.credentials_file,
            requests_per_minute=getattr(settings, "requests_per_minute", 45),
        )
        self.target_id = _target_spreadsheet_id(settings)

    def run(self, progress_callback=None, dry_run: bool = False) -> dict[str, Any]:
        if progress_callback:
            progress_callback(phase="read_daily", message="Membaca nilai closed Add OA Daily")
        src_ranges = [f"{_quote_title(DAILY_SHEET)}!{src}" for src, _, _ in RESET_ADD_OA_PAIRS]
        value_ranges = self.api.read_many(self.target_id, src_ranges, value_render_option="UNFORMATTED_VALUE")
        if len(value_ranges) != len(RESET_ADD_OA_PAIRS):
            raise RuntimeError("Jumlah rentang Add OA Daily yang terbaca tidak lengkap.")

        batch_data: list[dict[str, Any]] = []
        preview: dict[str, list[Any]] = {}
        total_cells = 0
        for (src, dst, expected_rows), vr in zip(RESET_ADD_OA_PAIRS, value_ranges):
            raw_rows = vr.get("values") or []
            norm_rows: list[list[Any]] = []
            for idx in range(expected_rows):
                val = raw_rows[idx][0] if idx < len(raw_rows) and raw_rows[idx] else 0
                if val is None or val == "":
                    val = 0
                norm_rows.append([val])
            total_cells += expected_rows
            preview[f"{src}->{dst}"] = [r[0] for r in norm_rows]
            batch_data.append({"range": f"{_quote_title(DAILY_SHEET)}!{dst}", "values": norm_rows})

        if dry_run:
            return {"dry_run": True, "total": total_cells, "pairs_updated": len(RESET_ADD_OA_PAIRS), "pairs": preview}

        if progress_callback:
            progress_callback(phase="write_daily", message="Menyalin baseline Add OA Daily ke Daily ganti teroosss")
        self.api.write_many(self.target_id, batch_data, value_input_option="RAW")
        return {"total": total_cells, "pairs_updated": len(RESET_ADD_OA_PAIRS), "pairs": preview}
