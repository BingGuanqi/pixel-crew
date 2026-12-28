"""Compare release contents with a local build, independent of compressor version."""
from pathlib import Path
import sys
import tarfile
from zipfile import ZipFile


def contents(path):
    files = {}

    def add(name, data, mode):
        if name in files:
            raise ValueError(f"Duplicate archive entry: {name}")
        files[name] = (data, mode & 0o111)

    if path.suffix == ".tgz":
        with tarfile.open(path, "r:gz") as archive:
            for member in archive:
                if not member.isfile():
                    raise ValueError("Expected regular files in npm package")
                add(member.name, archive.extractfile(member).read(), member.mode)
    else:
        with ZipFile(path) as archive:
            for item in archive.infolist():
                mode = item.external_attr >> 16
                if mode >> 12 != 8:
                    raise ValueError("Expected regular files in desktop ZIP")
                add(item.filename, archive.read(item), mode)
    return files


def compare(local, published):
    expected = contents(local)
    actual = contents(published)
    changed = sorted(name for name in expected.keys() | actual.keys()
                     if expected.get(name) != actual.get(name))
    if changed:
        raise ValueError(f"{published.name} differs from the build: {changed!r}")
    print(f"{published.name} matched {len(actual)} files")


if __name__ == "__main__":
    package, desktop, release = map(Path, sys.argv[1:])
    compare(package, release / "pixel-crew.tgz")
    compare(desktop, release / "pixel-crew-desktop.zip")
