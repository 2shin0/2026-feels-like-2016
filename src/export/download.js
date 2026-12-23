export const DOWNLOAD_NAME = '2026-feels-like-2016.mp4';

// Keep exactly one result URL. The view disconnects the video before clearing
// it; replacing photos or leaving the page releases the result from memory.
export function createResultUrl({ createUrl = blob => URL.createObjectURL(blob), revokeUrl = url => URL.revokeObjectURL(url) } = {}) {
  let current;
  return {
    set(blob) {
      if (current?.blob === blob) return current.url;
      this.clear();
      const url = createUrl(blob);
      current = { blob, url };
      return url;
    },
    clear() {
      if (current) revokeUrl(current.url);
      current = undefined;
    },
  };
}
