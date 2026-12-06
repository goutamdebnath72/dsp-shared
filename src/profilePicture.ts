// src/profilePicture.ts   (dsp-shared)
//
// What the three apps accept as a person's picture, decided from the file's own first bytes (never from its name): a JPEG, PNG or WebP of at most 200 KB.
// Pure: no database, no screen, no framework, so the browser code and the server code can both use it. The width and height are read where the format gives them cheaply.
// ONE picture per person for all three apps: it lives in the row `ess.profile_photo` (ticket_no, mime, bytes, updated_at), and every app reads and writes that row through profilePictureRoute.ts.
// Exports: sniffImage, MAX_PICTURE_BYTES, PictureMime, PictureKind. Tested by profilePicture.selftest.ts.

/** The most a stored picture may weigh. The same figure is a CHECK on the table. (The cropped picture the screens send is about 10-20 KB.) */
export const MAX_PICTURE_BYTES = 204800;
export type PictureMime = "image/jpeg" | "image/png" | "image/webp";
export interface PictureKind {
  mime: PictureMime;
  width: number;
  height: number;
}

/** The kind and size of a picture, or null when it is not a JPEG, PNG or WebP, is empty, or is over 200 KB. */
export function sniffImage(b: Uint8Array): PictureKind | null {
  if (b.length < 24 || b.length > MAX_PICTURE_BYTES) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { mime: "image/png", width: v.getUint32(16), height: v.getUint32(20) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    // walk the JPEG's segments to the first start-of-frame, which holds the size
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { mime: "image/jpeg", width: (b[i + 7] << 8) | b[i + 8], height: (b[i + 5] << 8) | b[i + 6] };
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return null;
  }
  const ascii = (from: number, n: number) => String.fromCharCode(...b.slice(from, from + n));
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return { mime: "image/webp", width: 0, height: 0 };
  return null;
}
