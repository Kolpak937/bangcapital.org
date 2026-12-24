/* BANG Capital: a field of metal slivers, simulated on the GPU. Plain WebGL2, no dependencies. */
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1);
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
const TAU = Math.PI * 2;
const ball = (R) => { const y = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };

/* smooth curve through points (Catmull-Rom with open ends) */
function curve(p) {
  const n = p.length - 1, q = [sub(mul(p[0], 2), p[1]), ...p, sub(mul(p[n], 2), p[n - 1])];
  const at = (u, d) => {
    const x = Math.min(u * n, n - 1e-6), i = x | 0, t = x - i, [a, b, c, e] = q.slice(i, i + 4), o = [];
    for (let k = 0; k < 3; k++) {
      const c1 = (c[k] - a[k]) / 2, c2 = a[k] - 2.5 * b[k] + 2 * c[k] - e[k] / 2, c3 = (e[k] - a[k]) / 2 + 1.5 * (b[k] - c[k]);
      o[k] = d ? c1 + 2 * c2 * t + 3 * c3 * t * t : b[k] + c1 * t + c2 * t * t + c3 * t * t * t;
    }
    return o;
  };
  let len = 0, prev = p[0];
  for (let i = 1; i <= 12; i++) { const c = at(i / 12); len += Math.hypot(...sub(c, prev)); prev = c; }
  return { at, tan: (u) => norm(at(u, 1)), len };
}

/* smooth 2D noise, -1..1 */
function noise2(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1; };
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
}

