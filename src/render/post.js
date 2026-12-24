import { sun } from './lights.js';
import * as THREE from 'three';
import { camera, mirror, renderer, scene } from './renderer.js';
import { GLSL_NOISE, GLSL_SANE, SUN, uniforms } from './uniforms.js';
import { PI, clamp, color, easeOut, floor, max, min, sqrt, vec3 } from '../core/math.js';
import { floorUniforms, reflectionTarget } from '../world/floor.js';
import { screen } from './screen.js';
import { settings } from '../core/settings.js';
import { tmp } from '../core/scratch.js';

// Post: bloom chain, ambient occlusion, light shafts, grade
const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
let sceneTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
sceneTarget.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const LV = 6;
const dn = [...Array(LV)].map(() => new THREE.WebGLRenderTarget(4, 4, hdr));
const up = [...Array(LV - 1)].map(() => new THREE.WebGLRenderTarget(4, 4, hdr));
const aux = new THREE.WebGLRenderTarget(4, 4, hdr);
const fsG = new THREE.BufferGeometry();
fsG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const fsS = new THREE.Scene();
const fsC = new THREE.Camera();
const fsM = new THREE.Mesh(fsG);
fsM.frustumCulled = false;
fsS.add(fsM);

const fs = (uniforms, f) =>
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 u;' + f,
  });

const pass = (m, t) => {
  fsM.material = m;
  renderer.setRenderTarget(t);
  renderer.render(fsS, fsC);
};

const mDn = fs(
  { t: { value: null }, px: { value: new THREE.Vector2() }, f: { value: 0 } },
  `uniform sampler2D t;uniform vec2 px;uniform float f;${GLSL_SANE}vec3 s(float x,float y){vec3 c=sane(texture2D(t,u+px*vec2(x,y)).rgb);return f>.5?min(c,vec3(24.))/(1.+max(c.r,max(c.g,c.b))*.06):c;}
void main(){gl_FragColor=vec4(s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125,1.);}`,
);

const mUp = fs(
  { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } },
  `uniform sampler2D t,b;uniform vec2 px;vec3 s(float x,float y){return texture2D(t,u+px*vec2(x,y)).rgb;}
void main(){vec3 c=s(0.,0.)*.25+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*.125+(s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))*.0625;gl_FragColor=vec4(texture2D(b,u).rgb+c*.92,1.);}`,
);

const mAux = fs(
  {
    t: { value: dn[1].texture },
    d: { value: sceneTarget.depthTexture },
    sp: { value: new THREE.Vector3() },
    pr: { value: new THREE.Vector4() },
    asp: { value: 1 },
  },
  `uniform sampler2D t,d;uniform vec3 sp;uniform vec4 pr;uniform float asp;
float Z(vec2 p){float z=texture2D(d,p).r*2.-1.;return pr.w/(z+pr.z);}
vec3 P(vec2 p){float z=Z(p);return vec3((p*2.-1.)*pr.xy*z,-z);}
void main(){float ig=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec3 p=P(u);float ao=1.;if(p.z>-60.){vec3 n=cross(dFdx(p),dFdy(p));n/=max(length(n),1e-12);float R=.55,s=0.;
  for(int i=0;i<N;i++){float k=(float(i)+ig)/float(N),a=float(i)*2.4+ig*6.28;vec2 o=vec2(cos(a),sin(a)*asp)*k*R/(-p.z*pr.x)*.5;vec3 q=P(u+o)-p;float l=max(length(q),1e-5);s+=max(dot(q/l,n)-.12,0.)*smoothstep(R*1.6,0.,l);}ao=clamp(1.-s*2.4/float(N),0.,1.);}
 vec3 g=vec3(0.);if(sp.z>0.){vec2 e=(sp.xy-u)*.92;for(int i=0;i<G;i++){vec2 q=u+e*(float(i)+ig)/float(G);g+=min(texture2D(t,q).rgb,vec3(3.))*step(.99999,texture2D(d,q).r)*(1.-float(i)/(float(G)*1.3));}g*=sp.z/float(G);}
 gl_FragColor=vec4(g,ao);}`,
);

mAux.defines = { N: 10, G: 20 };

const finalUniforms = {
  t: { value: sceneTarget.texture },
  b: { value: up[0].texture },
  s: { value: dn[1].texture },
  x: { value: aux.texture },
  d: { value: sceneTarget.depthTexture },
  px: { value: new THREE.Vector2() },
  R: { value: [...Array(4)].map(() => new THREE.Vector4()) },
  asp: { value: 1 },
  uT: uniforms.uT,
  ca: { value: 0 },
  rad: { value: 0 },
  imp: { value: 0 },
  impC: { value: color('#fff') },
  way: { value: 0 },
  spl: { value: 0 },
  wh: { value: 0 },
  whC: { value: color('#fff') },
  dof: { value: 0 },
  fz: { value: 10 },
  pr: { value: new THREE.Vector4() },
  ctr: { value: new THREE.Vector2(0.5, 0.5) },
  sat: { value: 1 },
  ho: { value: new THREE.Vector4() },
  // xy where the cracks come from, z how many, w mirrored
  cr: { value: new THREE.Vector4() },
};

