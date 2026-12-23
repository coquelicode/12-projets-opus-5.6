// The flyer, wing-tip trails, rings, bursts and the drifting air.
import * as THREE from 'three';
import { G, COMMON, std, useG, mulberry, clamp, smooth, lerp } from './common.js';
import { Geo, V, loft, merge, tag } from './geo.js';
import { cellUV } from './flora.js';

export class Flyer {
  constructor(opaque, glass) {
    const parts = [], curve = (...p) => new THREE.CatmullRomCurve3(p.map(a => V(...a))), T = (pts, r, rs, id, cap = true) => { const g = new Geo({ aP: 4 }); g.tube(pts, r, rs, () => ({ aP: [id, 0, 0, 0] }), cap, V(0, 1, .01)); return g.build(); };
    const ell = (cx, cy, cz, rx, ry, rz, id, nu = 18, nv = 12) => { const g = loft(nu, nv, (u, v, o) => { const a = u * Math.PI * 2, b = v * Math.PI; o.set(cx - Math.cos(a) * Math.sin(b) * rx, cy + Math.sin(a) * Math.sin(b) * ry, cz - Math.cos(b) * rz); }, true); return tag(fixN(g, V(cx, cy, cz)), 'aP', [id, 0, 0, 0]); };
    const fixN = (g, c) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < n.count; i++) if ((p.getX(i) - c.x) * n.getX(i) + (p.getY(i) - c.y) * n.getY(i) + (p.getZ(i) - c.z) * n.getZ(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };
    // torso, a soft tapered shell
    const tor = loft(22, 18, (u, v, o) => { const a = u * Math.PI * 2, z = lerp(-.44, .50, v), w = .225 * Math.pow(Math.sin(Math.PI * (.16 + v * .70)), .6) * (1 - .12 * v), h = w * .66; o.set(-Math.cos(a) * w, Math.sin(a) * h + .015, z); }, true); { const p = tor.attributes.position, n = tor.attributes.normal; for (let i = 0; i < n.count; i++) if (p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } parts.push(tag(tor, 'aP', [0, 0, 0, 0]));
    parts.push(ell(0, .085, -.66, .128, .138, .172, 1, 34, 26)); parts.push(T([V(0, .02, -.40), V(0, .06, -.58)], () => .075, 10, 0)); // helmet, visor, neck
    parts.push(ell(0, .165, -.10, .150, .085, .25, 3, 18, 12), ell(0, .195, -.12, .10, .075, .17, 4, 16, 10)); // rig
    for (const s of [-1, 1]) {
      parts.push(T(curve([s * .15, .03, -.35], [s * .46, .03, -.31], [s * .78, .0, -.15], [s * .98, -.03, .02]).getPoints(12), t => .066 - .026 * t, 10, 0), ell(s * 1.02, -.035, .05, .042, .034, .075, 5, 10, 8));
      parts.push(T(curve([s * .09, .0, .42], [s * .20, .0, .82], [s * .31, .02, 1.26]).getPoints(10), t => .092 - .036 * t, 10, 0), ell(s * .33, .015, 1.33, .046, .052, .115, 5, 12, 8));
      parts.push(T(curve([s * .11, .135, -.38], [s * .125, .13, -.15], [s * .10, .10, .22]).getPoints(8), () => .014, 5, 6, false));
      // ram-air wing between arm and leg, two skins
      for (const k of [1, -1]) parts.push(tag2(loft(20, 16, (u, v, o) => { const lx = lerp(.12, 1.0, v), lz = -.37 + .06 * v + .33 * v * v, tx = lerp(.12, .93, v), tz = lerp(.98, .36, Math.pow(v, .85)) + .05 * Math.sin(v * Math.PI), x = lerp(lx, tx, u), z = lerp(lz, tz, u); const sc = Math.sin(Math.PI * Math.pow(u, .62)), rib = 1 - .30 * Math.pow(Math.abs(Math.cos(v * Math.PI * 5)), 7); o.set(s * x, .012 + (k > 0 ? .085 : .012) * sc * rib * (1 - v * .72) + .05 * Math.sin(Math.PI * v) * sc + (k < 0 ? -.012 : .012), z); }), k, s, 7)); 
    }
    for (const k of [1, -1]) parts.push(tag2(loft(16, 12, (u, v, o) => { const x = lerp(-1, 1, u) * lerp(.10, .33, v), z = lerp(.46, 1.34, v) - .10 * (1 - (u * 2 - 1) ** 2) * v; o.set(x, .005 + (k > 0 ? .065 : .02) * Math.sin(Math.PI * Math.min(1, v * .92 + .04)) * (1 - (u * 2 - 1) ** 2) + k * .010, z); }), k, 0, 8));
    function tag2(g, k, s, id) { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { if (n.getY(i) * k < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); a.set([id, uv.getX(i), uv.getY(i), k], i * 4); } g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); return g; }
    const geo = merge(parts); this.u = { uTuck: { value: 0 }, uSteer: { value: 0 }, uPitchIn: { value: 0 }, uFlut: { value: 1 }, uGlow: { value: 0 } };
    const DEF = `vK=aP;vL=position;float ax=abs(position.x),sg=sign(position.x);float wing=smoothstep(.12,.9,ax)*step(position.z,1.2);
      if(aP.x>6.5){float e=aP.x<7.5?sin(3.1416*aP.y)*sin(3.1416*min(aP.z*.8+.1,1.))+.6*smoothstep(.75,1.,aP.y):sin(3.1416*aP.y)*smoothstep(.2,1.,aP.z);transformed.y+=e*uFlut*(.013*sin(uTime*47.+aP.y*11.+aP.z*7.)+.009*sin(uTime*71.+aP.z*19.));}
      transformed.x*=1.-.52*uTuck*wing;transformed.z+=uTuck*wing*.52;transformed.y-=uTuck*wing*.03;
      float legs=smoothstep(.5,1.3,position.z);transformed.x*=1.-.45*uTuck*legs;transformed.y+=wing*wing*(.12-.10*uTuck)+sg*uSteer*wing*.13+uPitchIn*(wing*.06-legs*.16);`;
    const mat = this.mat = std({ roughness: .62, side: THREE.DoubleSide }, { vPars: 'attribute vec4 aP;varying vec4 vK;varying vec3 vL;uniform float uTuck,uSteer,uPitchIn,uFlut;', vMain: DEF, fPars: 'uniform float uGlow;varying vec4 vK;varying vec3 vL;',
      fColor: `int id=int(vK.x+.5);vec3 iv=vec3(.86,.80,.70),ve=vec3(.80,.105,.045),go=vec3(.98,.62,.20),dk=vec3(.035,.05,.06);vec3 col=iv;float ro=.62,mt=0.,em=0.;float wv=textureLod(uN3,vL*vec3(3.,3.,3.),0.).a;
        if(id==0){col=mix(iv,ve,smoothstep(.62,.66,vL.z+.0*wv)*step(abs(vL.x),2.));float sp=smoothstep(.030,.024,abs(abs(vL.x)-.085))*step(vL.z,.6);col=mix(col,go,sp*.8);if(abs(vL.x)>.52)col=mix(col,ve,smoothstep(.52,.56,abs(vL.x)));}
        else if(id==1){col=iv;float st=smoothstep(.020,.014,abs(vL.x));col=mix(col,ve,st);col=mix(col,go,smoothstep(.006,.002,abs(abs(vL.x)-.026)));ro=.42;
          vec3 hn=(vL-vec3(0.,.085,-.66))/vec3(.128,.138,.172);float vz=pow(abs(hn.x)/.90,3.)+pow(abs(hn.y+.10)/.44,3.);float vm=smoothstep(1.06,.98,vz)*step(hn.z,-.1);float vr=smoothstep(1.30,1.22,vz)*step(hn.z,-.1);col=mix(col,dk,vr);col=mix(col,mix(vec3(.52,.17,.035),vec3(.10,.05,.06),smoothstep(.25,-.40,hn.y)),vm);mt=vm;ro=mix(ro,.13,vm);}
        else if(id==2){col=vec3(.95,.55,.18)*.55;ro=.06;mt=.95;} else if(id==3){col=dk*1.6;ro=.8;} else if(id==4){col=ve*.8;ro=.7;} else if(id==5){col=dk;ro=.6;} else if(id==6){col=go;ro=.4;em=.3;}
        else if(id==7){float v=vK.z,u=vK.y;float bnd=v+.22*(u-.4);col=mix(iv,vec3(.97,.42,.12),smoothstep(.30,.34,bnd));col=mix(col,ve,smoothstep(.52,.56,bnd));col=mix(col,vec3(.42,.03,.04),smoothstep(.84,.88,bnd));float rib=abs(fract(v*5.+.5)-.5);float ln=smoothstep(.035,.012,rib);col*=1.-.30*smoothstep(.16,.0,rib);col=mix(col,go,ln*.75);em=ln*.55+smoothstep(.93,.99,u)*.8;if(vK.w<0.)col*=.8;col*=.86+.28*wv;}
        else{float v=vK.z,u=abs(vK.y-.5)*2.;col=mix(ve,vec3(.97,.42,.12),smoothstep(.45,.50,v));col=mix(col,iv,smoothstep(.78,.82,v));float rib=abs(fract(vK.y*4.+.5)-.5);col*=1.-.3*smoothstep(.15,0.,rib);em=smoothstep(.95,.99,v)*.8;}
        diffuseColor.rgb=col;oTrans=id>=7?.85:.1;`, fRough: 'roughnessFactor=ro;', fEmit: 'metalnessFactor=mt;totalEmissiveRadiance+=vec3(1.6,.85,.28)*em*(.10+uGlow*2.2)+diffuseColor.rgb*.055*(1.-mt);' }, this.u);
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dep.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, { uTime: G.uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP;uniform float uTime,uTuck,uSteer,uPitchIn,uFlut;varying vec4 vK;varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + DEF); };
    this.o = new THREE.Group(); const m = this.mesh = new THREE.Mesh(geo, mat); m.customDepthMaterial = dep; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.scale.setScalar(1.5); this.o.add(m); opaque.add(this.o);
    this.trails = [-1, 1].map(s => new Trail(glass, s));
  }
  tip(s, out) { const k = this.u.uTuck.value; return this.o.localToWorld(out.set(s * 1.5 * (1 - .5 * k), .12, 1.5 * (.3 + .5 * k))); }
}
class Trail {
  constructor(glass, side) {
    this.n = 70; this.side = side; this.pts = Array.from({ length: this.n }, () => V(0, -9999, 0)); const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(this.n * 6); this.d = new Float32Array(this.n * 6); this.k = new Float32Array(this.n * 4); const ix = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aD', new THREE.BufferAttribute(this.d, 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < this.n; i++) this.k.set([i / this.n, -1, i / this.n, 1], i * 4); g.setAttribute('aK', new THREE.BufferAttribute(this.k, 2)); g.setIndex(ix); this.u = { uA: { value: 0 }, uFlowK: { value: 0 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: `attribute vec3 aD;attribute vec2 aK;varying vec2 k;uniform float uFlowK;void main(){k=aK;vec3 v=normalize(cross(aD,cameraPosition-position)+1e-5);float w=(.035+.16*aK.x)*(1.+1.6*uFlowK);gl_Position=projectionMatrix*viewMatrix*vec4(position+v*aK.y*w,1.);}`, fragmentShader: `varying vec2 k;uniform float uA,uFlowK;void main(){float e=1.-abs(k.y);float a=e*pow(1.-k.x,1.6)*uA;gl_FragColor=vec4(mix(vec3(1.1,1.05,.95),mix(vec3(2.8,1.5,.45),vec3(2.4,.5,.2),k.x),uFlowK)*a,1.);}` })); m.frustumCulled = false; m.renderOrder = 6; this.m = m; glass.add(m);
  }
  reset(p) { for (const q of this.pts) q.copy(p); }
  push(p) { const q = this.pts.pop(); q.copy(p); this.pts.unshift(q); this.write(p); }
  write(p) { const n = this.n; for (let i = 0; i < n; i++) { const a = this.pts[i], b = this.pts[Math.min(i + 1, n - 1)], c = this.pts[Math.max(i - 1, 0)], x = c.x - b.x, y = c.y - b.y, z = c.z - b.z; const o = i * 6, s = i === 0 ? p : a; for (const h of [0, 3]) { this.p[o + h] = s.x; this.p[o + h + 1] = s.y; this.p[o + h + 2] = s.z; this.d[o + h] = x; this.d[o + h + 1] = y; this.d[o + h + 2] = z; } } this.g.attributes.position.needsUpdate = this.g.attributes.aD.needsUpdate = true; }
}
// ---- rings
export class Rings {
  constructor(glass, list) {
    this.list = list; const n = list.length, mkI = g => { const q = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv']) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); return q; };
    const P = new Float32Array(n * 4), D = new Float32Array(n * 3); this.S = new Float32Array(n * 3); list.forEach((r, i) => { P.set([r.p.x, r.p.y, r.p.z, r.r], i * 4); D.set([r.d.x, r.d.y, r.d.z], i * 3); }); const iP = new THREE.InstancedBufferAttribute(P, 4), iD = new THREE.InstancedBufferAttribute(D, 3); this.iS = new THREE.InstancedBufferAttribute(this.S, 3); this.iS.setUsage(THREE.DynamicDrawUsage);
    const VX = `attribute vec4 iP;attribute vec3 iD;attribute vec3 iS;varying vec3 s;varying vec2 u;varying vec3 wp;varying float rad;uniform float uTime;
      void main(){s=iS;u=uv;vec3 f=normalize(iD),r=normalize(cross(f,vec3(0.,1.,0.))),q=cross(r,f);float age=iS.y>0.?uTime-iS.y:-1.;float k=1.;if(age>=0.)k=1.+3.2*(1.-exp(-age*4.));float R=iP.w*k;vec3 p=position;`;
    const tor = mkI(new THREE.TorusGeometry(1, .5, 10, 72)); tor.setAttribute('iP', iP); tor.setAttribute('iD', iD); tor.setAttribute('iS', this.iS); tor.instanceCount = n;
    const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: useG({}), vertexShader: VX + `float a=atan(p.y,p.x);vec3 c=vec3(cos(a),sin(a),0.);vec3 o=(p-c)*2.;float dd=distance(iP.xyz,cameraPosition);float th=max(.030*iP.w,dd*.0011)*(1.+iS.x*.35)*(age>=0.?exp(-age*5.):1.);vec3 l=c*R+o*th;rad=a;wp=iP.xyz+r*l.x+q*l.y+f*l.z;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `varying vec3 s;varying vec2 u;varying vec3 wp;varying float rad;${COMMON}void main(){float age=s.y>0.?uTime-s.y:-1.;float d=distance(wp,cameraPosition);float run=.55+.45*sin(rad*3.-uTime*3.4);vec3 g=s.z>.5?vec3(4.6,.95,.28):vec3(3.4,2.15,.85);vec3 c=mix(g,vec3(5.,4.2,3.),run*.35)*mix(.62,1.75,s.x);float a=smoothstep(1500.,900.,d);if(age>=0.)a*=exp(-age*4.5);a*=mix(.55,1.,s.x)*smoothstep(1.,5.,d);gl_FragColor=vec4(applyAir(c,cameraPosition,wp),a);}` });
    const film = mkI(new THREE.PlaneGeometry(2.6, 2.6)); film.setAttribute('iP', iP); film.setAttribute('iD', iD); film.setAttribute('iS', this.iS); film.instanceCount = n;
    const mf = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: useG({}), vertexShader: VX + `wp=iP.xyz+(r*p.x+q*p.y)*R;u=p.xy;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `varying vec3 s;varying vec2 u;varying vec3 wp;${COMMON}void main(){float age=s.y>0.?uTime-s.y:-1.;float r=length(u),a=atan(u.y,u.x);float n=textureLod(uN3,vec3(a*.32+r*.35-uTime*.09,r*.5,uTime*.05),0.).a;float in1=smoothstep(1.,.55,r);float gl=exp(-pow((r-1.)*8.,2.))*.35+exp(-pow((r-1.)*2.6,2.))*.10;gl*=smoothstep(1.29,1.02,r);float v=step(r,1.)*pow(r,3.)*smoothstep(.42,.75,n)*.30;vec3 g=s.z>.5?vec3(1.9,.40,.12):vec3(1.5,.95,.42);float d=distance(wp,cameraPosition);float k=(gl+v)*mix(.4,1.25,s.x)*smoothstep(1400.,700.,d)*smoothstep(2.,14.,d);if(age>=0.)k=(gl*2.4+in1*.12)*exp(-age*4.);gl_FragColor=vec4(g*k,1.);}` });
    for (const [g, m] of [[tor, mt], [film, mf]]) { const o = new THREE.Mesh(g, m); (this.meshes ||= []).push(o); o.frustumCulled = false; o.renderOrder = 7; glass.add(o); } this.reset();
  }
  reset(from = 0) { this.list.forEach((r, i) => { if (r.s >= from) { r.hit = r.gone = false; this.S[i * 3 + 1] = 0; } this.S[i * 3 + 2] = r.ember ? 1 : 0; }); this.iS.needsUpdate = true; }
  next(k) { for (let i = 0; i < this.list.length; i++) this.S[i * 3] = i === k ? 1 : i === k + 1 ? .45 : 0; this.iS.needsUpdate = true; }
  hit(i) { this.list[i].hit = true; this.S[i * 3 + 1] = G.uTime.value; this.iS.needsUpdate = true; }
}
// ---- one pool for every spark, petal and splash
export class Bursts {
  constructor(glass, atlas) {
    const N = this.N = 1800, g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); g.setIndex(p.index); this.a = ['iP', 'iV', 'iK'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = N; this.i = 0; for (let i = 0; i < N; i++) this.a[0].array[i * 4 + 3] = -99;
    const [u0, v0, u1, v1] = cellUV(6), [a0, b0, a1, b1] = cellUV(7);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: useG({ uLeaf: { value: atlas } }), vertexShader: `attribute vec4 iP,iV,iK;varying vec2 u;varying vec4 k;varying float al;varying vec3 wp;${COMMON}void main(){float t=uTime-iP.w;float L=iK.x;float f=t/L;al=0.;if(f<0.||f>1.){gl_Position=vec4(0.,0.,-9.,1.);return;}float ty=iK.z;float dr=ty<.5?1.9:ty<1.5?2.6:.5;vec3 c=iP.xyz+iV.xyz*(1.-exp(-t*dr))/dr;c.y-=ty<.5?t*t*1.0:ty<1.5?t*.3:t*t*4.9;if(ty<.5)c+=vec3(sin(t*3.+iK.w*40.),sin(t*2.3+iK.w*20.)*.6,cos(t*2.7+iK.w*30.))*.7*t;
        float s=iK.y*(ty<.5?smoothstep(0.,.06,f)*smoothstep(1.,.7,f):ty<1.5?1.-f:.5+f*1.6);al=ty<.5?1.:1.-f;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec2 o=position.xy*s;float an=iK.w*40.+t*(ty<.5?5.:0.);o=mat2(cos(an),-sin(an),sin(an),cos(an))*o;if(ty<.5)o.x*=cos(t*6.+iK.w*50.)*.8+.2;wp=c+r*o.x+q*o.y;k=iK;u=ty<.5?mix(vec2(${u0},${v0}),vec2(${u1},${v1}),uv):mix(vec2(${a0},${b0}),vec2(${a1},${b1}),uv);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `varying vec2 u;varying vec4 k;varying float al;varying vec3 wp;uniform sampler2D uLeaf;${COMMON}void main(){vec4 t=texture2D(uLeaf,u);float sv=sunVis(wp);vec3 li=uSunCol*sv*.34+skyCol(vec3(0.,1.,0.))*1.6*skyVis(wp)+(k.z<.5?.62:.12);vec3 c;float a=t.a*al;if(k.z<.5){if(t.a<.4)discard;vec3 p=k.w<.45?vec3(.95,.22,.09):k.w<.8?vec3(.98,.50,.20):vec3(1.,.86,.72);c=p*li*(.5+.6*t.r);a=1.;}else if(k.z<1.5){c=mix(vec3(3.,1.75,.62),vec3(3.,.75,.25),k.w)*a;a*=.8;}else{float g=dot(li,vec3(.3,.5,.2));c=mix(vec3(g),li,.3)*vec3(1.05,.98,.88)+.10;a*=.30;}if(a<.01)discard;gl_FragColor=vec4(applyAir(c,cameraPosition,wp),a);}` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; glass.add(o); this.R = mulberry(3);
  }
  emit(type, n, p, v, spread, size, life, off = 0) { const [A, B, C] = this.a, R = this.R, st = this.i; for (let k = 0; k < n; k++) { const i = this.i; this.i = (i + 1) % this.N; const y = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - y * y), s = spread * Math.cbrt(R()); A.array.set([p.x + (R() - .5) * off, p.y + (R() - .5) * off, p.z + (R() - .5) * off, G.uTime.value + R() * .03], i * 4); B.array.set([v.x + Math.cos(a) * q * s, v.y + y * s, v.z + Math.sin(a) * q * s, 0], i * 4); C.array.set([life * (.6 + R() * .7), size * (.6 + R() * .9), type, R()], i * 4); } for (const b of this.a) b.needsUpdate = true; }
}
// ---- petals, pollen and glow-flies that make speed visible
export class Drift {
  constructor(glass, atlas, N) {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); g.setIndex(p.index); const R = mulberry(8), a = new Float32Array(N * 4).map(() => R()); g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; const [u0, v0, u1, v1] = cellUV(6); this.u = useG({ uLeaf: { value: atlas }, uVel: { value: V() }, uMix: { value: new THREE.Vector3(1, 0, 0) } });
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 iR;uniform vec3 uVel,uMix;varying vec2 u,q;varying float ty,h,al;varying vec3 wp;${COMMON}void main(){float L=84.;vec3 w=vec3(3.2,-1.1,-2.4)*uTime+vec3(sin(uTime*.8+iR.w*30.),sin(uTime*1.1+iR.w*50.)*.7,cos(uTime*.7+iR.w*40.))*1.6;vec3 c=cameraPosition+mod(iR.xyz*L+w-cameraPosition,L)-L*.5;h=iR.w;float d=distance(c,cameraPosition);
        ty=iR.w<uMix.x?0.:1.;al=smoothstep(L*.5,L*.32,d)*smoothstep(1.5,5.,d)*step(iR.w,uMix.x+uMix.y);if(al<=0.||c.y<.3&&uMix.z<.5){gl_Position=vec4(0.,0.,-9.,1.);return;}
        vec3 V=normalize(cameraPosition-c);if(ty<.5){float t=uTime*(2.+3.*fract(iR.w*17.))+iR.x*50.;vec3 a=normalize(vec3(cos(t),sin(t*.7),sin(t*1.1)));vec3 b=normalize(cross(a,V+.01));float s=.13+.15*fract(iR.w*31.);vec3 st=uVel*.0042;wp=c+a*position.x*s+b*position.y*s*.8+st*(position.x+.5);}
        else{vec3 st=uVel*.010+vec3(0.,.02,0.);vec3 sd=normalize(cross(normalize(st+1e-4),V));float s=.045+.05*fract(iR.w*31.);wp=c+st*(uv.y-.5)+sd*position.x*s+normalize(st+1e-4)*(uv.y-.5)*s;}
        q=uv*2.-1.;u=mix(vec2(${u0},${v0}),vec2(${u1},${v1}),uv);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `varying vec2 u,q;varying float ty,h,al;varying vec3 wp;uniform sampler2D uLeaf;${COMMON}void main(){float cv=caveMask(wp);if(ty<.5){vec4 t=texture2D(uLeaf,u);if(t.a<.35)discard;float hh=fract(h*13.);vec3 p=hh<.5?vec3(.95,.24,.10):hh<.8?vec3(.98,.52,.22):vec3(1.,.86,.72);vec3 V=normalize(cameraPosition-wp);float bk=pow(max(dot(-V,uSunDir),0.),2.);vec3 li=uSunCol*sunVis(wp)*(.26+.4*bk)+skyCol(vec3(0.,1.,0.))*1.6*skyVis(wp);gl_FragColor=vec4(p*li*(.6+.5*t.r),al);}
        else{float e=exp(-dot(q,q)*3.5);vec3 c=mix(vec3(1.,.82,.5)*(.25+1.5*sunVis(wp)),caveGlow(wp)*7.,cv);float tw=.6+.4*sin(uTime*5.+h*90.);gl_FragColor=vec4(c*tw,e*al*.75);}}` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; glass.add(o);
  }
}
