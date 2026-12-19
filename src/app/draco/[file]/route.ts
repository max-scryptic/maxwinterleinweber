import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Scan 03 uses Draco. Publish the bundled Three.js decoders at build time
// so the studio can load all three scans without a third-party CDN.
const decoders = [
  "draco_decoder.wasm",
  "draco_wasm_wrapper.js",
  "draco_decoder.js",
];

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return decoders.map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (!decoders.includes(file)) return new Response(null, { status: 404 });
  const folder = "node_modules/three/examples/jsm/libs/draco/gltf";
  const data = await readFile(join(process.cwd(), folder, file));
  return new Response(data, {
    headers: {
      "Content-Type": file.endsWith(".wasm")
        ? "application/wasm"
        : "text/javascript",
      Link: '</licenses/draco.txt>; rel="license"',
    },
  });
}
