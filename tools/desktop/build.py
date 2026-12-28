"""Build the desktop ZIP from a verified GitHub release tarball. Python 3.9+."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tarfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
FILES = re.compile(
    r'package/(?:LICENSE|LUCIDE-LICENSE\.txt|README(?:\.zh-CN)?\.md|'
    r'(?:icons|package)\.json|[a-z]+\.mjs|public/[\w-]+\.(?:js|html|css)|'
    r'skills/crew-audit/(?:SKILL\.md|tools\.mjs))'
)


def build(source, output, digest):
    if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected tarball SHA-256")
    entries = {}
    with tarfile.open(source, 'r:gz') as archive:
        for member in archive:
            if not member.isfile() or not FILES.fullmatch(member.name):
                raise ValueError(member.name)
            name = 'office/' + member.name.removeprefix('package/')
            if name in entries:
                raise ValueError(name)
            entries[name] = archive.extractfile(member).read()
    pkg = json.loads(entries['office/package.json'])
    if pkg['name'] != 'pixel-crew' or pkg.get('dependencies') or 'office/cli.mjs' not in entries:
        raise ValueError("Expected a self-contained Pixel Crew package")
    for name in ['Start.cmd', 'Start.command', 'START-HERE.txt']:
        text = (HERE / name).read_text(encoding='utf8')
        entries[name] = (text.replace('\n', '\r\n') if name.endswith('.cmd') else text).encode()
    with ZipFile(output, 'w') as bundle:
        for name, data in sorted(entries.items()):
            item = ZipInfo('Pixel Crew/' + name)
            item.create_system = 3
            item.external_attr = (0o100755 if name == 'Start.command' else 0o100644) << 16
            bundle.writestr(item, data, compress_type=ZIP_DEFLATED)
    print(pkg['version'], hashlib.sha256(output.read_bytes()).hexdigest(), output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('sha256')
    args = parser.parse_args()
    build(args.source, args.output, args.sha256)
