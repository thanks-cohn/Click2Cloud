"""Collect a bounded ReDown unpacked-package preflight, including on Windows CMD."""

import argparse
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import platform
import re
import shutil
import stat
import tempfile

HERE = Path(__file__).resolve().parent
REFERENCES = {"16": HERE.parent / "evidence/campaign-iii", "17": HERE.parent / "evidence/campaign-iv",
              "18": HERE.parent / "evidence/campaign-v", "19": HERE.parent / "evidence/campaign-vi",
              "20": HERE.parent / "evidence/campaign-vii", "21": HERE.parent / "evidence/campaign-viii"}
RECEIPT_HASHES = {
    "21": "b25c29442c7ce30bcd38606517f5f0585864cbacc8937de8318f196198409649",
    "20": "9502d2fb7e474d1d9aa2e2870b605640d2c8cd5c5f96781a61cd7c741800ed17",
    "19": "36f537a79208572de4166ef1cbdd8e0c9b28c66ed7b4471fb7397d9ad968d520",
    "16": "fd32f25865ea6786ab6d2518231e8c4d43ba9c92f1230492a5c0bca2a4f10323",
    "17": "80771cf46f33f43c98c008949e864d05ea669e6bbe9585599989e8da50e913aa",
    "18": "3ff029cb6bdcc204f7356303dc042a9fb8416ca6c594346505c7097c65a357c2",
}
MIN_FREE = 128 * 1024**2
MAX_BYTES = 128 * 1024**2
MAX_MEMBERS = 400
REPARSE = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 1024)


def identity(data):
    return sha256(data).hexdigest()


def safe_file(path):
    mode = path.lstat()
    if not stat.S_ISREG(mode.st_mode) or mode.st_nlink != 1 or getattr(mode, "st_file_attributes", 0) & REPARSE:
        raise ValueError("Package has an unsafe member")
    return mode.st_size


def safe_directory(path):
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE:
        raise ValueError("Package root or subdirectory is a link or reparse point")


def read_reference(path, checksum, limit):
    size = safe_file(path)
    if size > limit:
        raise ValueError(f"Reference {path.name} exceeds its size limit")
    with path.open("rb") as handle:
        data = handle.read(limit + 1)
    if len(data) != size:
        raise ValueError(f"Reference {path.name} changed while reading")
    canonical = data.replace(b"\r\n", b"\n")
    if b"\r" in data and canonical.replace(b"\n", b"\r\n") != data:
        raise ValueError(f"Reference {path.name} has inconsistent line endings")
    digest = identity(canonical)
    if checksum is not None and digest != checksum:
        raise ValueError(f"Reference {path.name} differs. Expected SHA-256 {checksum}, observed {digest}")
    return canonical


def expected(reference):
    safe_directory(reference.parent)
    safe_directory(reference)
    version = next((key for key, folder in REFERENCES.items() if reference == folder), None)
    receipt = json.loads(read_reference(reference / "package.json", RECEIPT_HASHES.get(version), 64 * 1024))
    raw = read_reference(reference / "package-members.sha256", receipt["memberListSha256"], 128 * 1024)
    members = {}
    for line in raw.decode("utf-8").splitlines():
        digest, path = line.split("  ", 1)
        parts = PurePosixPath(path)
        if (path in members or parts.is_absolute() or any(part in {"", "..", "."} for part in path.split("/"))
                or not re.fullmatch(r"[0-9a-f]{64}", digest) or any(char in path for char in "\\:")):
            raise ValueError("Reference package contains an invalid path")
        members[path] = digest
    if len(members) != receipt["packageMembers"] or len(members) > MAX_MEMBERS:
        raise ValueError("Reference package count does not match")
    return receipt, members


def preflight(package, reference):
    receipt, members = expected(reference)
    return check_package(package, receipt, members)


def check_package(package, receipt, members):
    safe_directory(package.parent)
    safe_directory(package)
    allowed_directories = {str(directory) for name in members for directory in PurePosixPath(name).parents}
    actual_count = total = 0
    meta_prefix = b"export const BUILD_INFO=Object.freeze("
    queue = [package]
    while queue:
        current = queue.pop()
        for child in current.iterdir():
            name = child.relative_to(package).as_posix()
            if name in allowed_directories:
                safe_directory(child)
                queue.append(child)
                continue
            if name not in members:
                raise ValueError("Unexpected package member")
            actual_count += 1
            size = safe_file(child)
            total += size
            if total > MAX_BYTES or actual_count > MAX_MEMBERS:
                raise ValueError("Package exceeds preflight budget")
            with child.open("rb") as handle:
                data = handle.read(size + 1)
            if len(data) != size:
                raise ValueError("Package member changed while reading: " + name)
            if name == "src/build-info.mjs":
                if not data.startswith(meta_prefix) or not data.endswith(b");\n"):
                    raise ValueError("Unexpected generated metadata format")
                build = json.loads(data[len(meta_prefix):-3])
                revision = build.get("revision", "")
                if not re.fullmatch(r"[0-9a-f]{40}", revision):
                    raise ValueError("Generated package lacks a full revision")
                if build | {"revision": receipt["buildInfo"]["revision"]} != receipt["buildInfo"]:
                    raise ValueError("Package identity or version is stale")
            elif identity(data) != members[name]:
                raise ValueError("Package member differs from the supported receipt: " + name)
    if actual_count != len(members):
        raise ValueError("Package is incomplete")
    return {"members": actual_count, "bytes": total, "packageRevision": revision, "reference": receipt["buildInfo"],
            "referenceMembersSha256": receipt["memberListSha256"], "extensionId": receipt["extensionId"],
            "outcome": "PASS", "buildRevisionPolicy": "Records the literal build revision. Other metadata and all non-generated bytes match the pinned package."}


