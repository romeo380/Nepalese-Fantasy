export function isValidApkBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 1024 * 1024) return false;
  // Android APK files are ZIP archives starting with PK\x03\x04
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

export interface ApkDownloadCallbacks {
  onProgress?: (pct: number | null) => void;
  onError?: (message: string) => void;
}

export async function downloadAndroidApk(callbacks?: ApkDownloadCallbacks): Promise<boolean> {
  try {
    callbacks?.onProgress?.(0);
    const res = await fetch(`/downloads/NepaleseFantasy.apk?v=${Date.now()}`, {
      credentials: 'include',
      cache: 'no-store',
    });

    if (!res.ok) {
      callbacks?.onError?.(
        `APK download failed (HTTP ${res.status}). Open the app directly in Chrome or download from GitHub Releases.`,
      );
      return false;
    }

    const total = Number(res.headers.get('content-length') ?? 0);
    let bytes: Uint8Array;
    let blobBuffer: ArrayBuffer;

    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          if (total > 0) {
            callbacks?.onProgress?.(Math.min(99, Math.round((received / total) * 100)));
          } else {
            callbacks?.onProgress?.(null);
          }
        }
      }

      blobBuffer = new ArrayBuffer(received);
      bytes = new Uint8Array(blobBuffer);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
    } else {
      blobBuffer = await res.arrayBuffer();
      bytes = new Uint8Array(blobBuffer);
    }

    if (!isValidApkBytes(bytes)) {
      callbacks?.onError?.(
        'Server returned a web page instead of the APK binary (common inside embedded frames or unauthenticated sessions). Open the Shared App URL directly in Chrome, or download NepaleseFantasy.apk from GitHub Releases.',
      );
      return false;
    }

    const blob = new Blob([blobBuffer], { type: 'application/vnd.android.package-archive' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = 'NepaleseFantasy.apk';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    callbacks?.onProgress?.(100);
    return true;
  } catch {
    callbacks?.onError?.(
      'Unable to download APK cleanly from this view. Open the Shared App URL directly in Chrome or download from GitHub Releases.',
    );
    return false;
  }
}
