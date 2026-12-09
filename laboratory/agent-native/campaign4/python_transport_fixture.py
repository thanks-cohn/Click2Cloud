"""Fixed local responder and independent readback for the archived Python client."""

from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

PAYLOAD = bytes(range(64))
DIGEST = sha256(PAYLOAD).hexdigest()


def respond(mode):
    for line in sys.stdin:
        message = json.loads(line)
        request = message.get("input", {}).get("request", {})
        if message.get("method") != "execute" or request.get("operation") != "read":
            answer = {"state": "failed", "error": {"code": "AUTHORIZATION_DENIED"}}
        else:
            answer = {"state": "available", "data": {"state": "completed", "result": {
                "bytesBase64": b64encode(PAYLOAD).decode(), "sha256": DIGEST if mode == "exact" else "0" * 64}}}
        print(json.dumps(answer | {"apiVersion": "1.0.0"}), flush=True)


def observe():
    from redown import Client, RedownError

    with TemporaryDirectory() as directory:
        output = Path(directory) / "synthetic.bin"
        argv = [sys.executable, "-B", __file__]
        with Client(argv + ["exact"], timeout=2) as client:
            try:
                client.execute("upload", idempotency_key="synthetic-write")
            except RedownError as error:
                assert error.code == "AUTHORIZATION_DENIED"
            else:
                raise AssertionError("Wrong fixture scope was admitted")
            client.download({"key": "sample"}, output)
            assert output.read_bytes() == PAYLOAD
            assert sha256(output.read_bytes()).hexdigest() == DIGEST
        output.unlink()
        with Client(argv + ["mismatch"], timeout=2) as client:
            try:
                client.download({"key": "sample"}, output)
            except RedownError as error:
                assert error.code == "VERIFICATION_DISAGREEMENT" and not output.exists()
            else:
                raise AssertionError("Digest disagreement was accepted")
    print(json.dumps({"fixtureBytes": 64, "readbackSha256": DIGEST, "upload": "AUTHORIZATION_DENIED",
                      "wrongReadback": "VERIFICATION_DISAGREEMENT", "mismatchCreatedFile": False}, sort_keys=True))


if __name__ == "__main__":
    if sys.argv[1:] == ["observe"]:
        observe()
    elif len(sys.argv) == 2 and sys.argv[1] in {"exact", "mismatch"}:
        respond(sys.argv[1])
    else:
        raise SystemExit(2)