def make_plan(reference):
    receipt, members = expected(reference)
    return describe_plan(receipt, members)


def describe_plan(receipt, members):
    return {"scenario": "package-preflight", "supportedRuntime": receipt["buildInfo"]["revision"],
            "productVersion": receipt["buildInfo"]["productVersion"], "chromeExtensionVersion": receipt["buildInfo"]["extensionVersion"],
            "expectedMembers": len(members), "maxPackageBytes": MAX_BYTES, "minimumEvidenceDiskBytes": MIN_FREE,
            "actions": ["Read only dist/click2cloud from the current checkout", "Write one JSON bundle to a fresh temporary directory"],
            "effects": "No browser launch, no profile access, no network use", "abort": "Ctrl+C stops before or during the read."}


def collect(package, reference, out):
    row = {"schemaVersion": 1, "scenario": "package-preflight", "acquisition": "OWNER_RUN",
           "evidenceTier": "package-only", "platform": platform.system(),
           "plan": None, "observations": None, "outcome": "BLOCKED", "reason": None}
    try:
        receipt, members = expected(reference)
        row["plan"] = describe_plan(receipt, members)
        row["observations"] = check_package(package, receipt, members)
        row["outcome"] = "PASS"
    except KeyboardInterrupt:
        row["reason"] = "Aborted by operator."
    except (ValueError, KeyError, TypeError, AttributeError) as error:
        row["outcome"] = "FAIL"
        row["reason"] = str(error)[:240]
    except OSError:
        row["reason"] = "Could not read the reference or expected unpacked package."
    with (out / "evidence.json").open("x", encoding="utf-8", newline="\n") as handle:
        json.dump(row, handle, sort_keys=True, indent=2)
        handle.write("\n")
    print(row["outcome"], str(out / "evidence.json"))
    return row


def validate(bundle, reference):
    size = safe_file(bundle)
    if size > 16 * 1024:
        raise ValueError("Owner bundle exceeds size budget")
    row = json.loads(bundle.read_bytes())
    expected_keys = {"schemaVersion", "scenario", "acquisition", "evidenceTier", "platform", "plan", "observations", "outcome", "reason"}
    if (type(row) is not dict or set(row) != expected_keys or row["schemaVersion"] != 1
            or row["plan"] != make_plan(reference) or row["scenario"] != "package-preflight"
            or row["platform"] not in {"Windows", "Linux", "Darwin"}
            or row["acquisition"] != "OWNER_RUN" or row["evidenceTier"] != "package-only"):
        raise ValueError("Owner bundle schema or scope differs")
    if row["outcome"] != "PASS" or row["reason"] is not None:
        raise ValueError("Owner package qualification did not pass")
    proof = row["observations"]
    fields = {"members", "bytes", "packageRevision", "reference", "referenceMembersSha256",
              "extensionId", "outcome", "buildRevisionPolicy"}
    receipt, members = expected(reference)
    if (type(proof) is not dict or set(proof) != fields or proof["outcome"] != "PASS"
            or proof["reference"] != receipt["buildInfo"] or proof["members"] != len(members)
            or proof["referenceMembersSha256"] != receipt["memberListSha256"]
            or proof["extensionId"] != receipt["extensionId"]
            or proof["buildRevisionPolicy"] != "Records the literal build revision. Other metadata and all non-generated bytes match the pinned package."
            or not re.fullmatch(r"[0-9a-f]{40}", proof["packageRevision"])
            or type(proof["bytes"]) is not int or not 0 < proof["bytes"] <= MAX_BYTES):
        raise ValueError("Owner observations differ from the reviewed package scope")
    return {"status": "validated-shape", "scope": "Owner-returned report, no automatic promotion", "artifactSha256": identity(bundle.read_bytes())}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("plan", "collect", "validate"))
    parser.add_argument("--evidence", type=Path)
    parser.add_argument("--version", choices=REFERENCES, default="17")
    args = parser.parse_args()
    reference = REFERENCES[args.version]
    try:
        if args.action == "plan":
            print(json.dumps(make_plan(reference), indent=2))
        elif args.action == "validate":
            if args.evidence is None:
                raise ValueError("Supply --evidence with the file returned by the owner")
            print(json.dumps(validate(args.evidence, reference)))
        else:
            if args.evidence is not None:
                raise ValueError("Collector creates a fresh external evidence directory automatically")
            temp = Path(tempfile.gettempdir()).resolve()
            checkout = HERE.parents[2]
            if checkout in (temp, *temp.parents) or shutil.disk_usage(temp).free < MIN_FREE:
                raise ValueError("Need 128 MiB free in a temporary directory outside the checkout")
            out = Path(tempfile.mkdtemp(prefix="redown-package-preflight-"))
            return 0 if collect(checkout / "dist/click2cloud", reference, out)["outcome"] == "PASS" else 1
        return 0
    except (OSError, KeyError, ValueError, TypeError) as error:
        if args.action == "collect":
            print(json.dumps({"schemaVersion": 1, "scenario": "package-preflight", "outcome": "BLOCKED",
                              "reason": "Could not initialize or write evidence in the external temporary directory."}))
            return 3
        parser.exit(3, str(error) + "\n")


if __name__ == "__main__":
    raise SystemExit(main())
