import { exportZip } from "@/lib/server/exporter";
import { ymd } from "@/lib/dates";

export async function GET() {
  const buf = await exportZip();
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="Bethel-vault-${ymd(new Date())}.zip"`, "Cache-Control": "no-store" },
  });
}