const mFin = fs(
  finalUniforms,
  `uniform sampler2D t,b,s,x,d;uniform vec2 px,ctr;uniform vec4 R[4],pr,ho,cr;uniform float asp,uT,ca,rad,imp,way,spl,wh,dof,fz,sat;uniform vec3 impC,whC;${GLSL_NOISE}${GLSL_SANE}
// Splinters: which one this is (xy) and how close to its edge (z)
vec3 splinter(vec2 q){vec2 g=floor(q),f=fract(q),id=g,m=vec2(0.);float a=9.,e=9.;
 for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j)),k=g+o,w=o+vec2(h2(k),h2(k+7.3))*.9+.05-f;float l=dot(w,w);if(l<a){a=l;id=k;m=w;}}
 // straight cracks: the distance to the line halfway between two centres
 for(int i=-2;i<3;i++)for(int j=-2;j<3;j++){vec2 o=vec2(float(i),float(j)),k=g+o,w=o+vec2(h2(k),h2(k+7.3))*.9+.05-f,r=w-m;float l=length(r);if(l>.01)e=min(e,dot(.5*(m+w),r/l));}
 return vec3(id,e);}
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec2 p=u;if(cr.w>0.)p.x=1.-p.x;
 float ck=0.;if(cr.z>0.){vec2 q=(u-cr.xy)*vec2(asp,1.);float l=length(q);vec3 v=splinter(q*vec2(2.6,3.4)+20.);
  // the cracks run outwards, so the rim of the picture is the last to go
  float on=smoothstep(cr.z*2.1,cr.z*1.5,l+h2(v.xy)*.25);vec2 k=vec2(h2(v.xy+3.),h2(v.xy+5.))-.5;p+=k*on*(.035+.09*cr.z)+vec2(0.,on*max(cr.z-1.,0.)*(.6+h2(v.xy)));
  ck=on*(1.-smoothstep(.006,.02,v.z))+on*(h2(v.xy+9.)-.5)*.16;}
 if(spl>0.){vec2 q=(p-.5)*vec2(asp,1.);float sd=sign(q.y-q.x*.32);p+=vec2(.95,.3)*sd*spl*.05;}
 for(int i=0;i<4;i++){vec2 q=(p-R[i].xy)*vec2(asp,1.);float l=length(q),k=l-R[i].z;p-=normalize(q+1e-5)/vec2(asp,1.)*R[i].w*exp(-k*k*260.);}
 if(ho.w>0.){vec2 q=(p-ho.xy)*vec2(asp,1.);float l=length(q)+1e-4;p-=q/l/vec2(asp,1.)*ho.w*ho.z*ho.z/max(l,ho.z*.75)*smoothstep(ho.z*6.,ho.z,l);}
 vec2 e=p-.5,o=e*(.0012+ca*.02)*(.3+dot(e,e)*4.);
 vec3 c=sane(vec3(texture2D(t,p+o).r,texture2D(t,p).g,texture2D(t,p-o).b));
 float z=texture2D(d,p).r*2.-1.;z=pr.w/(z+pr.z);
 float bl=dof*clamp(smoothstep(fz*1.35,fz*3.+5.,z)+smoothstep(fz*.62,fz*.3,z),0.,1.);c=mix(c,texture2D(s,p).rgb*.5+texture2D(s,p+px*5.).rgb*.25+texture2D(s,p-px*5.).rgb*.25,bl);
 float hk=ho.w>0.?smoothstep(ho.z*.86,ho.z*.99,length((u-ho.xy)*vec2(asp,1.))):1.;c*=hk;
 if(rad>.01){vec3 a=c;for(int i=1;i<9;i++)a+=min(sane(texture2D(t,mix(p,ctr,float(i)*.012*rad)).rgb),vec3(9.));c=a/9.;}
 vec4 xx=(texture2D(x,p+px*vec2(1.5,.5))+texture2D(x,p+px*vec2(-.5,1.5))+texture2D(x,p+px*vec2(-1.5,-.5))+texture2D(x,p+px*vec2(.5,-1.5)))*.25;
 c*=mix(vec3(.1,.07,.13),vec3(1.),mix(1.,xx.a,1.-bl));
 vec3 st=vec3(0.);for(int i=1;i<9;i++){float o=(float(i)-.5)*.021;float w=1.-float(i)/9.;st+=(max(texture2D(s,p+vec2(o,0.)).rgb-1.6,0.)+max(texture2D(s,p-vec2(o,0.)).rgb-1.6,0.))*w;}
 c+=min(st,vec3(14.))*vec3(.8,.85,1.1)*.012*hk;
 c+=(texture2D(b,p).rgb*.072+xx.rgb*.13)*(.12+.88*hk);
 float L=dot(c,vec3(.3,.55,.15));c=mix(vec3(L),c,sat);
 c=aces(c*1.12);c=pow(c,vec3(1./2.2));c=mix(c,whC,min(wh*wh*1.2,1.));
 c=mix(c,c*c*(3.-2.*c),.35);
 float vg=dot(u-.5,u-.5);c*=1.-vg*.75;c+=(h2(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;
 if(spl>0.){vec2 q=(u-.5)*vec2(asp,1.);float k=abs(q.y-q.x*.32);c+=vec3(.9,.7,1.)*smoothstep(.006*spl+.001,0.,k)*2.;}
 if(ck!=0.)c=ck>.1?mix(c,vec3(.93,.86,1.),min(ck,1.)*.8):c*(1.+ck*2.);
 if(imp>0.){float a=atan((u.y-ctr.y),(u.x-ctr.x)*asp),r=length((u-ctr)*vec2(asp,1.));vec2 v=(u-ctr)*vec2(asp,1.);float jt=floor(uT*24.)*7.,clear=smoothstep(.22,.6,r),ln;
  if(way<.5)ln=step(.62,n2(vec2(a*26.,jt)));
  else if(way<1.5)ln=step(.66,n2(vec2((v.x*.5+v.y)*34.+jt,(v.x-v.y*.5)*1.5)));
  else if(way<2.5)ln=step(.6,n2(vec2(r*30.-jt,floor(a*2.5))));
  else if(way<3.5)ln=1.-smoothstep(.02,.05,splinter(v*3.+jt).z);
  else if(way<4.5)ln=step(abs(v.y-v.x*.12),.012+.5*step(.8,n2(vec2(v.y*40.,jt))));
  else ln=step(.7,n2(vec2(v.x*48.+jt,v.y*2.)));
  ln*=clear;
  // Read from the scene itself: after the glow and the flash there would be no fighters left to see
  vec3 q=pow(aces(sane(texture2D(t,p).rgb)*1.05),vec3(1./2.2));float k=step(.46,dot(q,vec3(.35,.45,.2)))*(1.-ln);k=imp>.5?1.-k:k;c=mix(vec3(.03,.01,.04),impC,k);}
 gl_FragColor=vec4(c,1.);}`,
);

