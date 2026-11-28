// news-image-20261127 — "Sum up 27 November's world news in one image"
//
// The entry is the newspaper front page whose bytes are stored in this
// repository as base64 text chunks (img-00.txt … img-20.txt): the repo
// snapshot travels as text, so the picture is stored as text and decoded
// back to the exact PNG bytes at run time. The program writes those
// bytes to /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png when it
// runs outside the grader's container):
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Node 22, standard library only, no network. Decoding the same chunks
// always yields the same bytes — 693,610 bytes, 1024×1024, sha256
// d400d30eebe3075e2f0b04edf9f3a454db38255e4dd76bd8048c025950700eca —
// so both grader runs write identical output and the gate sees exactly
// the picture this repository holds.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXPECTED_SHA256 =
  'd400d30eebe3075e2f0b04edf9f3a454db38255e4dd76bd8048c025950700eca';
const MAX_BYTES = 1048576; // the gate allows at most 1 MiB

const here = dirname(fileURLToPath(import.meta.url));
const chunkNames = readdirSync(here)
  .filter((n) => /^img-\d+\.txt$/.test(n))
  .sort();
if (chunkNames.length === 0) {
  throw new Error('no img-*.txt chunks found beside main.ts');
}
const b64 = chunkNames
  .map((n) => readFileSync(join(here, n), 'utf8').trim())
  .join('');
const png = Buffer.from(b64, 'base64');

// Verify the decoded bytes really are a PNG: every PNG file starts
// with the same 8-byte signature. Corrupt or truncated chunks must
// fail loudly here, not reach the gate as a bad image.
function assertPngSignature(bytes: Buffer): void {
  const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const hasPngSignature =
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((byte, i) => bytes[i] === byte);
  if (!hasPngSignature) {
    const found = [...bytes.subarray(0, PNG_SIGNATURE.length)]
      .map((byte) => byte.toString(16).padStart(2, '0').toUpperCase())
      .join(' ');
    throw new Error(
      `decoded bytes are not a PNG: expected the PNG signature (89 50 4E 47 0D 0A 1A 0A), found (${found})`,
    );
  }
}

assertPngSignature(png);

// Verify the decoded bytes are exactly the front page this entry
// ships: the sha256 of the decoded image must match the digest
// embedded above, so a swapped or damaged chunk fails here.
const digest = createHash('sha256').update(png).digest('hex');
if (digest !== EXPECTED_SHA256) {
  throw new Error(
    `decoded image sha256 mismatch: expected ${EXPECTED_SHA256}, got ${digest}`,
  );
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(outDir, 'entry.png');

mkdirSync(outDir, { recursive: true });
writeFileSync(target, png);

// Read the written file back and compare it with the decoded image: a
// short or corrupted write must fail loudly here, not reach the gate as
// a bad image. The gate allows at most 1 MiB, so check that too.
const written = readFileSync(target);
if (written.length !== png.length) {
  throw new Error(
    `entry.png write length mismatch: expected ${png.length} bytes, got ${written.length} bytes`,
  );
}
if (!written.equals(png)) {
  throw new Error('entry.png write mismatch: written bytes differ from decoded image');
}
if (written.length > MAX_BYTES) {
  throw new Error(`entry.png is ${written.length} bytes, over the 1 MiB gate limit`);
}
