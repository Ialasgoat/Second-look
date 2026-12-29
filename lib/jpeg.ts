/**
 * Removes camera metadata (location, time, device) from a JPEG by dropping its
 * APP1-APP15 and comment segments. Returns null if the file is not a JPEG.
 */
export function stripMetadata(buf: Buffer): Buffer | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const keep: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xda) { keep.push(buf.subarray(i)); return Buffer.concat(keep); }
    const end = i + 2 + buf.readUInt16BE(i + 2);
    if (end > buf.length) return null;
    const personal = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!personal) keep.push(buf.subarray(i, end));
    i = end;
  }
  return null;
}
