import argparse
import json
import logging
import os
import sys
from pathlib import Path

from .jobs import BusyError, JobRunner, exclusive_validation
from .settings import Settings

LOG = logging.getLogger(__name__)


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    parser = argparse.ArgumentParser(description="Import Mitra Google Sheets dari VPS")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("serve", help="Dashboard + jadwal otomatis setiap jam")
    once = sub.add_parser("once", help="Refresh satu kali dari terminal")
    once.add_argument("--dry-run", action="store_true", help="Baca dan validasi semua sumber tanpa menulis")
    once.add_argument("--trigger", choices=("cli", "web"), default="cli")
    cod = sub.add_parser("sync-cod", help="Perbarui COD 2026 tanpa mengganti header/kolom/rumus bantu")
    cod.add_argument("--dry-run", action="store_true", help="Periksa pemetaan COD tanpa menulis")
    jpp = sub.add_parser("update-jpp", help="Ganti nilai JPP dari tab ALL DATA pada Excel")
    jpp.add_argument("--file", type=Path, required=True)
    jpp.add_argument("--dry-run", action="store_true", help="Periksa Excel dan header JPP tanpa menulis")
    sub.add_parser("process-jpp-upload", help="Proses satu file dari antrean upload web yang dikonfigurasi")
    ni = sub.add_parser("update-new-infra", help="Perbarui Loker New Infra 2026 dari link/ID Google Sheets")
    ni.add_argument("--url", required=True, help="Link Google Sheets atau Spreadsheet ID export Looker")
    ni.add_argument("--dry-run", action="store_true", help="Periksa sumber dan pemetaan kolom tanpa menulis")
    oa = sub.add_parser("reset-add-oa", help="Reset nilai baseline Add OA Daily pada Daily ganti teroosss")
    oa.add_argument("--dry-run", action="store_true", help="Tampilkan nilai Add OA yang akan disalin tanpa menulis")
    sub.add_parser("process-cod-tools", help="Proses antrean Update New Infra dan Reset Add OA Daily")
    sub.add_parser("check", help="Periksa akses tujuan + semua sumber tanpa menulis")
    val_cmd = sub.add_parser("validate", help="Validasi kualitas data mitra (dropdown & kolom wajib) tanpa menulis ke Google Sheets")
    val_cmd.add_argument("--report", type=Path, default=None, help="Lokasi output file laporan JSON")
    auth = sub.add_parser("auth", help="Login Google sekali dari laptop; token dapat dipindahkan ke VPS")
    auth.add_argument("--client", required=True, type=Path, help="JSON OAuth client jenis Desktop app")
    auth.add_argument("--port", type=int, default=8765)
    auth.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    try:
        settings = Settings.load()
        if args.command == "auth":
            from google_auth_oauthlib.flow import InstalledAppFlow

            from .google_api import SCOPES
            flow = InstalledAppFlow.from_client_secrets_file(str(args.client), SCOPES)
            token = flow.run_local_server(host="127.0.0.1", port=args.port, open_browser=not args.no_browser,
                                          access_type="offline", prompt="consent", authorization_prompt_message=
                                          "Buka URL ini di browser untuk login:\n{url}")
            settings.credentials_file.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            fd = os.open(settings.credentials_file, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as handle:
                info = json.loads(token.to_json())
                info["type"] = "authorized_user"
                handle.write(json.dumps(info))
            settings.credentials_file.chmod(0o600)
            print(f"Token tersimpan di {settings.credentials_file}. Jangan masukkan ke Git.")
        elif args.command == "process-jpp-upload":
            from .jpp_queue import process_upload
            process_upload(settings)
        elif args.command == "update-new-infra":
            from .new_infra import NewInfraUpdater
            runner = JobRunner(settings, lambda: NewInfraUpdater(settings, args.url))
            result = runner.run(dry_run=args.dry_run, trigger="cli", job_type="update_new_infra")
            print(json.dumps(result, indent=2))
        elif args.command == "reset-add-oa":
            from .new_infra import AddOAReset
            runner = JobRunner(settings, lambda: AddOAReset(settings))
            result = runner.run(dry_run=args.dry_run, trigger="cli", job_type="reset_add_oa")
            print(json.dumps(result, indent=2))
        elif args.command == "process-cod-tools":
            from .cod_tools_queue import process_cod_tools
            count = process_cod_tools(settings)
            print(json.dumps({"processed": count}, indent=2))
        elif args.command == "update-jpp":
            from .jpp import JPPImport
            runner = JobRunner(settings, lambda: JPPImport(settings, args.file))
            result = runner.run(dry_run=args.dry_run, trigger="cli", job_type="update_jpp")
            print(json.dumps(result, indent=2))
        elif args.command == "serve":
            import uvicorn

            from .web import create_app
            uvicorn.run(create_app(settings), host=settings.host, port=settings.port, workers=1,
                        proxy_headers=True, forwarded_allow_ips="127.0.0.1", access_log=False)
        elif args.command == "validate":
            from .google_api import GoogleSheets
            from .settings import load_config
            from .validator import MitraValidator

            config = load_config(settings.config_path)
            api = GoogleSheets(settings.credentials_file, requests_per_minute=settings.requests_per_minute)
            report_path = args.report or settings.validation_report_path
            validator = MitraValidator(api, config, report_path=report_path)

            try:
                with exclusive_validation(settings.state_dir):
                    report = validator.run()
            except BusyError as exc:
                print(f"Error: {exc}", file=sys.stderr)
                return 2

            print(json.dumps({
                "status": report["status"],
                "total_findings": report["summary"]["total_findings"],
                "total_priority_findings": report["summary"].get("total_priority_findings", 0),
                "total_problematic_mitra": report["summary"]["total_problematic_mitra"],
                "findings_by_type": report["summary"]["findings_by_type"],
                "unverified_scopes": len(report.get("unverified_scopes", [])),
                "report_file": str(validator.report_path)
            }, indent=2))
            if report["status"] != "success":
                return 1
        else:
            from .web import make_importer
            if args.command == "check":
                importer = make_importer(settings)
                LOG.info("Memeriksa akses spreadsheet tujuan...")
                importer.api.metadata(importer.target)
                LOG.info("Akses baca tujuan OK. Memeriksa semua sumber; tidak ada sel yang diubah.")
                result = importer.run(dry_run=True)
            else:
                if args.command == "sync-cod":
                    from .cod import make_cod_importer
                    runner = JobRunner(settings, lambda: make_cod_importer(settings))
                    result = runner.run(dry_run=args.dry_run, trigger="cli", job_type="sync_cod")
                else:
                    runner = JobRunner(settings, lambda: make_importer(settings))
                    result = runner.run(dry_run=args.dry_run, trigger=getattr(args, "trigger", "cli"),
                                        job_type="dry_run" if args.dry_run else "normal")
            print(json.dumps(result, indent=2))
    except BusyError as exc:
        print(str(exc), file=sys.stderr)
        return 2
    except Exception as exc:  # noqa: BLE001 -- CLI boundary: report a failed job and return a nonzero code.
        print(f"Gagal: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