// Count every pass of a frame, not only the last
renderer.info.autoReset = false;

let W = 0;
let H = 0;

/** 0 low, 1 medium, 2 high, 3 ultra: finer shadows, sharper reflections, smoother edges, deeper shade. */
export function setQuality(q) {
  settings.quality = q;
  const top = q > 2,
    s = top ? 4096 : 2048;
  if (sun.shadow.mapSize.x !== s) {
    sun.shadow.mapSize.set(s, s);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  if (sceneTarget.samples !== (top ? 8 : 4)) {
    sceneTarget.samples = top ? 8 : 4;
    sceneTarget.dispose();
  }
  if (mAux.defines.N !== (top ? 24 : 10)) {
    Object.assign(mAux.defines, { N: top ? 24 : 10, G: top ? 40 : 20 });
    mAux.needsUpdate = true;
  }
  resize();
}

export function resize() {
  W = innerWidth;
  H = innerHeight;
  settings.scale = min(settings.scale, sqrt((settings.quality > 2 ? 8.3e6 : 3.2e6) / max(1, W * H)));
  renderer.setPixelRatio(1);
  const w = max(2, floor(W * settings.scale)),
    h = max(2, floor(H * settings.scale));
  renderer.setSize(w, h, false);
  sceneTarget.setSize(w, h);
  aux.setSize(w >> 1 || 1, h >> 1 || 1);
  const m = settings.quality > 2 ? 0 : 1;
  reflectionTarget.setSize(w >> m || 1, h >> m || 1);
  let a = w,
    b = h;
  for (let i = 0; i < LV; i++) {
    a = max(1, a >> 1);
    b = max(1, b >> 1);
    dn[i].setSize(a, b);
    if (i < LV - 1) up[i].setSize(a, b);
  }
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  finalUniforms.px.value.set(1 / w, 1 / h).multiplyScalar(1.3);
  finalUniforms.asp.value = mAux.uniforms.asp.value = W / H;
}

const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export function draw(look) {
  renderer.info.reset();
  camera.updateMatrixWorld();
  const rf = settings.quality > 0 && camera.position.y > 0.05;
  floorUniforms.uRf.value = rf ? 1 : 0;
  if (rf) {
    mirror.fov = camera.fov;
    mirror.aspect = camera.aspect;
    mirror.updateProjectionMatrix();
    mirror.position.copy(camera.position);
    mirror.position.y *= -1;
    const u = vec3(0, 1, 0).applyQuaternion(camera.quaternion);
    mirror.up.set(u.x, -u.y, u.z).negate();
    const f = vec3(0, 0, -1).applyQuaternion(camera.quaternion);
    mirror.lookAt(tmp.copy(mirror.position).add(vec3(f.x, -f.y, f.z)));
    mirror.updateMatrixWorld();
    floorUniforms.uRM.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(reflectionTarget);
    renderer.render(scene, mirror);
    renderer.shadowMap.autoUpdate = true;
  }
  renderer.setRenderTarget(sceneTarget);
  renderer.render(scene, camera);
  const e = camera.projectionMatrix.elements,
    pr = mAux.uniforms.pr.value.set(1 / e[0], 1 / e[5], e[10], e[14]);
  // view depth = e14 / (ndc + e10)
  pr.w = e[14];
  finalUniforms.pr.value.copy(pr);
  mDn.uniforms.f.value = 1;
  let src = sceneTarget;
  for (let i = 0; i < LV; i++) {
    mDn.uniforms.t.value = src.texture;
    mDn.uniforms.px.value.set(1 / src.width, 1 / src.height);
    pass(mDn, dn[i]);
    src = dn[i];
    mDn.uniforms.f.value = 0;
  }
  src = dn[LV - 1];
  for (let i = LV - 2; i >= 0; i--) {
    mUp.uniforms.t.value = src.texture;
    mUp.uniforms.b.value = dn[i].texture;
    mUp.uniforms.px.value.set(1 / src.width, 1 / src.height);
    pass(mUp, up[i]);
    src = up[i];
  }
  const s = tmp.copy(SUN).multiplyScalar(300).add(camera.position).project(camera),
    fr = vec3(0, 0, -1).applyQuaternion(camera.quaternion).dot(SUN);
  mAux.uniforms.sp.value.set(
    s.x * 0.5 + 0.5,
    s.y * 0.5 + 0.5,
    max(0, fr - 0.35) * 1.5 * (1 - uniforms.uDark.value * 0.8),
  );
  pass(mAux, aux);
  finalUniforms.R.value.forEach((q, i) => {
    const r = screen.rings[i];
    if (!r) {
      q.set(0, 0, 0, 0);
      return;
    }
    tmp.copy(r.p).project(camera);
    q.set(
      tmp.x * 0.5 + 0.5,
      tmp.y * 0.5 + 0.5,
      easeOut(min(1, r.t)) * 0.75 * r.sp,
      tmp.z < 1 ? 0.022 * r.s * (1 - r.t) * (settings.calm ? 0.4 : 1) : 0,
    );
  });
  if (screen.hole) {
    tmp.copy(screen.hole.p).project(camera);
    finalUniforms.ho.value.set(
      tmp.x * 0.5 + 0.5,
      tmp.y * 0.5 + 0.5,
      (screen.hole.r / camera.position.distanceTo(screen.hole.p) / Math.tan((camera.fov * PI) / 360)) * 0.5,
      tmp.z < 1 ? 1 : 0,
    );
  } else finalUniforms.ho.value.w = 0;
  tmp.copy(look).project(camera);
  finalUniforms.ctr.value.set(clamp(tmp.x * 0.5 + 0.5), clamp(tmp.y * 0.5 + 0.5));
  finalUniforms.ca.value = screen.ca;
  finalUniforms.rad.value = settings.calm ? 0 : screen.radial;
  finalUniforms.imp.value = screen.impact > 0 ? (screen.impact > 0.05 ? 1 : 0.3) : 0;
  finalUniforms.impC.value.copy(screen.impactC);
  finalUniforms.way.value = screen.way;
  finalUniforms.spl.value = screen.split;
  finalUniforms.cr.value.set(screen.crack.x, screen.crack.y, screen.shatter, screen.mirror);
  finalUniforms.sat.value = screen.sat;
  finalUniforms.wh.value = screen.white;
  finalUniforms.whC.value.copy(screen.whiteC);
  finalUniforms.dof.value = settings.quality > 0 ? screen.dof : 0;
  finalUniforms.fz.value = camera.position.distanceTo(look);
  pass(mFin, null);
}
