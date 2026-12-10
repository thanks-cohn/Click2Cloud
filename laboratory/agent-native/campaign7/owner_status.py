"""Record allowlisted observations from an already-open Chrome extensions page."""

from datetime import datetime, timezone
import json
from pathlib import Path
import platform
import re
import shutil
import sys
import tempfile

VERSION = re.compile(r"[0-9]{1,6}(?:\.[0-9]{1,6}){2,3}", re.ASCII)
CHOICES = {
    "extensionCard": ("enabled", "disabled", "absent", "unknown"),
    "reloadControl": ("visible", "absent", "unknown"),
    "errorsControl": ("visible", "absent", "unknown"),
    "errorClass": ("manifest", "module-load", "worker-registration", "side-panel", "storage", "other", "unknown"),
}
ERROR_CODES = {"shelf_open_failed", "current_read_unavailable", "storage_access_unavailable",
               "recovery_component_unavailable", "recovery_storage_unavailable"}


def version(value):
    return value if VERSION.fullmatch(value) else "unknown"


def chrome_version():
    if platform.system() != "Windows":
        return "unknown"
    import winreg
    for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
        try:
            with winreg.OpenKey(hive, r"SOFTWARE\Google\Chrome\BLBeacon") as key:
                return version(winreg.QueryValueEx(key, "version")[0])
        except OSError:
            continue
    return "unknown"


def ask(label):
    print(label, file=sys.stderr, flush=True)
    # Bound the input and discard text outside the field's allowlist.
    value = sys.stdin.readline(120)
    if not value:
        raise EOFError
    if not value.endswith("\n") and len(value) == 120:
        raise ValueError("Input exceeded 119 characters")
    return value.strip().lower()


def main():
    temp = Path(tempfile.gettempdir())
    free = shutil.disk_usage(temp).free
    row = {
        "schemaVersion": 1, "scenario": "shelf-availability", "acquisition": "OWNER_RUN",
        "tier": "owner-reported", "observedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "platform": platform.system(), "chromeRegistryVersion": chrome_version(), "temporaryVolumeFreeBytes": free,
        "chromeAboutVersion": "unknown", "extensionCardVersion": "unknown", "outcome": "BLOCKED",
        "workerRegistrationStatus": "unknown", "redownErrorCode": "unknown",
        **{field: "unknown" for field in CHOICES},
    }
    print("Read the existing ReDown card at chrome://extensions without clicking Reload or changing settings.", file=sys.stderr)
    print("Use Enter for unknown. Do not paste error messages or paths. Ctrl+C saves observations so far.", file=sys.stderr)
    try:
        if free >= 128 * 1024**2:
            row["chromeAboutVersion"] = version(ask("Running Chrome version, if already known"))
            row["extensionCardVersion"] = version(ask("Version shown on the ReDown card"))
            for field, choices in CHOICES.items():
                value = ask(field + " (" + "/".join(choices) + ")")
                row[field] = value if value in choices else "unknown"
            if row["errorClass"] == "worker-registration":
                status = ask("Chrome service worker registration status number, if shown")
                if re.fullmatch(r"[0-9]{1,3}", status, re.ASCII):
                    row["workerRegistrationStatus"] = int(status)
            code = ask("Exact ReDown error code, if displayed (" + "/".join(sorted(ERROR_CODES)) + ")")
            if code in ERROR_CODES:
                row["redownErrorCode"] = code.upper()
            row["outcome"] = "COLLECTED" if row["extensionCard"] != "unknown" else "PARTIAL"
        else:
            row["reason"] = "Temporary volume below 128 MiB. Chrome prompts were skipped."
    except (EOFError, KeyboardInterrupt, ValueError):
        row["outcome"] = "PARTIAL"
        row["reason"] = "Input ended before all fields were observed."
    data = json.dumps(row, sort_keys=True, indent=2) + "\n"
    try:
        with tempfile.NamedTemporaryFile(prefix="redown-availability-", suffix=".json", dir=temp,
                                         mode="w", encoding="utf-8", delete=False) as report:
            report.write(data)
        print(report.name, file=sys.stderr)
    except OSError:
        print("Temporary evidence write failed. Report follows on stdout.", file=sys.stderr)
    print(data, end="")
    return 0 if row["outcome"] == "COLLECTED" else 2


if __name__ == "__main__":
    raise SystemExit(main())
