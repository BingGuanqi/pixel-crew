"""CLI docs keep local text, with explicit GitHub links for desktop media."""
from gzip import GzipFile
from io import BytesIO
from pathlib import PurePosixPath
import re
import tarfile

GITHUB = "https://github.com/BingGuanqi/pixel-crew/blob/main/"


def compact_text(name, data):
    text = data.decode("utf8")
    # No remote images or automatic requests when rendering offline Markdown.
    text = re.sub(
        r'<picture>.*?<img src="([^"]+)" alt="([^"]+)".*?</picture>',
        r'[\2](\1)', text, flags=re.S
    )
    text = re.sub(r'\[!\[([^\]]+)\]\([^)]+\)\]', r'[\1]', text)

    def link(match):
        target = PurePosixPath(name).parent / match[2]
        return f'[{match[1]} ↗]({GITHUB}{target})'

    text = re.sub(r'!?\[([^\]]+)\]\(((?:docs/)?[\w-]+\.(?:png|gif))\)', link, text)
    return text.encode("utf8")


def compact_archive(entries, mode, output):
    with output.open('wb') as out, GzipFile(
        filename='', mode='wb', fileobj=out, mtime=0
    ) as compressed, tarfile.open(fileobj=compressed, mode='w') as package:
        for name, data in entries.items():
            if name.endswith(('.gif', '.png')):
                continue
            if name.endswith('.md'):
                data = compact_text(name, data)
            member = tarfile.TarInfo('package/' + name)
            member.mode = mode[name]
            member.size = len(data)
            package.addfile(member, BytesIO(data))
