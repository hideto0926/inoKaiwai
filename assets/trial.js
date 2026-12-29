// 体験版。アプリの立体を、そのまま書き出した形（assets/solid/*.bin.gz）で見せる
import * as THREE from './three.module.min.js';

const base = new URL('./solid/', import.meta.url);
const small = matchMedia('(max-width: 760px)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rad = Math.PI / 180;

export async function makeStage(box, tagBox, onError) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  box.prepend(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); onError?.(); });

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 1, 1000);
  scene.background = sky('#8fb4c9', '#e4e6da');
  scene.fog = new THREE.Fog('#dfe4dc', 100, 1000);
  scene.environment = light(renderer);
  scene.environmentIntensity = 0.62;
  scene.add(new THREE.HemisphereLight('#dde9f5', '#a59a78', 0.75));
  const sun = new THREE.DirectionalLight('#ffeacb', 3.3), aim = new THREE.Object3D();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  sun.shadow.intensity = 0.8;
  sun.target = aim;
  scene.add(sun, aim);

  const catalog = await (await fetch(new URL('catalog.json', base))).json();
  const byID = Object.fromEntries(catalog.map(w => [w.id, w]));
  const textures = new Map(), built = new Map(), moving = [];

  function texture(name, repeat, isColor, own = '') {
    const key = `${name}|${repeat}|${own}`;
    if (!textures.has(key)) {
      const t = new THREE.TextureLoader().load(new URL(name + '.png', base).href, () => { dirty = true; });
      t.flipY = false;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.setScalar(repeat);
      t.anisotropy = 8;
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      textures.set(key, t);
    }
    return textures.get(key);
  }

  async function bytes(name) {
    const reply = await fetch(new URL(name + '.bin.gz', base));
    if (!reply.ok) throw new Error(reply.status);
    const raw = await reply.arrayBuffer(), head = new Uint8Array(raw, 0, 2);
    // サーバーがほどいて返すこともある
    if (head[0] !== 0x1f || head[1] !== 0x8b) return raw;
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }

  /// 立体を組み立てる
  async function build(work) {
    const blob = await bytes(work.id), group = new THREE.Group();
    for (const p of work.parts) {
      const shape = new THREE.BufferGeometry(), n = p.count;
      // 軸ごとに、前との差で書いてある
      const spot = new Float32Array(n * 3), way = new Float32Array(n * 3), uv = new Float32Array(n * 2), index = p.wide ? new Uint32Array(p.index) : new Uint16Array(p.index);
      const ps = new Uint16Array(blob, p.p, n * 3), ns = new Int8Array(blob, p.n, n * 3), ts = new Uint16Array(blob, p.t, n * 2), is = new Int32Array(blob, p.i, p.index);
      for (let a = 0; a < 3; a++) for (let k = 0, sum = 0; k < n; k++) {
        sum = (sum + ps[a * n + k]) & 65535;
        spot[k * 3 + a] = sum / 65535 * p.span[a] + p.lo[a];
        way[k * 3 + a] = ns[a * n + k] / 127;
      }
      for (let a = 0; a < 2; a++) for (let k = 0, sum = 0; k < n; k++) { sum = (sum + ts[a * n + k]) & 65535; uv[k * 2 + a] = sum / 65535 * p.ts[a] + p.tl[a]; }
      for (let k = 0, sum = 0; k < p.index; k++) index[k] = sum += is[k];
      shape.setAttribute('position', new THREE.BufferAttribute(spot, 3));
      shape.setAttribute('normal', new THREE.BufferAttribute(way, 3));
      shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      shape.setIndex(new THREE.BufferAttribute(index, 1));
      const isLeaf = p.kind.startsWith('leaf'), isSpray = p.kind.startsWith('spray');
      let paint;
      if (isSpray) {
        const map = texture(p.kind, 1, true, work.id);
        paint = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
        moving.push({ id: work.id, map });
      } else {
        paint = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.rough, metalness: p.metal, side: THREE.DoubleSide });
        if (p.kind !== 'plain') paint.map = texture(p.kind, isLeaf ? 1 : p.scale, true);
        if (p.bump) paint.normalMap = texture(p.bump, p.scale, false);
        if (isLeaf) {
          const shades = new Uint8Array(blob, p.c, n), rgb = new Uint8Array(n * 3);
          for (let k = 0; k < n; k++) rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = shades[k];
          shape.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true));
          paint.vertexColors = true;
          paint.color.setScalar(1.6);
          paint.alphaTest = 0.4;
          // 葉の明るさは、札のうら表でなく、木の丸みで決める
          paint.onBeforeCompile = s => {
            s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
          };
        }
      }
      const mesh = new THREE.Mesh(shape, paint);
      mesh.castShadow = !isSpray; mesh.receiveShadow = !isSpray;
      group.add(mesh);
    }
    group.visible = false;
    scene.add(group);
    return group;
  }

  // 遠くの山なみと、足もとの野原
  const ridges = byID.ridges ? await build(byID.ridges) : null;
  if (ridges) { ridges.visible = true; ridges.traverse(m => { m.castShadow = m.receiveShadow = false; }); }
  const field = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#a9b286', roughness: 1, map: texture('grain0', 1, true, 'field') }));
  field.rotation.x = -Math.PI / 2; field.position.y = -0.05; field.receiveShadow = true;
  scene.add(field);

  let now = null, dirty = true, seen = false, touched = false, last = 0;
  const look = { yaw: 0, pitch: 30, zoom: 1 }, goal = { ...look };
  let tags = [], names = null;

  async function show(id, labels) {
    const work = byID[id];
    if (!built.has(id)) built.set(id, build(work).catch(e => { built.delete(id); throw e; }));
    const group = await built.get(id);
    if (wanted !== id) return false;
    for (const g of built.values()) g.then(m => { m.visible = m === group; }).catch(() => {});
    group.visible = true;
    now = work;
    const r = work.reach;
    field.scale.set(r * 16, r * 16, 1); field.material.map.repeat.setScalar(r * 16 / 5);
    ridges?.scale.setScalar(r / 100);
    camera.near = Math.max(r * .012, .1); camera.far = r * 14;
    const s = sun.shadow.camera, half = r * 1.5;
    s.left = s.bottom = -half; s.right = s.top = half; s.near = r * .1; s.far = r * 7;
    aim.position.set(...work.middle);
    const pitch = .72, turn = .95;
    sun.position.set(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch)).multiplyScalar(r * 3).add(aim.position);
    sun.shadow.normalBias = r * .0012; sun.shadow.bias = -.0004;
    s.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    Object.assign(goal, { yaw: work.yaw, pitch: work.pitch, zoom: 1 });
    Object.assign(look, calm ? goal : { yaw: work.yaw - 26, pitch: work.pitch + 9, zoom: .8 });
    touched = false;
    name(labels);
    resize();
    return true;
  }
  let wanted = null;

  function name(labels) {
    names = labels;
    tagBox.replaceChildren(...(tags = now.labels.map(([, x, y, z], i) => {
      const el = document.createElement('span');
      el.textContent = labels[i]; el.className = i ? 'tag' : 'tag main'; el.at = new THREE.Vector3(x, y, z);
      return el;
    })));
    tags.forEach(t => { t.w = t.offsetWidth; t.h = t.offsetHeight; });
    dirty = true;
  }

  function resize() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(box);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = true; }).observe(box);

  // 指とマウス。たての動きはページ送りに使えるよう、指では横だけを回す
  const fingers = new Map();
  let spread = 0;
  canvas.addEventListener('pointerdown', e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); touched = true; spread = 0; });
  canvas.addEventListener('pointermove', e => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 1) { goal.yaw -= (e.clientX - old[0]) * .32; goal.pitch += (e.clientY - old[1]) * .22; }
    else {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (spread) goal.zoom *= d / spread;
      spread = d;
    }
    limit();
  });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(end, e => { fingers.delete(e.pointerId); spread = 0; });
  // 2本の指の時は、ページを動かさない
  canvas.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .01)); }, { passive: false });
  function limit() { goal.pitch = Math.min(Math.max(goal.pitch, 4), 86); goal.zoom = Math.min(Math.max(goal.zoom, .7), 5); }
  function zoom(times) { goal.zoom *= times; touched = true; limit(); }
  function turn(yaw, pitch = 0) { goal.yaw += yaw; goal.pitch += pitch; touched = true; limit(); }

  const eye = new THREE.Vector3(), p = new THREE.Vector3();
  function frame(time) {
    requestAnimationFrame(frame);
    const dt = Math.min((time - last) / 1000, .1); last = time;
    if (!now || !seen || document.hidden) return;
    if (!touched && !calm) goal.yaw += dt * 2.4;
    const ease = calm ? 1 : 1 - Math.exp(-dt * 5.5);
    let left = 0;
    for (const k in look) { const d = goal[k] - look[k]; look[k] += d * ease; left += Math.abs(d); }
    const flows = calm ? [] : moving.filter(m => m.id === now.id);
    flows.forEach(m => { m.map.offset.y -= dt * 1.1; });
    if (left < .002 && !flows.length && !dirty) return;
    dirty = false;
    // たて長の画面では、少しはなれて全体を入れる
    const far = now.reach * 2.1 / look.zoom * (camera.aspect < 1 ? Math.min(1 / camera.aspect, 1.45) : 1);
    const a = look.yaw * rad, b = look.pitch * rad, m = now.middle;
    eye.set(m[0] + Math.sin(a) * Math.cos(b) * far, m[1] + Math.sin(b) * far, m[2] + Math.cos(a) * Math.cos(b) * far);
    camera.position.copy(eye); camera.lookAt(...m); camera.updateMatrixWorld();
    scene.fog.near = far + now.reach * 2.1 * .35; scene.fog.far = far + now.reach * 2.1 * 4.5;
    renderer.render(scene, camera);
    const w = box.clientWidth, h = box.clientHeight, taken = [];
    for (const t of tags) {
      p.copy(t.at).project(camera);
      const x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h, r = [x - t.w / 2 - 4, y - t.h / 2 - 3, x + t.w / 2 + 4, y + t.h / 2 + 3];
      const ok = p.z < 1 && r[0] > 0 && r[2] < w && r[1] > 0 && r[3] < h && !taken.some(o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
      t.style.opacity = ok ? 1 : 0;
      t.style.transform = `translate(${x - t.w / 2}px, ${y - t.h / 2}px)`;
      if (ok) taken.push(r);
    }
  }
  requestAnimationFrame(frame);
  return { catalog: byID, zoom, turn, name, show: (id, labels) => { wanted = id; return show(id, labels); }, home: () => { Object.assign(goal, { yaw: now.yaw, pitch: now.pitch, zoom: 1 }); look.yaw = ((look.yaw - goal.yaw + 180) % 360 + 360) % 360 - 180 + goal.yaw; } };
}

function sky(top, low) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), fade = g.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, top); fade.addColorStop(.62, low); fade.addColorStop(1, low);
  g.fillStyle = fade; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/// 空と地面のうつりこみ
function light(renderer) {
  const room = new THREE.Scene(), ball = new THREE.SphereGeometry(10, 32, 16), n = ball.attributes.position.count, colors = [], c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const y = ball.attributes.position.getY(k) / 10;
    c.set(y > 0 ? '#e8efec' : '#8b8566').lerp(new THREE.Color(y > 0 ? '#7fa9c6' : '#5f5a45'), Math.min(Math.abs(y) * 1.4, 1)); colors.push(c.r, c.g, c.b);
  }
  ball.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  room.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const maker = new THREE.PMREMGenerator(renderer), out = maker.fromScene(room, .02).texture;
  maker.dispose(); return out;
}
