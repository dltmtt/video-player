// State shared between modules
export const state = {
  // Signature of the loaded video, identifying it in IndexedDB
  videoId: undefined,
  // Name, file handle (if any) and playlist (if opened from a folder) of the
  // loaded video
  currentVideo: null,
};
