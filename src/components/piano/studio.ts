import * as THREE from "three";

// A studio reflected in the lacquer. The long overhead strips pick out the
// bevels and the vertical panels move across the bent rim as the camera turns.
export function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.18, 0.19, 0.22);
  const plane = new THREE.PlaneGeometry();
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    power: number,
  ) {
    const surface = new THREE.MeshBasicMaterial({
      color: new THREE.Color(power, power * 0.982, power * 0.95),
    });
    const light = new THREE.Mesh(plane, surface);
    light.position.set(x, y, z);
    light.scale.set(w, h, 1);
    light.lookAt(0, 0, 0);
    room.add(light);
  }
  panel(0, 5, 0.001, 9, 4, 1.2);
  panel(-4, 2, 1, 2, 5, 4);
  panel(3, 1, -4, 1.2, 6, 3);
  panel(4, 2, 2, 3, 0.35, 6);
  panel(0, 1, 5, 5, 1, 1.8);
  panel(0, -4, 0.001, 14, 14, 0.42);
  panel(-3.5, 2, -3.2, 0.58, 5, 3.6);
  panel(-3.5, -2, 3, 2, 2, 0.86);
  panel(4, -1.5, -3.5, 0.8, 3, 2.7);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.01, 0.1, 20);
  generator.dispose();
  plane.dispose();
  room.children.forEach((child) =>
    (
      child as THREE.Mesh<THREE.PlaneGeometry, THREE.Material>
    ).material.dispose(),
  );
  return environment;
}

function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
  );
}

export function shadow(bench: boolean) {
  const floor = paint(768, 1024, (ctx) => {
    ctx.translate(384, 512);
    ctx.scale(240, -240);
    ctx.translate(0, -0.96);
    function ellipse(
      x: number,
      y: number,
      w: number,
      h: number,
      alpha: number,
    ) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w, h);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, `rgba(44,27,12,${alpha})`);
      gradient.addColorStop(0.45, `rgba(44,27,12,${alpha * 0.55})`);
      gradient.addColorStop(1, "rgba(44,27,12,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    if (bench) {
      ellipse(0, -0.445, 0.58, 0.38, 0.29);
      for (const x of [-0.272, 0.272])
        for (const y of [-0.582, -0.308]) ellipse(x, y, 0.098, 0.076, 0.77);
    } else {
      ellipse(-0.18, 1.38, 1.22, 1.69, 0.27);
      ellipse(0.045, 0.471, 1.3, 0.91, 0.25);
      for (const [x, y] of [
        [-0.693, 0.218],
        [0.693, 0.218],
        [-0.278, 2.502],
      ]) {
        ellipse(x, y, 0.29, 0.237, 0.32);
        ellipse(x, y, 0.11, 0.064, 0.88);
      }
    }
  });
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(3.2, 1024 / 240, 1);
  floor.position.set(0, -0.001, -0.96);
  return floor;
}

export function signature() {
  const sign = paint(1024, 256, (ctx) => {
    ctx.textAlign = "center";
    ctx.fillStyle = "#edbf6f";
    ctx.font = "96px Georgia, serif";
    ctx.fillText("STEINWAY & SONS", 512, 230);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 7;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(512, 122);
      ctx.bezierCurveTo(
        512 + side * 107,
        94,
        512 + side * 15,
        30,
        512 + side * 55,
        27,
      );
      ctx.stroke();
    }
    for (let i = -2; i <= 2; i++) ctx.fillRect(510 + i * 12, 53, 4, 56);
    ctx.fillRect(469, 50, 86, 6);
    ctx.fillRect(480, 121, 64, 6);
  });
  sign.scale.set(0.17, 0.0425, 1);
  sign.position.set(0, 0.812, -0.1728);
  return sign;
}
