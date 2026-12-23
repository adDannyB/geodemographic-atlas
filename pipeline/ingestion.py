"""Download verified source snapshots into a local cache."""

from datetime import datetime, timezone
from hashlib import file_digest
import json
from pathlib import Path
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen


def acquire(source: dict, directory: Path, offline: bool) -> tuple[Path, dict]:
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / source["filename"]
    stamp = path.with_suffix(path.suffix + ".json")
    if not path.exists():
        if offline:
            raise FileNotFoundError(f"Quelldatei fehlt im Offline-Cache: {path}")
        request = Request(source["url"], headers={"User-Agent": "GeoDemographicAtlas/0.1"})
        with NamedTemporaryFile(dir=directory, delete=False) as temporary:
            pending = Path(temporary.name)
            try:
                with urlopen(request, timeout=90) as response:
                    copyfileobj(response, temporary)
                temporary.flush()
                verify(pending, source)
                pending.replace(path)
            finally:
                pending.unlink(missing_ok=True)
        stamp.write_text(json.dumps({"retrieved_at": datetime.now(timezone.utc).isoformat()}))
    verify(path, source)
    metadata = json.loads(stamp.read_text()) if stamp.exists() else {"retrieved_at": None}
    return path, {**source, **metadata}


def verify(path: Path, source: dict) -> None:
    with path.open("rb") as stream:
        actual = file_digest(stream, "sha256").hexdigest()
    if actual != source["sha256"]:
        raise ValueError(f"SHA-256 stimmt für {source['filename']} nicht: {actual}")
