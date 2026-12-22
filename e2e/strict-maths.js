// Runs in the page before anything else. GLSL leaves pow() of a negative number and normalize() of
// a zero vector undefined: many graphics cards answer NaN, while the software renderer used for
// tests hides it. This makes every shader answer NaN, so the tests see what those cards would show.
export function strictMaths() {
  const proto = WebGL2RenderingContext.prototype,
    original = proto.shaderSource;
  const helpers = `
#define NAN_ uintBitsToFloat(0x7fc00000u)
float xpow(float a,float b){return a<0.?NAN_:pow(a,b);}
vec2 xpow(vec2 a,vec2 b){return vec2(xpow(a.x,b.x),xpow(a.y,b.y));}
vec3 xpow(vec3 a,vec3 b){return vec3(xpow(a.xy,b.xy),xpow(a.z,b.z));}
vec4 xpow(vec4 a,vec4 b){return vec4(xpow(a.xyz,b.xyz),xpow(a.w,b.w));}
vec2 xnormalize(vec2 a){return dot(a,a)==0.?vec2(NAN_):normalize(a);}
vec3 xnormalize(vec3 a){return dot(a,a)==0.?vec3(NAN_):normalize(a);}`;
  proto.shaderSource = function (shader, source) {
    if (this.getShaderParameter(shader, this.SHADER_TYPE) === this.FRAGMENT_SHADER) {
      const lines = source.split('\n');
      let head = 0;
      lines.forEach((l, i) => /^\s*(#version|#extension|precision )/.test(l) && (head = i + 1));
      const body = lines
        .slice(head)
        .map((l) => (/^\s*#define/.test(l) ? l : l.replace(/\b(pow|normalize)\s*\(/g, 'x$1(')));
      source = [...lines.slice(0, head), helpers, ...body].join('\n');
    }
    original.call(this, shader, source);
  };
}
