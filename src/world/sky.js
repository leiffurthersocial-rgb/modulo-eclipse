import * as THREE from 'three';
import { scene } from '../render/renderer.js';
import { GLSL_NOISE, GLSL_SUN, uniforms } from '../render/uniforms.js';

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(320, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: uniforms,
    vertexShader:
      'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 uTop,uHor,uCor,uFlC,uTop2,uHor2,uCor2;uniform vec4 uSide;uniform float uT,uFl,uDark,uFlare,uMoon;${GLSL_NOISE}
void main(){vec3 r=normalize(d);
 // Two skies share the world while they fight over it
 float line=dot(r.xz,uSide.xy)-uSide.z*.045+(h2(floor(vec2(r.y*26.,uT*7.)))-.5)*.05,other=uSide.w*step(0.,line);
 vec3 uTop=mix(uTop,uTop2,other),uHor=mix(uHor,uHor2,other),uCor=mix(uCor,uCor2,other);
 vec3 S=${GLSL_SUN};
 float a0=acos(clamp(dot(r,S),-1.,1.)),a=a0,e=max(r.y,0.);
 vec3 c=mix(uHor,uTop,pow(clamp(e*1.5+.02,0.,1.),.55));
 vec3 X=normalize(cross(S,vec3(0,1,0))),Y=cross(X,S);vec2 q=vec2(dot(r,X),dot(r,Y));
 // The eclipse is built of blocks too
 if(a0<.9){q=(floor(q/.0125)+.5)*.0125;a=asin(min(length(q),1.));}
 vec2 sp=vec2(atan(r.x,r.z),r.y);vec2 cp=floor(sp*vec2(70.,110.));
 float band=fb(cp*vec2(.045,.17)+vec2(uT*.02,0.));
 c=mix(c,uHor*1.25,smoothstep(.46,.78,band)*.65*smoothstep(.75,.05,e));
 c+=uCor*exp(-a0*3.2)*.55*(1.-uDark*.7);
 vec2 st=floor(sp*vec2(230.,300.));float sr=h2(st);c+=step(.9965,sr)*(.55+.45*sin(uT*2.+sr*900.))*smoothstep(.12,.5,e)*vec3(1.,.9,.85);
 float an=atan(q.y,q.x),R=.155,ry=.5+.5*fb(vec2(an*4.+3.,uT*.12))+.35*n2(vec2(an*17.,uT*.3));
 float k=a-R;
 c+=uCor*ry*(1.+uFlare*1.6)*(exp(-max(k,0.)*26.)*3.2+exp(-max(k,0.)*(8.-4.*uFlare))*.9)*step(0.,k)*(1.-uDark*.45);
 c=mix(c,uTop*.12,step(k,0.));
 // What the moon has not covered yet. It closes as the fight wears on
 float bit=step(k,0.)*step(R,length(q-vec2(-.052,-.034)*(1.-uMoon)));c=mix(c,(uCor+.25)*2.6,bit);
 c+=uCor*7.*step(abs(k-.004),.0075)*.75*(.35+1.2*pow(max(cos(an-2.2),0.),14.));
 // Curtains of light in the colour of the sky, stronger while someone holds it
 float cu=fb(vec2(sp.x*5.+uT*.05,uT*.08)),cv=e-.16-cu*.22;
 c+=uCor*exp(-abs(cv)*mix(26.,7.,step(0.,cv)))*(.35+.65*n2(vec2(sp.x*60.,uT*.6)))*smoothstep(.42,.7,cu)*(.07+.3*uFlare)*(1.-uDark*.6);
 float cell=h2(floor(sp*vec2(9.,14.))+floor(uT*18.));c+=uFlC*uFl*(.25+.9*cell*smoothstep(.6,.0,e));
 c+=(uCor+.4)*uSide.w*2.5*exp(-abs(line)*70.);
 gl_FragColor=vec4(c,1.);}`,
  }),
);

sky.layers.enable(1);
sky.frustumCulled = false;
sky.name = 'sky';
scene.add(sky);

{
  // A sea of cloud made of cubes
  const n = 104,
    s = 3.1,
    g = new THREE.BoxGeometry(s, s * 5, s),
    m = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: `uniform float uT,uVor;varying vec3 n,w;varying float h,id;${GLSL_NOISE}
void main(){vec2 o=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float r=length(o);
 float sw=uVor*2.6*exp(-r*.018);vec2 q=mat2(cos(sw),sin(sw),-sin(sw),cos(sw))*o;
 h=fb(q*.028+vec2(uT*.035,uT*.012));h+=.32*n2(q*.09-uT*.05)-.1;id=h2(o);
 vec3 p=position;float y=floor((h-.42)*26.+id*1.6)*.62-uVor*9.*exp(-r*r*.0009);
 p.y+=y-17.-7.*exp(-r*r*.004);w=p+vec3(o.x,0,o.y);n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform vec3 uCA,uCB,uHor,uCor,uFlC,uCA2,uCB2,uHor2,uCor2;uniform vec4 uSide;uniform float uFl,uT;varying vec3 n,w;varying float h,id;${GLSL_NOISE}
void main(){float other=uSide.w*step(uSide.z,dot(w.xz,uSide.xy));
 vec3 uCA=mix(uCA,uCA2,other),uCB=mix(uCB,uCB2,other),uHor=mix(uHor,uHor2,other),uCor=mix(uCor,uCor2,other);
 vec3 d=w-cameraPosition;float l=length(d);d/=l;float g=pow(max(dot(d,${GLSL_SUN}),0.),4.);
 float t=smoothstep(.3,.95,h);vec3 c=mix(uCA,uCB,t*(n.y>.5?1.:.34)+.04)*(.85+.3*id);
 c+=uCor*g*(n.y>.5?.5:.07)*t;
 c+=uFlC*uFl*(.1+1.6*step(.72,h2(floor(w.xz*.05)+floor(uT*16.))));
 float f=1.-exp(-l*l*.000075);c=mix(c,uHor*(.55+1.3*pow(max(dot(d,${GLSL_SUN}),0.),5.)),f);gl_FragColor=vec4(c,1.);}`,
    });
  const c = new THREE.InstancedMesh(g, m, n * n),
    q = new THREE.Matrix4();
  let i = 0;
  for (let x = 0; x < n; x++)
    for (let z = 0; z < n; z++)
      c.setMatrixAt(i++, q.makeTranslation((x - n / 2 + 0.5) * s, 0, (z - n / 2 + 0.5) * s));
  c.frustumCulled = false;
  c.name = 'clouds';
  scene.add(c);
}
