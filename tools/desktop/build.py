"""Build the desktop ZIP from a verified GitHub release tarball. Python 3.9+."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tarfile
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from compact import compact_archive, compact_text

HERE = Path(__file__).resolve().parent
FILES = re.compile(
    r'package/(?:CONTRIBUTING\.md|LICENSE|LUCIDE-LICENSE\.txt|README(?:\.zh-CN)?\.md|'
    r'package\.json|(?:cli|server|verify)\.mjs|public/[\w-]+\.(?:js|html|css)|'
    r'skills/crew-audit/(?:SKILL\.md|tools\.mjs))'
)


# Use the checked-out package allowlist, never the downloaded package's file list.
LISTED = {
    "package/" + item
    for item in json.loads((HERE.parent.parent / "package.json").read_text(encoding="utf8"))["files"]
    if re.fullmatch(r"lib/(?:[a-z]+\.mjs|icons\.json)", item)
    or item in {"tools/replay/desks.js", "tools/trace/pixel-crew-replay/scripts/parse.mjs"}
    or re.fullmatch(r"docs/[a-z0-9-]+\.(md|png|gif|svg)", item)
}


def build(source, output, digest, cli=None):
    if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected tarball SHA-256")
    entries, modes = {}, {}
    with tarfile.open(source, 'r:gz') as archive:
        for member in archive:
            if not member.isfile() or (member.name not in LISTED and not FILES.fullmatch(member.name)):
                raise ValueError(member.name)
            name = member.name.removeprefix('package/')
            if name in entries:
                raise ValueError(name)
            entries[name] = archive.extractfile(member).read()
            modes[name] = member.mode & 0o777
    pkg = json.loads(entries['package.json'])
    if pkg['name'] != 'pixel-crew' or pkg.get('dependencies') or 'cli.mjs' not in entries:
        raise ValueError("Expected a self-contained Pixel Crew package")
    if 'public/guide.html' in entries:
        # Rebuilding a desktop ZIP from the lightweight CLI archive requires
        # matching, explicitly listed docs in this checkout.
        for name in ['README.md', 'README.zh-CN.md', *sorted(
            item.removeprefix('package/') for item in LISTED if item.startswith("package/docs/")
        )]:
            full = (HERE.parent.parent / name).read_bytes()
            if name.endswith('.md'):
                if entries.get(name) not in (full, compact_text(name, full)):
                    raise ValueError('Mismatched documentation: ' + name)
            elif entries.get(name, full) != full:
                raise ValueError('Mismatched media: ' + name)
            entries[name] = full
    if cli:
        compact_archive(entries, modes, cli)
    entries = {'office/' + name: data for name, data in entries.items()}
    if 'office/public/guide.html' in entries:
        guide = entries['office/public/guide.html']
        if b'data-kit-hero' in guide:
            # Build from reviewed sources. Keep generated tools out of the CLI
            # and include only the named pages, even in a dirty checkout.
            with TemporaryDirectory() as tmp:
                subprocess.run(['node', str(HERE / 'kit.mjs'), tmp], input=guide, check=True)
                entries['START-HERE.html'] = (Path(tmp) / 'START-HERE.html').read_bytes()
                for name in ['review', 'sessions', 'trace', 'replay', 'compare', 'issue', 'actions']:
                    file = 'tools/' + name + '.html'
                    entries[file] = (Path(tmp) / file).read_bytes()
        else:
            entries['START-HERE.html'] = guide
    entries['START-HERE.txt'] = (HERE / 'START-HERE.txt').read_text(encoding='utf8').encode()
    # Source launches use the checkout's .data/. Installed offices use the CLI default.
    launch = 'office/cli.mjs' + (' --open' if b'--open' in entries['office/cli.mjs'] else '')
    for name in ['Start.cmd', 'Start.command']:
        text = (HERE.parent.parent / name).read_text(encoding='utf8')
        args = 'cli.mjs --open --data .data'
        if text.count(args) != 1:
            raise ValueError('Unexpected source launcher: ' + name)
        text = text.replace(args, launch)
        entries[name] = (text.replace('\n', '\r\n') if name.endswith('.cmd') else text).encode()
    with ZipFile(output, 'w') as bundle:
        for name, data in sorted(entries.items()):
            item = ZipInfo('Pixel Crew/' + name)
            item.create_system = 3
            item.external_attr = (0o100755 if name == 'Start.command' else 0o100644) << 16
            bundle.writestr(item, data, compress_type=ZIP_DEFLATED)
    print(pkg['version'], hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('sha256')
    parser.add_argument('--cli', type=Path, help='Also write a lightweight command-line tarball')
    args = parser.parse_args()
    build(args.source, args.output, args.sha256, args.cli)
