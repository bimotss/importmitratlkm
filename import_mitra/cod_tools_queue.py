"""Antrean unprivileged untuk Update New Infra & Reset Add OA Daily."""

from __future__ import annotations

import fcntl
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

from .jobs import BusyError, JobRunner
from .new_infra import AddOAReset, NewInfraUpdater

STATUS_FILES = {
    "update_new_infra": "new-infra-status.json",
    "reset_add_oa": "reset-oa-status.json",
}


def _write_json(path: Path, payload: dict) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False))
    os.chmod(tmp, 0o660)
    tmp.replace(path)


def _status_payload(action: str, status: str, message: str, req: dict, extra: dict | None = None) -> dict:
    payload = {
        "action": action,
        "status": status,
        "message": message,
        "requested_by": str(req.get("requested_by") or ""),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if extra:
        payload.update(extra)
    return payload


def _run_with_busy_wait(runner: JobRunner, job_type: str, trigger: str, on_waiting) -> dict:
    deadline = time.monotonic() + 1800
    waited = False
    while True:
        try:
            return runner.run(trigger=trigger, job_type=job_type)
        except BusyError:
            if time.monotonic() >= deadline:
                raise
            if not waited:
                waited = True
                on_waiting()
            time.sleep(2)


def process_cod_tools(settings) -> int:
    """Proses seluruh request Update New Infra & Reset Add OA pada antrean."""
    folder = getattr(settings, "cod_tools_dir", None)
    if not folder:
        raise ValueError("COD_TOOLS_DIR belum dikonfigurasi.")
    folder = Path(folder)
    queue_dir = folder / "queue"
    folder.mkdir(parents=True, exist_ok=True, mode=0o2770)
    if os.stat(folder).st_uid == os.geteuid():
        os.chmod(folder, 0o2770)
    queue_dir.mkdir(parents=True, exist_ok=True, mode=0o2770)
    if os.stat(queue_dir).st_uid == os.geteuid():
        os.chmod(queue_dir, 0o2770)

    lock_fd = os.open(folder / "queue.lock", os.O_CREAT | os.O_RDWR, 0o660)
    processed = 0
    with os.fdopen(lock_fd, "a+") as lock:
        if os.fstat(lock.fileno()).st_uid == os.geteuid():
            os.fchmod(lock.fileno(), 0o660)
        fcntl.flock(lock, fcntl.LOCK_EX)

        for req_path in sorted(queue_dir.glob("*.json")):
            action = ""
            req: dict = {}
            status_path: Path | None = None
            try:
                req = json.loads(req_path.read_text(encoding="utf-8"))
                action = str(req.get("action") or "").strip()
                if action not in STATUS_FILES:
                    raise ValueError(f"Aksi COD tidak dikenal: {action}")
                status_path = folder / STATUS_FILES[action]
                trigger = "scheduler" if req.get("trigger") == "scheduler" else "web"

                def _mark_waiting() -> None:
                    label = "Update New Infra" if action == "update_new_infra" else "Reset Add OA Daily"
                    _write_json(status_path, _status_payload(
                        action, "waiting", f"Menunggu proses impor lain selesai sebelum {label}...", req
                    ))

                label = "Update Data New Infra" if action == "update_new_infra" else "Reset Add OA Daily"
                _write_json(status_path, _status_payload(action, "running", f"Memproses {label}...", req))

                if action == "update_new_infra":
                    source_url = str(req.get("source_url") or "")
                    runner = JobRunner(settings, lambda s=source_url: NewInfraUpdater(settings, s))
                    result = _run_with_busy_wait(runner, "update_new_infra", trigger, _mark_waiting)
                    _write_json(status_path, _status_payload(
                        action,
                        "success",
                        f"New Infra diperbarui ({result['total']:,} baris dari tab {result.get('source_sheet', '-')}).",
                        req,
                        {
                            "source_id": result.get("source_id", ""),
                            "source_sheet": result.get("source_sheet", ""),
                            "total": result.get("total", 0),
                            "cleared_rows": result.get("cleared_rows", 0),
                            "missing_columns": result.get("missing_columns", []),
                        },
                    ))
                else:
                    runner = JobRunner(settings, lambda: AddOAReset(settings))
                    result = _run_with_busy_wait(runner, "reset_add_oa", trigger, _mark_waiting)
                    _write_json(status_path, _status_payload(
                        action,
                        "success",
                        f"Add OA Daily berhasil direset ({result['pairs_updated']} pasangan nilai).",
                        req,
                        {"total": result.get("total", 0), "pairs_updated": result.get("pairs_updated", 0)},
                    ))
                processed += 1
            except Exception as exc:  # noqa: BLE001 -- Catat status terminal lalu hapus item antrean agar tidak loop.
                if status_path is not None:
                    _write_json(status_path, _status_payload(
                        action, "failed", str(exc)[:500], req
                    ))
                req_path.unlink(missing_ok=True)
                raise
            finally:
                req_path.unlink(missing_ok=True)
    return processed