/* Each shape returns a sampler: () => [position, direction, tone, size]. Tone above .9 takes the accent colour. */
function tree(R) {
  const limbs = [], tips = [];
  const limb = (p, r0, r1) => { const c = curve(p); limbs.push({ c, r0, r1, w: c.len * (r0 + r1 + .035) }); };
  const branch = (p, d, len, r, lv) => {
    const e = add(p, d, len), m = add(mul(add(p, e), .5), [(R() - .5) * len * .3, R() * len * .09, (R() - .5) * len * .3]);
    limb([p, m, e], r, r * .55);
    if (!lv) { tips.push(e); return; }
    const roll = R() * TAU;
    for (let i = 0; i < 3; i++) { const a = roll + i * 2.094, n = add(d, [Math.cos(a), 0, Math.sin(a)], .74 + R() * .2); n[1] += .1; branch(e, norm(n), len * (.68 + R() * .14), r * .55, lv - 1); }
  };
  limb([[0, 0, 0], [-.06, .55, .03], [.04, 1.1, 0], [0, 1.55, 0]], .17, .12);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + R() * .4, l = .7 + R() * .9; limb([[0, .42, 0], [Math.cos(a) * .2, .1, Math.sin(a) * .2], [Math.cos(a + .2) * l * .6, .02, Math.sin(a + .2) * l * .6], [Math.cos(a) * l, 0, Math.sin(a) * l]], .09, .012); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .5; branch([0, 1.42 + i * .04, 0], norm([Math.cos(a) * .95, .62 + R() * .3, Math.sin(a) * .95]), .84 + R() * .12, .08, 2); }
  branch([0, 1.55, 0], norm([.1, 1, .04]), 1.05, .1, 2);
  const tot = limbs.reduce((s, l) => s + l.w, 0);
  return () => {
    if (R() < .5) {
      let k = R() * tot, i = 0; while ((k -= limbs[i].w) > 0 && i < limbs.length - 1) i++;
      const l = limbs[i], u = R(), t = l.c.tan(u), a = R() * TAU, q = norm(cross([Math.cos(a), Math.sin(a * 1.7) * .4, Math.sin(a)], t));
      return [add(l.c.at(u), q, (l.r0 + (l.r1 - l.r0) * u) * (.75 + R() * .3)), t, R() * .55, 1];
    }
    const o = mul(ball(R), Math.pow(R(), .55) * .4), p = add(tips[R() * tips.length | 0], o); o[1] += .18;
    return [p, norm(add(norm(o), [R() - .5, R() - .5, R() - .5], .7)), .45 + R() * .53, .95];
  };
}
function city(R) {
  const b = [];
  for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) {
    const d = Math.hypot(x * .8, z); if (R() < .16 && d > 1) continue;
    b.push({ x: x * .68, z: z * .68, w: .2 + R() * .05, d: .2 + R() * .05, h: .35 + Math.pow(Math.max(0, 1 - d / 3.9), 1.5) * 2.9 * (.55 + R() * .6) });
  }
  const tot = b.reduce((s, q) => s + q.h + .3, 0), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], sg = () => R() < .5 ? 1 : -1;
  return () => {
    let k = R() * tot, i = 0; while ((k -= b[i].h + .3) > 0 && i < b.length - 1) i++;
    const q = b[i], r = R(), f = R() < .5;
    if (r < .16) return [[q.x + sg() * q.w, R() * q.h, q.z + sg() * q.d], Y, .75 + R() * .2, 1];
    if (r < .26) { const u = R() * 2 - 1; return [[q.x + (f ? u : sg()) * q.w, q.h, q.z + (f ? sg() : u) * q.d], f ? X : Z, .85 + R() * .12, 1]; }
    const fl = Math.min(q.h, Math.round(R() * q.h / .115) * .115), u = ((R() * 5 | 0) / 4 - .5) * 1.75, s = sg();
    return [[q.x + (f ? u : s) * q.w, fl, q.z + (f ? s : u) * q.d], R() < .75 ? (f ? X : Z) : Y, R() < .07 ? .97 : R() * .7, .72];
  };
}
function market(R) {
  const N = noise2(77), n = 17;
  const h = (x, z) => { const g = Math.exp(-Math.pow((x - .5) / 1.15, 2)); return Math.max(.02, (.25 + g * 2.1) * (.86 + .3 * N(x * 1.3 + z * .35 + 9, z * .6 + 5)) + N(x * 2.9 + z * .3, z * .8) * .42 * (.25 + g) + N(x * 7, z * 1.4 + 3) * .13 * (.2 + g) + (x + 2.6) * .13); };
  return () => {
    const l = R() * n | 0, z = (l / (n - 1) - .5) * 3, x = (R() - .5) * 5, y = h(x, z), e = .03;
    if (R() < .05) return [[x, y * R(), z], [0, 1, 0], R() * .2, .5];
    return [[x, y, z], norm([e * 2, h(x + e, z) - h(x - e, z), 0]), l === 9 ? .97 : .25 + R() * .45 + y * .1, 1];
  };
}
function seed(R) {
  const c = [0, 2.35, 0], n = 150, d = [];
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; d.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const off = d.map((v, i) => v[0] > .45 && v[1] > -.1 && i % 3 === 0 ? [.5 + R() * 1.4, .1 + R() * .7, (R() - .5) * 1.4] : null);
  const st = curve([[.25, 0, 0], [.16, .8, .05], [-.05, 1.6, 0], [0, 2.3, 0]]);
  return () => {
    const r = R();
    if (r < .08) { const u = R(), a = R() * TAU; return [add(st.at(u), [Math.cos(a) * .035, 0, Math.sin(a) * .035]), st.tan(u), .3 + R() * .3, 1]; }
    if (r < .13) { const o = ball(R); return [add(c, o, .13 + R() * .04), o, .97, .7]; }
    const i = R() * n | 0, v = d[i], b = off[i] ? add(c, off[i]) : c;
    if (r < .42) return [add(b, v, .22 + R() * .72), v, R() * .4, .8];
    const a = R() * TAU, p = norm(cross(Math.abs(v[1]) > .9 ? [1, 0, 0] : [0, 1, 0], v)), s = add(mul(p, Math.cos(a)), cross(p, v), Math.sin(a)), t = norm(add(s, v, .75));
    return [add(add(b, v, .94), t, R() * .2), t, .5 + R() * .38, .7];
  };
}
function lattice(R) {
  const m = 5, g = .56, cx = Math.cos(.5), sx = Math.sin(.5), cy = Math.cos(.62), sy = Math.sin(.62);
  const turn = ([x, y, z]) => { const X = cy * x + sy * z, Z = -sy * x + cy * z; return [X, cx * y - sx * Z, sx * y + cx * Z]; };
  const A = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o = [0, 1.95, 0];
  return () => {
    const c = [0, 0, 0].map(() => R() * m | 0); if (R() < .75) c[R() * 3 | 0] = R() < .5 ? 0 : m - 1;
    const k = R() * 3 | 0; let p = c.map((v) => (v - (m - 1) / 2) * g);
    if (R() < .2) return [add(turn(add(p, A[k], (R() - .5) * g)), o), turn(A[k]), R() * .25, .8];
    A.forEach((a, i) => { p = add(p, a, i === k ? (R() * 2 - 1) * .17 : R() < .5 ? .17 : -.17); });
    return [add(turn(p), o), turn(A[k]), c[0] === 4 && c[1] === 3 && c[2] === 4 ? .97 : .35 + R() * .5, .85];
  };
}
function ground(R) { const r = .9 + Math.pow(R(), .62) * 8.2, a = R() * TAU, w = Math.sin(r * 2.6) * .35; return [[Math.cos(a) * r, 0, Math.sin(a) * r], [-Math.sin(a + w), 0, Math.cos(a + w)], R() * .42, 1.05]; }

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;
const QUAD = HEAD + `void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const SIM = HEAD + `uniform float dt,t,ang,morph,power,rad,speed;uniform sampler2D tP,tV,tgt;uniform vec3 ro,rd;
layout(location=0) out vec4 oP;layout(location=1) out vec4 oV;
void main(){ivec2 u=ivec2(gl_FragCoord.xy);vec3 p=texelFetch(tP,u,0).xyz,v=texelFetch(tV,u,0).xyz;
float r=fract(sin(dot(vec2(u),vec2(12.9898,78.233)))*43758.5453);
vec3 T=texelFetch(tgt,u,0).xyz;float c=cos(ang),s=sin(ang);vec3 g=vec3(c*T.x+s*T.z,T.y,-s*T.x+c*T.z);
float go=smoothstep(r*.55,r*.55+.35,morph);vec3 d=g-p;
vec3 a=d*mix(1.5,26.,go)*(.75+r*.5)-v*mix(2.2,7.2,go);
float busy=(1.-smoothstep(.55,1.,morph))*smoothstep(.05,1.2,length(d));
a+=busy*vec3(sin(p.y*2.1+t*1.3+r*6.),cos(p.x*1.7+t)+.5,sin(p.x*1.9-t*1.1+r*4.))*5.5;
a+=vec3(sin(t*.8+p.y*1.4+p.z),0.,cos(t*.7+p.x*1.2))*.13*smoothstep(.1,3.,p.y);
vec3 o=p-(ro+rd*dot(p-ro,rd));float q=length(o)+1e-4,f=exp(-q*q/(rad*rad));vec3 n=o/q;
a+=(n*(15.+speed*34.)+cross(rd,n)*(11.+speed*22.)-rd*7.)*f*power;
v+=a*dt;v*=min(1.,14./max(length(v),1e-4));p+=v*dt;p.y=max(p.y,0.);oP=vec4(p,1.);oV=vec4(v,0.);}`;
const VERT = HEAD + `layout(location=0) in vec3 position;layout(location=1) in vec3 normal;
uniform sampler2D tP,tV,A0,A1,D0,D1;uniform mat4 vp;uniform float ang,morph,len,power;uniform vec3 ro,rd;uniform int S;
out vec3 n,w;out float tone,near;
void main(){ivec2 u=ivec2(gl_InstanceID%S,gl_InstanceID/S);vec3 p=texelFetch(tP,u,0).xyz,v=texelFetch(tV,u,0).xyz;
float m=smoothstep(.15,.85,morph);vec4 a=texelFetch(D0,u,0),b=texelFetch(D1,u,0);
vec3 e=mix(a.xyz*(dot(a.xyz,b.xyz)<0.?-1.:1.),b.xyz,m)+vec3(1e-4);float c=cos(ang),s=sin(ang);
vec3 d=normalize(vec3(c*e.x+s*e.z,e.y,-s*e.x+c*e.z));tone=mix(a.w,b.w,m);
vec3 o=p-(ro+rd*dot(p-ro,rd));float q=length(o)+1e-4,f=exp(-q*q/3.2)*power;near=f;
vec3 fd=normalize(o/q+cross(rd,o/q)*.6);if(dot(fd,d)<0.)fd=-fd;d=normalize(mix(d,fd,f*.88)+v*.16);
vec3 x=normalize(cross(abs(d.y)>.95?vec3(1,0,0):vec3(0,1,0),d)),y=cross(d,x);mat3 B=mat3(d,y,x);
float z=len*mix(texelFetch(A0,u,0).w,texelFetch(A1,u,0).w,m);
n=B*normal;w=p+B*(position*vec3(z*(1.+min(length(v)*.14,.9)),z*.11,z*.3))+vec3(0,z*.05,0);gl_Position=vp*vec4(w,1.);}`;
const FRAG = HEAD + `uniform vec3 bg,lo,mid,hi,acc,eye;uniform float far;in vec3 n,w;in float tone,near;out vec4 o;
void main(){vec3 N=normalize(n),E=normalize(eye-w),r=reflect(-E,N);
float key=max(dot(N,normalize(vec3(-.5,.8,.55))),0.);
float box=smoothstep(.55,.8,dot(r,normalize(vec3(-.6,.55,.6))))+.7*smoothstep(.8,.93,dot(r,normalize(vec3(.8,.35,.2))));
vec3 c=mix(lo,mid,clamp(key*.85+tone*.35,0.,1.));c=mix(c,hi,clamp(box*(.45+tone*.6),0.,1.));
c=mix(c,acc*(.62+key*.45+box*.35),step(.9,tone));c=mix(c,mix(hi,acc,.35),clamp(near*(.25+.55*box),0.,.8));
float fl=1.-smoothstep(0.,.3,w.y),fade=smoothstep(3.,9.,length(w.xz))*fl;
fade=max(fade,fl*.32*(1.-near));fade=max(fade,smoothstep(12.,19.,distance(w,eye)/far));
o=vec4(mix(c,bg,clamp(fade,0.,1.)),1.);}`;

function box() {
  const v = [], F = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  for (const [a, b, c] of F) for (const s of [1, -1]) {
    const P = (i, j) => { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s / 2; p[b] = i / 2; p[c] = j / 2 * s; n[a] = s; return [...p, ...n]; };
    const q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)]; v.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  return new Float32Array(v);
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/**
 * mount(canvas, { view, colors, still }) draws the field.
 * `view` is an element: the object is always framed inside its box, so CSS alone decides the layout.
 */
export function mount(canvas, opt) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  if (!gl) return null;
  const full = gl.getExtension('EXT_color_buffer_float'), half = full || gl.getExtension('EXT_color_buffer_half_float');
  if (!half || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 6) return null;
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + [...gl.getAttachedShaders(p)].map((s) => gl.getShaderInfoLog(s)));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  };
  const set = (P, vals) => {
    let unit = 0; gl.useProgram(P.p);
    for (const k in P.u) {
      const [l, t] = P.u[k], v = vals[k];
      if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
      else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else if (t === gl.INT) gl.uniform1i(l, v); else gl.uniform1f(l, v);
    }
  };
  let sim, draw3; try { sim = prog(QUAD, SIM); draw3 = prog(VERT, FRAG); } catch (e) { console.warn(e); return null; }

  const phone = Math.min(screen.width, screen.height) < 700, S = opt.size || (phone ? 124 : 176), N = S * S;
  const tex = (data, f = gl.RGBA32F, ty = gl.FLOAT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, S, S, 0, gl.RGBA, ty, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const makers = [tree, city, market, seed, lattice], shapes = [];
  const shape = (k) => shapes[k] || (shapes[k] = (() => {
    const r = rng(40 + k), s = makers[k](r), P = new Float32Array(N * 4), D = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const [p, d, tone, z] = i % 100 < 17 ? ground(r) : s(); P.set([...p, z], i * 4); D.set([...d, Math.min(.99, tone)], i * 4); }
    return { P, p: tex(P), d: tex(D) };
  })());
  const F = full ? [gl.RGBA32F, gl.FLOAT] : [gl.RGBA16F, gl.HALF_FLOAT];
  const buf = [0, 1].map(() => {
    const p = tex(null, ...F), v = tex(null, ...F), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, v, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return { p, v, f };
  });
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
  let now = 0;
  const place = (P, loose) => {
    const R = rng(21), d = new Float32Array(N * 4), a = U.ang, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < N; i++) { const [x, y, z] = P.subarray(i * 4, i * 4 + 3), k = y < .001 ? 0 : loose; d.set([c * x + s * z + (R() - .5) * k, Math.max(0, y * (loose ? .86 + R() * .2 : 1) + (R() - .5) * k * .6), -s * x + c * z + (R() - .5) * k, 1], i * 4); }
    gl.bindTexture(gl.TEXTURE_2D, buf[now].p); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S, S, gl.RGBA, gl.FLOAT, d);
    gl.bindTexture(gl.TEXTURE_2D, buf[now].v); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S, S, gl.RGBA, gl.FLOAT, new Float32Array(N * 4));
  };
  const vao = gl.createVertexArray(), empty = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, box(), gl.STATIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let still = !!opt.still || mq.matches;
  const U = { dt: 0, t: 0, ang: .35, morph: still ? 1 : 0, power: 0, rad: .72, speed: 0, len: phone ? .105 : .092, S, far: 1, ro: [0, 0, 9], rd: [0, 0, -1] };
  const pal = (c) => ({ bg: hex(c.bg), lo: hex(c.lo), mid: hex(c.mid), hi: hex(c.hi), acc: hex(c.accent) });
  let want = pal(opt.colors); Object.assign(U, pal(opt.colors));
  let cur = 0, from = 0, cap = 1.75, slow = 0, W = 0, H = 0, dirty = true, vis = true, raf = 0, last = 0, since = 0, idle = 99, inside = false, px = 0, py = 0, dead = false;
  const ptr = [0, 0], sm = [0, 0], prev = [0, 0], T30 = Math.tan(Math.PI / 12), fr = { cx: 0, cy: 0, ppu: 100 };
  place(shape(0).P, still ? 0 : .55);

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !dirty) return; dirty = false; W = w; H = h;
    const r = Math.min(devicePixelRatio || 1, cap); canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
    const a = canvas.getBoundingClientRect(), b = opt.view.getBoundingClientRect();
    fr.cx = (b.left + b.width / 2 - a.left) / w; fr.cy = (b.top + b.height / 2 - a.top) / h; fr.ppu = Math.min(b.height / 4.5, b.width / 5.5);
    U.rad = Math.min(.8, Math.max(.5, 62 / fr.ppu));
  }
  function camera() {
    /* a fixed 30 degree lens; distance sets the scale, a shifted frustum sets the place */
    const d = H / (2 * T30 * fr.ppu), look = [0, 1.78, 0], k = d / 12.2, eye = add(look, [px * .9 * k, (.63 + py * .75) * k, d]);
    const z = norm(sub(eye, look)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), n = d * .08, f = d * 4, fy = 1 / T30, fx = fy * H / W, sx = fr.cx * 2 - 1, sy = 1 - fr.cy * 2;
    const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
    const P = [fx, 0, 0, 0, 0, fy, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0], M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) M[c * 4 + r] += P[i * 4 + r] * V[c * 4 + i];
    U.vp = M; U.eye = eye; U.far = k;
    U.ro = eye; U.rd = norm(add(add(mul(z, -1), x, (sm[0] - sx) / fx), y, (sm[1] - sy) / fy));
  }
  function frame(d) {
    size(); if (!W) return; U.t += d; since += d; idle += d; const ease = (k) => Math.min(1, d * k);
    for (const k in want) U[k] = still ? want[k] : U[k].map((v, i) => v + (want[k][i] - v) * ease(5));
    if (!still) {
      U.morph = Math.min(1, U.morph + d / 1.7);
      const live = inside && idle < 4; let g = ptr;
      if (!live) { const s = fr.ppu / H; g = [fr.cx * 2 - 1 + Math.sin(U.t * .52) * 3.2 * s * H / W, 1 - fr.cy * 2 + (.35 + Math.sin(U.t * .83 + 1) * 1.6) * s * 2]; }
      const pw = live ? 1 : since > 2.6 ? .55 : 0;
      for (const i of [0, 1]) sm[i] += (g[i] - sm[i]) * ease(9);
      U.power += (pw - U.power) * ease(4);
      if (d) U.speed += (Math.min(1.5, Math.hypot(sm[0] - prev[0], sm[1] - prev[1]) / d * .45) - U.speed) * ease(8);
      prev[0] = sm[0]; prev[1] = sm[1];
      px += ((live ? ptr[0] : 0) - px) * ease(2.6); py += ((live ? ptr[1] : 0) - py) * ease(2.6);
      U.ang = .35 + Math.sin(U.t * .16) * .3 + px * .5;
    }
    camera();
    const a = shape(from), b = shape(cur);
    if (d) {
      const n = d > .02 ? 2 : 1; U.dt = d / n; gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, S, S); gl.bindVertexArray(empty);
      for (let i = 0; i < n; i++) { set(sim, { ...U, tP: buf[now].p, tV: buf[now].v, tgt: b.p }); now ^= 1; gl.bindFramebuffer(gl.FRAMEBUFFER, buf[now].f); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.enable(gl.DEPTH_TEST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...U.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    set(draw3, { ...U, tP: buf[now].p, tV: buf[now].v, A0: a.p, A1: b.p, D0: a.d, D1: b.d }); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
  }
  function loop(n) {
    raf = 0; if (dead) return; const g = last ? (n - last) / 1000 : 0; last = n;
    /* weak devices get a softer picture instead of a slow one */
    if (g > .026 && g < .5) { if (++slow > 45 && cap > .8) { cap = cap > 1.1 ? 1 : .75; slow = 0; dirty = true; } } else if (slow) slow--;
    frame(Math.min(.034, g)); go();
  }
  function go() { if (!raf && vis && !still && !dead) raf = requestAnimationFrame(loop); }
  const redraw = () => { dirty = true; if (still || !vis) frame(0); };
  const move = (e) => { const r = canvas.getBoundingClientRect(); if (!r.width || e.clientY > r.bottom) return; ptr[0] = (e.clientX - r.left) / r.width * 2 - 1; ptr[1] = 1 - (e.clientY - r.top) / r.height * 2; if (!inside || idle > 4) { sm[0] = prev[0] = ptr[0]; sm[1] = prev[1] = ptr[1]; } inside = true; idle = 0; };
  const leave = () => { inside = false; };
  const settle = () => { U.morph = 1; U.power = 0; from = cur; place(shape(cur).P, 0); frame(0); };
  new ResizeObserver(redraw).observe(canvas); new ResizeObserver(redraw).observe(opt.view);
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; last = 0; go(); }).observe(canvas);
  addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', move, { passive: true });
  document.documentElement.addEventListener('pointerleave', leave);
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); }); addEventListener('pointercancel', leave);
  if (!opt.still) mq.addEventListener('change', () => { still = mq.matches; if (still) settle(); else go(); });
  canvas.addEventListener('webglcontextlost', () => { dead = true; opt.onLost && opt.onLost(); });
  frame(0); go();
  /* build the other shapes while the page is idle, so the first change does not stutter */
  const warm = (k) => { if (k < makers.length && !dead) (window.requestIdleCallback || setTimeout)(() => { shape(k); warm(k + 1); }); };
  if (!still) setTimeout(() => warm(1), 600);
  return {
    show(i) { if (i === cur) return; from = cur; cur = i; since = 0; if (still) settle(); else U.morph = 0; },
    colors(c) { want = pal(c); if (still) frame(0); },
    step(n, x, y) { still = false; for (let i = 0; i < n; i++) { if (x != null) { ptr[0] = x + Math.sin(i * .2) * .03; ptr[1] = y; inside = true; idle = 0; } frame(1 / 60); } still = true; }
  };
}
