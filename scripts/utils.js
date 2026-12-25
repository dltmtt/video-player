export function clamp(min, value, max) {
  return Math.min(Math.max(value, min), max);
}

// Convert seconds to time in format (h:)mm:ss
// Use https://tc39.es/proposal-temporal/docs/duration.html when available
export function secondsToTime(seconds) {
  return new Date(seconds * 1000).toISOString().substring(seconds >= 3600 ? 12 : 14, 19);
}

export function millisecondsToTimeOfDay(milliseconds) {
  return new Date(milliseconds).toLocaleTimeString([], {
    timeStyle: "short",
  });
}

export async function computeFileSignature(
  file,
  chunkSize = 1024 * 1024, // 1 MB
  algorithm = "SHA-1", // Prefer speed over security
) {
  // Get the first and last chunk of the file
  const firstPart = file.slice(0, chunkSize);
  const lastPart = file.slice(-chunkSize);

  // Read the file chunks as array buffers
  const chunksData = await Promise.all([firstPart.arrayBuffer(), lastPart.arrayBuffer()]);

  // Create a buffer for the file size
  const sizeBuffer = new ArrayBuffer(8);
  new DataView(sizeBuffer).setBigUint64(0, BigInt(file.size));

  // Concatenate the array buffers and the file size buffer
  const combined = new Uint8Array(
    chunksData[0].byteLength + chunksData[1].byteLength + sizeBuffer.byteLength,
  );
  combined.set(new Uint8Array(chunksData[0]), 0);
  combined.set(new Uint8Array(chunksData[1]), chunksData[0].byteLength);
  combined.set(new Uint8Array(sizeBuffer), chunksData[0].byteLength + chunksData[1].byteLength);

  // Hash the combined buffer
  const hash = await crypto.subtle.digest(algorithm, combined);

  // Convert the hash to a hex string
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// "Episode 1.mp4" → "Episode 1"
export function removeExtension(fileName) {
  return fileName.replace(/\.[^.]+$/, "");
}

// Dropped and picked files come as files, or as handles in Chromium
export async function toFile(fileOrHandle) {
  return "getFile" in fileOrHandle ? fileOrHandle.getFile() : fileOrHandle;
}
