export type FileSharing = {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
};

export function canSharePng(api: FileSharing, secure: boolean, file?: File) {
  if (!secure || typeof api.share !== "function" || typeof File === "undefined") return false;
  if (!file || !api.canShare) return true;
  try {
    return api.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function sharePng(api: FileSharing, secure: boolean, file: File) {
  if (!canSharePng(api, secure, file)) return "unsupported";
  try {
    await api.share!({ files: [file] });
    return "shared";
  } catch (error) {
    return error instanceof Error && error.name === "AbortError" ? "cancelled" : "failed";
  }
}

export function downloadPng(blob: Blob, filename: string) {
  const link = document.createElement("a");
  if (!("download" in link)) throw new Error("This browser does not support PNG downloads from the editor.");
  const url = URL.createObjectURL(blob);
  let requested = false;
  try {
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    requested = true;
  } finally {
    link.remove();
    if (requested) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    else URL.revokeObjectURL(url);
  }
}
