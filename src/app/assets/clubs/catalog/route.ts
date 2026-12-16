import { loadLocalClubs } from "../../../local-club-files.mts";

async function catalogJson() {
  "use cache";
  const data = loadLocalClubs();
  return data ? JSON.stringify(data) : null;
}

export async function GET() {
  const json = await catalogJson();
  if (!json) return new Response(null, { status: 404 });
  return new Response(json, { headers: {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=3600, must-revalidate",
  } });
}
