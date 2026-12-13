import { readLocalCrest } from "../../../../local-club-files.mts";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const bytes = await readLocalCrest((await params).file);
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/svg+xml",
      "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-cache",
    },
  });
}
