export type HomeVideoExtension = ".mp4" | ".webm";

const WEBM_EBML_HEADER = [0x1a, 0x45, 0xdf, 0xa3];

export function getSafeHomeVideoExtension(
  mimeType: string,
  header: Uint8Array,
): HomeVideoExtension | null {
  if (
    mimeType === "video/mp4" &&
    header.length >= 8 &&
    String.fromCharCode(header[4], header[5], header[6], header[7]) === "ftyp"
  ) {
    return ".mp4";
  }

  if (
    mimeType === "video/webm" &&
    WEBM_EBML_HEADER.every((byte, index) => header[index] === byte)
  ) {
    return ".webm";
  }

  return null;
}

