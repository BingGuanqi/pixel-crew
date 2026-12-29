"""CLI docs keep local text, with explicit GitHub links for desktop media."""
from gzip import GzipFile
from io import BytesIO
from pathlib import PurePosixPath
import re
import tarfile

GITHUB = "https://github.com/BingGuanqi/pixel-crew/blob/main/"


def compact_text(name, data):
    # Keep fenced examples verbatim, including the user's local image paths.
    chunks = re.split(r"(^```[^\n]*\n.*?^```[ \t]*(?=\r?\n|$))", data.decode("utf8"), flags=re.M | re.S)
    return "".join(
        chunk if i % 2 else compact_prose(name, chunk)
        for i, chunk in enumerate(chunks)
    ).encode("utf8")


def compact_prose(name, text):
    # The adjacent summary already names each desk. Strip decorative portraits
    # before converting the remaining pictures to explicit links.
    text = re.sub(r'<picture><img [^>]*alt=""></picture> *', '', text)
    # No remote images or automatic requests when rendering offline Markdown.
    text = re.sub(
        r'<picture>.*?<img src="([^"]+)" alt="([^"]+)".*?</picture>',
        r'![\2](\1)', text, flags=re.S
    )
    text = re.sub(r'\[!\[([^\]]+)\]\([^)]+\)\]', r'[\1]', text)

    def link(match):
        target = PurePosixPath(name).parent / match[2]
        return f'[{match[1]} ↗]({GITHUB}{target})'

    text = re.sub(r'!?\[([^\]]+)\]\(((?:docs/)?[\w-]+\.(?:png|gif|svg))\)', link, text)
    return text


def compact_archive(entries, mode, output):
    with output.open('wb') as out, GzipFile(
        filename='', mode='wb', fileobj=out, mtime=0
    ) as compressed, tarfile.open(fileobj=compressed, mode='w') as package:
        for name, data in entries.items():
            if name.endswith(('.gif', '.png', '.svg')):
                continue
            if name.endswith('.md'):
                data = compact_text(name, data)
            member = tarfile.TarInfo('package/' + name)
            member.mode = mode[name]
            member.size = len(data)
            package.addfile(member, BytesIO(data))
