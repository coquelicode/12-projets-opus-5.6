// Solid flying things (rendered in the main scene): sheets of paper, birds, stone/wood debris.
import * as THREE from 'three'; import { rng } from '../lib/noise.js';
export class Papers {
  constructor(n = 620) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 5, 7); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); g.setAttribute('uv', b.attributes.uv);
    const r = rng(1789), p0 = new Float32Array(n * 4), p1 = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const near = i < n * .45; p0.set(near ? [-6 + r() * 30, r() * 58, 14 + r() * 28, r()] : [-34 + r() * 72, r() * 58, -24 + r() * 60, r()], i * 4); p1.set([.7 + r() * .75, r(), r(), r()], i * 4); }
    g.setAttribute('p0', new THREE.InstancedBufferAttribute(p0, 4)); g.setAttribute('p1', new THREE.InstancedBufferAttribute(p1, 4)); g.instanceCount = n;
    this.U = { st: { value: 0 }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sunK: { value: new THREE.Vector3() } };
    const m = this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, this.U);
      const POS = /* glsl */`
        float T=st; float fall=p1.x*(1.05+.5*p1.y); float yy=mod(p0.y-T*fall+58.,58.); float a1=T*(.7+p1.z*1.3)+p1.w*40.; float sw=sin(a1);
        vec3 C=vec3(p0.x+sw*(.5+1.1*p1.y)+T*.55+.8*sin(T*.4+p0.z),yy-.25*cos(2.*a1),p0.z+cos(a1*.83+p1.y*6.)*(.4+.7*p1.z)+T*.25);
        float an=(p1.w>.45? T*(1.6+3.*p1.z)*(p1.y>.5?1.:-1.):sw*1.15)+p1.w*20.; vec3 ax=normalize(vec3(sin(p1.y*40.),.35*cos(p1.z*30.),cos(p1.y*40.))); 
        vec2 q=position.xy*vec2(.21,.31)*(.8+.7*p0.w); float cv=(1.4+2.2*p1.z)*(.6+.4*sin(T*5.+p1.w*30.)); float dg=(q.x*.7+q.y); vec3 l=vec3(q,cv*dg*dg*1.4+.012*sin(q.x*30.+T*6.)); vec3 ln=normalize(vec3(-2.8*cv*dg*.7,-2.8*cv*dg,1.));
        float c_=cos(an),s_=sin(an); vec3 lp=l*c_+cross(ax,l)*s_+ax*dot(ax,l)*(1.-c_); vec3 nn=ln*c_+cross(ax,ln)*s_+ax*dot(ax,ln)*(1.-c_);`;
      s.vertexShader = 'attribute vec4 p0,p1; uniform float st; varying vec2 vPu; varying float vPs; varying vec3 vPn;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', POS + 'vec3 objectNormal=nn;').replace('#include <begin_vertex>', 'vec3 transformed=C+lp; vPu=uv; vPs=p1.w; vPn=nn;');
      s.fragmentShader = 'uniform vec3 sunD,sunK; varying vec2 vPu; varying float vPs; varying vec3 vPn;\n' + s.fragmentShader.replace('#include <color_fragment>', `
        float ln=vPu.y*26.; float wr=step(.18,vPu.x)*step(vPu.x,.86+.08*sin(floor(ln)*7.3+vPs*50.))*step(.08,vPu.y)*step(vPu.y,.92); float ink=wr*smoothstep(.30,.42,abs(fract(ln)-.5)*-1.+.72)*(.55+.45*sin(vPu.x*190.+floor(ln)*13.)); float aa=1.-smoothstep(.12,.5,fwidth(ln)); 
        vec3 pc=mix(vec3(.60,.53,.40),vec3(.52,.42,.28),vPs*vPs); diffuseColor.rgb=pc*(1.-.55*mix(.18*wr,ink*.8,aa)); `)
        .replace('#include <emissivemap_fragment>', `vec3 vv=normalize(cameraPosition-vWPp); float sd=dot(vPn,sunD),vd=dot(vPn,vv); float tr=(sd*vd<0.)?abs(sd):0.; totalEmissiveRadiance+=diffuseColor.rgb*sunK*tr*.24;`);
      s.vertexShader = s.vertexShader.replace('varying float vPs;', 'varying float vPs; varying vec3 vWPp;').replace('#include <project_vertex>', '#include <project_vertex>\n vWPp=transformed;'); s.fragmentShader = 'varying vec3 vWPp;\n' + s.fragmentShader; };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  update(st, ctx) { this.U.st.value = st + 20; const l = ctx.light; this.U.sunD.value.set(...l.sunDir).normalize(); this.U.sunK.value.set(...l.sunColor).multiplyScalar(l.sunIntensity); }
}
export class Birds {
  constructor(n = 90) {
    // body + two bent wings, flapped in the vertex shader (x = span). unit: metres
    const v = [], w = (s) => { const a = [0, 0, .09], b = [0, 0, -.07], c = [s * .24, 0, .10], d = [s * .24, 0, -.04], e = [s * .56, 0, -.13]; v.push(...a, ...b, ...c, ...c, ...b, ...d, ...c, ...d, ...e); }; w(1); w(-1);
    const bd = (a, b, c) => v.push(...a, ...b, ...c), P = [[0, .01, .20], [.045, 0, .05], [-.045, 0, .05], [0, .045, .04], [0, -.035, .04], [0, 0, -.16], [.05, 0, -.27], [-.05, 0, -.27]]; bd(P[0], P[1], P[3]); bd(P[0], P[3], P[2]); bd(P[0], P[4], P[1]); bd(P[0], P[2], P[4]); bd(P[5], P[3], P[1]); bd(P[5], P[2], P[3]); bd(P[5], P[1], P[4]); bd(P[5], P[4], P[2]); bd(P[5], P[6], P[7]);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('b0', this.a); g.setAttribute('b1', this.b); g.instanceCount = n; this.n = n;
    const m = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: .8, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 b0,b1;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 q=position; float f=b1.w; float ax=abs(q.x); q.y+=ax*f*1.1-max(ax-.24,0.)*f*.9; q.x*=1.-.25*abs(f); q*=b0.w; vec3 fw=normalize(b1.xyz),rt=normalize(cross(vec3(0.,1.,0.),fw)),u=cross(fw,rt); float bk=clamp(b1.x*.4,-.7,.7); vec3 r2=rt*cos(bk)+u*sin(bk),u2=u*cos(bk)-rt*sin(bk); vec3 transformed=b0.xyz+r2*q.x+u2*q.y+fw*q.z;`); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; const r = rng(77); this.s = [...Array(n)].map(() => [r(), r(), r(), r(), r(), r()]);
  }
  // flocks: [{c:[x,y,z], v:[x,y,z], R, n, size, t0}] : each bird loops around a drifting centre
  update(st, flocks) {
    let i = 0; const A = this.a, B = this.b; for (const f of flocks) for (let k = 0; k < f.n && i < this.n; k++, i++) { const s = this.s[i], pos = t => { const w = (f.w ?? .5) * (.7 + .5 * s[0]), a = s[1] * 6.283 + t * w, R = f.R * (.35 + .75 * s[2]); return [f.c[0] + f.v[0] * t + Math.cos(a) * R + 1.5 * Math.sin(t * 1.3 + s[3] * 9), f.c[1] + f.v[1] * t + (s[3] - .5) * f.R * .7 + Math.sin(t * .9 + s[4] * 9) * 2, f.c[2] + f.v[2] * t + Math.sin(a) * R * .8 + 1.2 * Math.cos(t * 1.1 + s[5] * 9)]; };
      const p = pos(st), q = pos(st + .06), gl = Math.sin(st * .8 + s[4] * 20) > .25 ? .15 : 1; A.setXYZW(i, ...p, f.size * (.85 + .3 * s[5])); B.setXYZW(i, (q[0] - p[0]) / .06, (q[1] - p[1]) / .06, (q[2] - p[2]) / .06, Math.sin(st * (f.flap ?? 26) + s[5] * 30) * .75 * gl + .15); }
    this.mesh.geometry.instanceCount = i; A.needsUpdate = B.needsUpdate = true;
  }
}
export class Debris {
  constructor(n = 260) { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, r = rng(5); const key = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); const f = key[k] ??= [.6 + r() * .7, .5 + r() * .7, .6 + r() * .7]; p.setXYZ(i, p.getX(i) * f[0], p.getY(i) * f[1], p.getZ(i) * f[2]); } g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), n); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.n = n; this.o = new THREE.Object3D(); this.list = []; }
  // bursts: [{o, t, n, dir, v, spread, size, ground, color, long, seed}]
  set(bursts) { this.list = []; const c = new THREE.Color(); for (const b of bursts) { const r = rng(b.seed || 9); for (let i = 0; i < b.n && this.list.length < this.n; i++) { const v = b.v * (.2 + r() * 1.1), s = b.spread; this.mesh.setColorAt(this.list.length, c.setRGB(...b.color).multiplyScalar(.6 + .7 * r()));
      this.list.push({ o: b.o.map((x, k) => x + (r() - .5) * (b.jit?.[k] ?? .3)), t: b.t + r() * .03, v: [b.dir[0] * v + (r() - .5) * s, b.dir[1] * v + (r() - .5) * s, b.dir[2] * v + (r() - .5) * s], s: b.size * (.25 + Math.pow(r(), 4) * 1.4), g: b.ground, w: [r() * 14 - 7, r() * 14 - 7, r() * 14 - 7], l: b.long || 1, r0: r() * 6 }); } } this.mesh.visible = this.list.length > 0; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; this.mesh.count = this.list.length; }
  update(st) { if (!this.list.length) return; const o = this.o; this.list.forEach((d, i) => { let t = st - d.t; if (t <= 0) { o.scale.setScalar(0); o.position.set(0, -50, 0); } else {
      const gv = 9.81, k = .35, e = (1 - Math.exp(-k * t)) / k; let y = d.o[1] + d.v[1] * e - .5 * gv * t * t, tl = 1e9; if (y < d.g + d.s * .5) { const v = d.v[1], h = d.o[1] - d.g; tl = (v + Math.sqrt(Math.max(v * v + 2 * gv * h, 0))) / gv; const td = Math.max(t - tl, 0), vb = Math.min(3, gv * tl * .18), T = 2 * vb / gv; y = d.g + d.s * .5 + (td < T ? Math.max(vb * td - .5 * gv * td * td, 0) : 0); }
      const te = Math.min(e, (1 - Math.exp(-k * (tl + .25))) / k), tr = Math.min(t, tl + .3); o.position.set(d.o[0] + d.v[0] * te, y, d.o[2] + d.v[2] * te); o.rotation.set(d.r0 + d.w[0] * tr, d.r0 * 2 + d.w[1] * tr, d.w[2] * tr); o.scale.set(d.s, d.s, d.s * d.l); } o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
