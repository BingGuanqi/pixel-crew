import { deskArt, deskCover, stillCover } from "./card.js";

// A small, uncompressed ZIP for three generated text files. Fixed paths
// and a constant DOS date keep local paths and timestamps out of the archive.
export function deskZip({ animation, still, markdown }) {
  return zipTextFiles([
    ["pixel-crew.svg", animation],
    ["pixel-crew-still.svg", still],
    ["embed.md", markdown],
  ]);
}

export function zipTextFiles(files) {
  const encoder = new TextEncoder();
  const contents = [],
    directory = [];
  let offset = 0;
  for (const [filename, text] of files) {
    const name = encoder.encode(filename);
    const body = encoder.encode(text);
    let crc = 0xffffffff;
    for (const byte of body) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++)
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, ~crc, true);
    local.setUint32(18, body.length, true);
    local.setUint32(22, body.length, true);
    local.setUint16(26, name.length, true);
    contents.push(local, name, body);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
    central.setUint32(42, offset, true);
    directory.push(central, name);
    offset += 30 + name.length + body.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(
    12,
    directory.reduce((n, bytes) => n + bytes.byteLength, 0),
    true,
  );
  end.setUint32(16, offset, true);
  return new Blob([...contents, ...directory, end], {
    type: "application/zip",
  });
}

export function deskFiles(trace, en, faces) {
  const animation = deskCover(trace, deskArt(faces), en);
  const still = stillCover(animation);
  const { count, elapsed, overlap } = trace;
  const calls = en
    ? count + (count === 1 ? " call" : " calls")
    : count + " 次调用";
  const span = (elapsed / 1000).toFixed(3);
  const parallel = (overlap / 1000).toFixed(3);
  const caption = en
    ? calls + " · " + span + " s to delivery · " + parallel + " s in parallel"
    : calls + " · " + span + " 秒交付 · " + parallel + " 秒并行";
  const alt = en
    ? "Each desk lights up during its agent’s model calls."
    : "每个工位在对应员工调用模型时亮起。";
  const markdown = `<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-still.svg">
  <img src="pixel-crew.svg" alt="${alt}">
</picture>

[Pixel Crew](https://github.com/BingGuanqi/pixel-crew) · ${caption}
`;
  return { animation, still, markdown, caption, alt };
}
