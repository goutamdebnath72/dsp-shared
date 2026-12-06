// src/profilePicture.selftest.ts
// Run: npm test      (or: npx tsx src/profilePicture.selftest.ts)
// Tests the picture check on invented bytes (never a real person's picture).
import { MAX_PICTURE_BYTES, sniffImage } from "./profilePicture";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };
const done = () => { console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1); };

const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0); png.set([0, 0, 2, 0], 16); png.set([0, 0, 1, 0x80], 20);
ok("a PNG is read with its width and height", JSON.stringify(sniffImage(png)) === JSON.stringify({ mime: "image/png", width: 512, height: 384 }));

// a JPEG: start, an APP0 segment of 16 bytes, then a start-of-frame segment (height 300, width 200)
const jpg = new Uint8Array(40); jpg.set([0xff, 0xd8, 0xff, 0xe0, 0, 16], 0); jpg.set([0xff, 0xc0, 0, 17, 8, 0x01, 0x2c, 0x00, 0xc8], 20);
ok("a JPEG is read with its width and height from its first frame", JSON.stringify(sniffImage(jpg)) === JSON.stringify({ mime: "image/jpeg", width: 200, height: 300 }));

const webp = new Uint8Array(40); webp.set([0x52, 0x49, 0x46, 0x46], 0); webp.set([0x57, 0x45, 0x42, 0x50], 8);
ok("a WebP is accepted", sniffImage(webp)?.mime === "image/webp");
ok("a text file, an empty file and a file too big are refused", sniffImage(new TextEncoder().encode("this is not a picture at all, just words")) === null && sniffImage(new Uint8Array(0)) === null && sniffImage(new Uint8Array(MAX_PICTURE_BYTES + 1)) === null);
ok("a JPEG with no frame header is refused", sniffImage(new Uint8Array([0xff, 0xd8, ...new Array(40).fill(0)])) === null);
done();
