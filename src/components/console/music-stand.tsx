import { useEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { MathUtils, PlaneGeometry, SRGBColorSpace, TextureLoader } from "three";
import { assemblyProgress } from "@/lib/piano-goal";
import type { Layout } from "./placement";
import { Block } from "./shapes";
import { SavingsNote } from "./savings-note";
import {
  grandYaw,
  pageHeight,
  pageWidth,
  scorePoint,
  scoreTilt,
  type View,
} from "./views";

function Page({ side }: { side: -1 | 1 }) {
  const page = side === -1 ? 1 : 2;
  const texture = useLoader(TextureLoader, "/piano/score-" + page + ".webp");
  const paper = useMemo(() => {
    const geometry = new PlaneGeometry(pageWidth, pageHeight, 32);
    const vertices = geometry.attributes.position;
    // A gentle bow from the book's gutter out to each loose edge.
    for (let i = 0; i < vertices.count; i++) {
      const u = geometry.attributes.uv.getX(i);
      const x = side === 1 ? u : 1 - u;
      vertices.setZ(i, 0.058 * Math.sin(Math.PI * x ** 0.63));
    }
    geometry.computeVertexNormals();
    return geometry;
  }, [side]);
  useEffect(() => () => paper.dispose(), [paper]);
  return (
    <group name={"page-" + page} position={[(side * pageWidth) / 2, 0, 0]}>
      <Block
        at={[0, 0, -0.043]}
        size={[pageWidth - 0.008, pageHeight, 0.078]}
        color="#f0dab6"
      />
      <mesh geometry={paper}>
        <meshBasicMaterial map={texture} map-colorSpace={SRGBColorSpace} />
      </mesh>
    </group>
  );
}

export function MusicStand({
  layout,
  view,
  preview,
}: {
  layout: Layout;
  view: View;
  preview: number | null;
}) {
  const width = 2 * pageWidth;
  const edge = -pageHeight / 2;
  // Once the case is assembled, unfold the rack about its lower hinge.
  const open = MathUtils.smoothstep(assemblyProgress(preview), 0.68, 0.81);
  return (
    <>
      <group
        visible={open > 0}
        position={scorePoint(0, edge)}
        rotation={[
          MathUtils.lerp(-Math.PI / 2, -scoreTilt, open),
          grandYaw,
          0,
          "YXZ",
        ]}
      >
        <group position={[0, -edge, 0]}>
          <Block
            at={[0, -0.24, -0.24]}
            size={[width + 0.53, pageHeight - 0.27, 0.14]}
            color="#251e2e"
            radius={0.05}
          />
          <Block
            at={[0, edge - 0.1, 0.014]}
            size={[width + 0.92, 0.16, 0.68]}
            color="#1c1927"
            radius={0.045}
          />
          <Block
            at={[0, edge - 0.07, 0.36]}
            size={[width + 0.83, 0.024, 0.018]}
            color="#cc9650"
          />
          <group name="sheet-music">
            <Block
              at={[0, 0, -0.125]}
              size={[width + 0.105, pageHeight + 0.08, 0.08]}
              color="#663139"
              radius={0.03}
            />
            <Page side={-1} />
            <Page side={1} />
          </group>
        </group>
      </group>
      <SavingsNote layout={layout} view={view} preview={preview} />
    </>
  );
}
