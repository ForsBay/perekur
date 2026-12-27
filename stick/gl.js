// 3D-движок «Стикарии» на голом WebGL2. Всё круглое рисуется капсулами одним вызовом, всё угловатое коробками, искры и дым плоскими частицами.
// Оси: x поперёк поля, y вверх, z вдоль поля (0 своя крепость, L чужая)
export const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

/* ---------- матрицы (столбцами) ---------- */
export const persp = (fy, as, n, f) => { const t = 1 / Math.tan(fy / 2), k = 1 / (n - f); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * k, -1, 0, 0, 2 * f * n * k, 0]); };
export const ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
export function look(e, c, up = [0, 1, 0]) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = 1 / (Math.hypot(zx, zy, zz) || 1); zx *= l; zy *= l; zz *= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = 1 / (Math.hypot(xx, xy, xz) || 1); xx *= l; xy *= l; xz *= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
export function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }

/* ---------- шейдеры ---------- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision mediump sampler2DShadow;
vec3 fin(vec3 c){ c=sqrt(max(c,0.)/(1.+max(c,0.)*.2)); c=mix(vec3(dot(c,vec3(.3,.58,.12))),c,1.05); c=clamp(c,0.,1.); return mix(c,c*c*(3.-2.*c),.3); }
`;
const LIGHT = `
uniform vec3 uSun,uSunC,uAmb,uGnd,uFog,uRim,uEye; uniform float uFogD,uShOn; uniform mat4 uSh; uniform sampler2DShadow uShT;
float shadow(vec3 p,float nl){ if(uShOn<.5) return 1.; vec4 q=uSh*vec4(p,1.); vec3 s=q.xyz*.5+.5; if(s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>1.) return 1.; float b=.0011+.0016*(1.-nl),t=.0008,r=0.; s.z-=b; r+=texture(uShT,s+vec3(-t,-t*.4,0)); r+=texture(uShT,s+vec3(t*.4,-t,0)); r+=texture(uShT,s+vec3(t,t*.4,0)); r+=texture(uShT,s+vec3(-t*.4,t,0)); vec2 e=abs(q.xy); return mix(r*.25,1.,smoothstep(.86,.98,max(e.x,e.y))); }
vec3 fogged(vec3 c,vec3 p){ float d=length(p-uEye); return mix(c,uFog,1.-exp(-pow(d*uFogD,1.7))); }
`;
const SHADE = LIGHT + `
in vec3 vN,vP; in vec4 vC; flat in float vF; out vec4 o;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); float nl=dot(N,uSun),s=nl>0.?shadow(vP+N*.03,max(nl,0.)):0.; float d=smoothstep(-.12,.85,nl)*mix(.0,1.,s); vec3 b=vC.rgb*vC.rgb; float m=vC.a;
 vec3 c=b*(mix(uGnd,uAmb,N.y*.5+.5)+uSunC*d); float f=pow(1.-max(dot(N,V),0.),3.); c+=uRim*f*(.35+.65*s)*(.45+m); if(m>.3&&m<.9){ vec3 H=normalize(uSun+V); c+=uSunC*pow(max(dot(N,H),0.),mix(18.,90.,m))*m*s*1.6; } if(m>.95) c=b*2.2; c=mix(c,vec3(1.6,1.5,1.3),vF); c=fogged(c,vP); o=vec4(fin(c),1.); }`;
const CAPS_V = `layout(location=0) in vec4 a; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec4 iC; layout(location=4) in float iF; uniform mat4 uVP;
vec3 N0; vec3 cap(){ vec3 x=iB.xyz-iA.xyz; float L=length(x); vec3 d=L>1e-4?x/L:vec3(0,1,0); vec3 u=normalize(abs(d.y)<.95?cross(d,vec3(0,1,0)):cross(d,vec3(1,0,0))),v=cross(d,u); N0=u*a.x+v*a.y+d*a.z; return mix(iA.xyz,iB.xyz,a.w)+N0*mix(iA.w,iB.w,a.w); }
`;
const BOX_V = `layout(location=0) in vec3 a; layout(location=5) in vec3 n; layout(location=1) in vec3 iP; layout(location=2) in vec4 iQ; layout(location=3) in vec3 iS; layout(location=4) in vec4 iC; uniform mat4 uVP;
vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;
const DEPTH_F = HEAD + `void main(){}`;
const SRC = {
  caps: [HEAD + CAPS_V + `out vec3 vN,vP; out vec4 vC; flat out float vF; void main(){ vP=cap(); vN=N0; vC=iC; vF=iF; gl_Position=uVP*vec4(vP,1.); }`, HEAD + SHADE],
  capsD: [HEAD + CAPS_V + `void main(){ gl_Position=uVP*vec4(cap(),1.); }`, DEPTH_F],
  box: [HEAD + BOX_V + `out vec3 vN,vP; out vec4 vC; flat out float vF; void main(){ vP=iP+rot(iQ,a*iS); vN=rot(iQ,n); vC=iC; vF=0.; gl_Position=uVP*vec4(vP,1.); }`, HEAD + SHADE],
  boxD: [HEAD + BOX_V + `void main(){ gl_Position=uVP*vec4(iP+rot(iQ,a*iS),1.); }`, DEPTH_F],
  ground: [HEAD + `layout(location=0) in vec3 a; layout(location=1) in vec3 n; uniform mat4 uVP; out vec3 vP,vN; void main(){ vP=a; vN=n; gl_Position=uVP*vec4(a,1.); }`,
    HEAD + LIGHT + `in vec3 vP,vN; out vec4 o; uniform vec3 uA,uB,uD; uniform vec4 uFld; uniform sampler2D uDec; uniform vec4 uAim[5]; uniform vec4 uAimC[5]; uniform float uT;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec3 N=normalize(vN); vec2 p=vP.xz; float fw=length(fwidth(p)),d1=smoothstep(.5,.08,fw),d2=smoothstep(.16,.02,fw); mat2 M=mat2(.8,.6,-.6,.8); vec2 p2=M*p; float n=ns(p*.13)*.55+ns(p2*.62)*.45,k=mix(.5,ns(p2*3.3)*.6+ns(p*7.1)*.4,d1); float fn=mix(.5,ns(M*p2*17.)*.55+ns(p2*37.)*.45,d2); k=k*.65+fn*.35; vec3 b=mix(uA,uB,smoothstep(.2,.8,n)); float w=abs(vP.x)+ns(p*.35)*5.; float path=1.-smoothstep(uFld.x*.32,uFld.x*.78,w); path*=smoothstep(-6.,3.,vP.z)*smoothstep(uFld.y+6.,uFld.y-3.,vP.z); float peb=smoothstep(.62,.78,ns(p*2.3+9.))*d1; path*=smoothstep(.12,.5,path+(k-.5)*.9); b=mix(b,uD*(.8+.4*k)+peb*.07,path*.82); b*=.72+.56*k; b*=b;
 vec2 q=vec2(vP.x/uFld.z*.5+.5,(vP.z+10.)/uFld.w); vec4 dc=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture(uDec,q):vec4(0.); b=mix(b,dc.rgb/max(dc.a,.001)*dc.rgb/max(dc.a,.001),dc.a*.86);
 float nl=dot(N,uSun),s=shadow(vP,max(nl,0.)); vec3 c=b*(uAmb+uSunC*max(nl,0.)*s); for(int i=0;i<5;i++) if(uAim[i].w>0.){ vec4 A=uAim[i]; float d=length(p-A.xy),e=uAimC[i].a; float r=smoothstep(.22,.0,abs(d-A.z))+(e>0.?.34*step(d,A.z*e)+.1*step(d,A.z):smoothstep(A.z,0.,d)*.22+.5*smoothstep(.16,.0,abs(d-A.z*fract(uT*.9)))*step(d,A.z)); c=mix(c,uAimC[i].rgb*1.5,min(1.,r*A.w)); } c=fogged(c,vP); o=vec4(fin(c),1.); }`],
  groundD: [HEAD + `layout(location=0) in vec3 a; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(a,1.); }`, DEPTH_F],
  grass: [HEAD + `layout(location=0) in vec2 a; layout(location=1) in vec4 iP; layout(location=2) in vec2 iS; uniform mat4 uVP; uniform float uT; uniform vec4 uWind; uniform vec4 uTr[8]; out vec3 vP; out float vH,vR;
void main(){ float c=cos(iP.w),s=sin(iP.w),t=a.y; vec3 p=iP.xyz; float g=sin(uT*uWind.z+p.x*.35+p.z*.22)*.5+sin(uT*uWind.z*2.3+p.z*.9)*.2; vec2 b=vec2(uWind.x,uWind.y)*(g+.6)*.45; for(int i=0;i<8;i++){ vec2 q=p.xz-uTr[i].xy; float d=length(q); b+=q/max(d,.05)*smoothstep(uTr[i].z,0.,d)*uTr[i].w; } float w=iS.y*(1.-t*.85)*a.x; vP=p+vec3(c*w+b.x*t*t*iS.x,iS.x*t*(1.-.35*min(1.,dot(b,b))),s*w+b.y*t*t*iS.x); vH=t; vR=fract(iP.w*7.3); gl_Position=uVP*vec4(vP,1.); }`,
    HEAD + LIGHT + `in vec3 vP; in float vH,vR; out vec4 o; uniform vec3 uG0,uG1; void main(){ vec3 b=mix(uG0,uG1,vH*(.7+.5*vR)); b*=b; float s=shadow(vP,1.); vec3 c=b*(uAmb+uSunC*(.45+.6*vH)*s); c=fogged(c,vP); o=vec4(fin(c),1.); }`],
  sky: [HEAD + `out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(v,.9999,1.); }`,
    HEAD + `in vec2 v; out vec4 o; uniform vec3 uR,uU,uF,uTop,uHor,uSun,uSunC,uM0,uM1; uniform vec2 uK; uniform float uT,uCl,uStar;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return ns(p)*.5+ns(p*2.1+7.)*.27+ns(p*4.3+3.)*.15+ns(p*8.7)*.08; }
void main(){ vec3 d=normalize(uF+uR*v.x*uK.x+uU*v.y*uK.y); float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(y,.55)); float sd=max(dot(d,uSun),0.); c+=uSunC*(pow(sd,900.)*3.+pow(sd,60.)*.35+pow(sd,7.)*.16);
 if(uStar>0.){ vec2 q=d.xz/(d.y+.25)*42.; float r=h(floor(q)); c+=step(.985,r)*smoothstep(.45,.0,length(fract(q)-.5))*uStar*smoothstep(.02,.3,d.y)*(.6+.4*sin(uT*2.+r*90.)); }
 if(d.y>.015){ vec2 q=d.xz/(d.y+.12)*1.3+vec2(uT*.012,0.); float n=smoothstep(1.-uCl,1.25-uCl*.55,fb(q)); vec3 cc=mix(uHor*1.05,uSunC*.55+uTop*.5,smoothstep(.3,.9,fb(q+uSun.xz*.35))); c=mix(c,cc,n*smoothstep(.015,.2,d.y)*.85); }
 float a=atan(d.x,d.z); float m0=.075+.12*fb(vec2(a*3.2,1.))+.03*ns(vec2(a*17.,2.)),m1=.02+.085*fb(vec2(a*5.1+9.,5.))+.02*ns(vec2(a*29.,8.)); c=mix(c,mix(uM0,uHor,.35-.35*smoothstep(0.,m0,d.y)),smoothstep(m0+.003,m0-.003,d.y)); c=mix(c,mix(uM1,uHor,.55-.55*smoothstep(-.02,m1,d.y)),smoothstep(m1+.003,m1-.003,d.y)); c*=c; o=vec4(fin(c),1.); }`],
  part: [HEAD + `layout(location=0) in vec2 a; layout(location=1) in vec4 iP; layout(location=2) in vec4 iV; layout(location=3) in vec4 iC; uniform mat4 uVP; uniform vec3 uR,uU; out vec2 v; out vec4 c; flat out float k; void main(){ v=a; c=iC; k=iV.w; vec3 p=iP.xyz; vec3 s=iV.xyz; float L=length(s); if(L>.001){ vec3 d=s/L,f=cross(uR,uU),w=normalize(cross(d,f)+uR*1e-4); p+=d*a.y*(L*.5+(k>3.5?0.:iP.w))+w*a.x*iP.w; } else p+=(uR*a.x+uU*a.y)*iP.w; gl_Position=uVP*vec4(p,1.); if(k<3.5){ vec4 q=uVP*vec4(p+cross(uR,uU)*iP.w*.9,1.); if(q.w>.4) gl_Position.z=q.z/q.w*gl_Position.w; } }`,
    HEAD + `in vec2 v; in vec4 c; flat in float k; out vec4 o; void main(){ float d=length(v); float a=k>3.5?1.:k<.5?smoothstep(1.,.0,d):k<1.5?smoothstep(1.,.82,d):k<2.5?smoothstep(.16,.02,abs(d-.84)):smoothstep(1.,.2,d)*(.7+.3*sin(v.x*7.+v.y*5.)); if(a<.01) discard; o=vec4(c.rgb*a*c.a,k<.5?0.:a*c.a); }`],
  dec: [HEAD + `layout(location=0) in vec2 a; layout(location=1) in vec4 iP; layout(location=2) in vec4 iC; uniform float uAsp; out vec2 v; out vec4 c; void main(){ v=a; c=iC; float s=sin(iP.w),q=cos(iP.w); vec2 r=vec2(a.x*q-a.y*s,a.x*s+a.y*q); gl_Position=vec4(iP.xy+r*iP.z*vec2(1.,uAsp),0.,1.); }`,
    HEAD + `in vec2 v; in vec4 c; out vec4 o; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } void main(){ float a=atan(v.y,v.x),d=length(v); float e=.62+.2*sin(a*5.+c.r*40.)+.12*sin(a*9.+c.g*60.); float k=smoothstep(e,e-.28,d)*c.a; if(k<.01) discard; o=vec4(c.rgb*k,k); }`],
};

/* ---------- поток одинаковых тел ---------- */
class Stream {
  constructor(gl, stride, max) { this.gl = gl; this.stride = stride; this.max = max; this.buf = new ArrayBuffer(stride * max); this.f = new Float32Array(this.buf); this.u = new Uint32Array(this.buf); this.n = 0; this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW); this.s = stride / 4; }
  up() { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); if (this.n) { gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * this.s); } }
}
export const rgba = (hex, m = 0) => { const v = parseInt(hex.slice(1), 16); return ((v >> 16 & 255) | (v & 0xff00) | (v & 255) << 16 | Math.round(m * 255) << 24) >>> 0; };
export const vec = hex => { const v = parseInt(hex.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };

export class GL {
  constructor(cv, F) {
    this.cv = cv; this.F = F; const gl = this.gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); if (!gl) throw Error('нет WebGL2');
    this.P = {}; for (const k in SRC) this.P[k] = this.prog(...SRC[k], k); this.lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    this.caps = new Stream(gl, 40, 9000); this.big = new Stream(gl, 40, 2600); this.box = new Stream(gl, 44, 3000); this.pt = new Stream(gl, 36, 2400); this.dec = new Stream(gl, 20, 256); this.mesh(); this.targets(); this.tr = new Float32Array(32); this.shN = 2; this.t = 0; this.trN = 0; this.aims = [];
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }
  prog(v, f, name) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(name + ': ' + gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(name + ': ' + gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  vao(parts, idx) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [vb, stride, at] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (const [loc, n, type, norm, off, div] of at) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, stride, off); if (div) gl.vertexAttribDivisor(loc, 1); } } if (idx) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bindVertexArray(null); return v; }
  data(a, el) { const gl = this.gl, b = gl.createBuffer(), t = el ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER; gl.bindVertexArray(null); gl.bindBuffer(t, b); gl.bufferData(t, a, gl.STATIC_DRAW); return b; }
  mesh() {
    const gl = this.gl, fl = gl.FLOAT, ub = gl.UNSIGNED_BYTE, cap = (seg, rows = [[-1.5708, 0], [-.7, 0], [0, 0], [0, 1], [.7, 1], [1.5708, 1]]) => { const v = [], ix = [], m = rows.length - 1; for (const [p, t] of rows) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; v.push(Math.cos(a) * Math.cos(p), Math.sin(a) * Math.cos(p), Math.sin(p), t); } for (let r = 0; r < m; r++) for (let i = 0; i < seg; i++) { const a = r * (seg + 1) + i, b = a + seg + 1; if (r) ix.push(a, a + 1, b + 1); if (r < m - 1) ix.push(a, b + 1, b); } return [new Float32Array(v), new Uint16Array(ix)]; };
    const C = this.caps.vb, inst = [C, 40, [[1, 4, fl, false, 0, 1], [2, 4, fl, false, 16, 1], [3, 4, ub, true, 32, 1], [4, 1, fl, false, 36, 1]]]; { const [v, i] = cap(10); this.nCap = i.length; this.vCap = this.vao([[this.data(v), 16, [[0, 4, fl, false, 0]]], inst], this.data(i, 1)); } { const [v, i] = cap(5); this.nCapL = i.length; this.vCapL = this.vao([[this.data(v), 16, [[0, 4, fl, false, 0]]], inst], this.data(i, 1)); }
    { const [v, i] = cap(20, [[-1.5708, 0], [-1.1, 0], [-.7, 0], [-.35, 0], [0, 0], [0, 1], [.35, 1], [.7, 1], [1.1, 1], [1.5708, 1]]); this.nBig = i.length; this.vBig = this.vao([[this.data(v), 16, [[0, 4, fl, false, 0]]], [this.big.vb, 40, inst[2]]], this.data(i, 1)); }
    const bv = [], bi = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const o = bv.length / 6, n = [0, 0, 0]; n[ax] = s; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0]; c[ax] = s * .5; c[(ax + 1) % 3] = p * .5; c[(ax + 2) % 3] = q * .5; bv.push(...c, ...n); } s > 0 ? bi.push(o, o + 1, o + 2, o, o + 2, o + 3) : bi.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    this.vBox = this.vao([[this.data(new Float32Array(bv)), 24, [[0, 3, fl, false, 0], [5, 3, fl, false, 12]]], [this.box.vb, 44, [[1, 3, fl, false, 0, 1], [2, 4, fl, false, 12, 1], [3, 3, fl, false, 28, 1], [4, 4, ub, true, 40, 1]]]], this.data(new Uint16Array(bi), 1));
    const quad = this.data(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); this.vPt = this.vao([[quad, 8, [[0, 2, fl, false, 0]]], [this.pt.vb, 36, [[1, 4, fl, false, 0, 1], [2, 4, fl, false, 16, 1], [3, 4, ub, true, 32, 1]]]]); this.vDec = this.vao([[quad, 8, [[0, 2, fl, false, 0]]], [this.dec.vb, 20, [[1, 4, fl, false, 0, 1], [2, 4, ub, true, 16, 1]]]]); this.vNone = gl.createVertexArray();
  }
  targets() {
    const gl = this.gl; this.shS = 1536; this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shS, this.shS); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.dW = 512; this.dH = 2048; this.dTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.dTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, this.dW, this.dH); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.dF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.dF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.dTex, 0); this.clean();
  }
  clean() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.dF); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  // земля с холмами по краям и трава; T тема края
  scene(T, L, R) {
    const gl = this.gl, F = this.F; this.T = T; this.L = L; this.fld = [F, L, F + 9, L + 20]; this.clean(); const nx = 72, nz = 120, x0 = -95, x1 = 95, z0 = -70, z1 = L + 110, H = this.H = (x, z) => { const a = Math.max(0, Math.abs(x) - F - 3), b = Math.max(0, -z - 16, z - L - 16), d = Math.hypot(a, b); return d <= 0 ? 0 : Math.min(1, d / 26) ** 1.6 * (T.hill || 7) * (.65 + .5 * Math.sin(x * .09 + z * .05) + .35 * Math.sin(z * .13 - x * .04)) * (1 + d * .012); };
    const v = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, e = .6, y = H(x, z), a = H(x - e, z) - H(x + e, z), b = H(x, z - e) - H(x, z + e), l = 1 / Math.hypot(a, 2 * e, b); v.push(x, y, z, a * l, 2 * e * l, b * l); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } this.nGr = ix.length; for (const b of this.old || []) gl.deleteBuffer(b); if (this.vGr) { gl.deleteVertexArray(this.vGr); gl.deleteVertexArray(this.vGs); } const b0 = this.data(new Float32Array(v)), b1 = this.data(new Uint16Array(ix), 1); this.vGr = this.vao([[b0, 24, [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12]]]], b1);
    const n = T.grass ? Math.round(15000 * T.grass) : 0, g = new Float32Array(Math.max(1, n) * 6); for (let i = 0; i < n; i++) { const side = R() < .55; let x = side ? (R() < .5 ? -1 : 1) * (F * .55 + R() ** 1.4 * 26) : (R() - .5) * F * 2.1, z = -12 + R() * (L + 30); g.set([x, H(x, z) - .03, z, R() * TAU, (side ? .62 : .34) * (.6 + R() * .9) * (T.gh || 1), .055 + R() * .06], i * 6); }
    const b2 = this.data(new Float32Array([-1, 0, 1, 0, -1, .5, 1, .5, 0, 1])), b3 = this.data(g); this.nGs = n; this.vGs = this.vao([[b2, 8, [[0, 2, gl.FLOAT, false, 0]]], [b3, 24, [[1, 4, gl.FLOAT, false, 0, 1], [2, 2, gl.FLOAT, false, 16, 1]]]]); this.old = [b0, b1, b2, b3];
  }
  resize(w, h) { if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }

  /* ---------- набор кадра ---------- */
  begin() { this.caps.n = this.big.n = this.box.n = this.pt.n = 0; this.trN = 0; this.aims.length = 0; }
  cap(ax, ay, az, ar, bx, by, bz, br, c, fl = 0) { const s = ar > .42 || br > .42 ? this.big : this.caps; if (s.n >= s.max) return; const i = s.n++ * 10, f = s.f; f[i] = ax; f[i + 1] = ay; f[i + 2] = az; f[i + 3] = ar; f[i + 4] = bx; f[i + 5] = by; f[i + 6] = bz; f[i + 7] = br; s.u[i + 8] = c; f[i + 9] = fl; }
  ball(x, y, z, r, c, fl = 0) { this.cap(x, y, z, r, x, y, z, r, c, fl); }
  boxq(x, y, z, sx, sy, sz, c, qx = 0, qy = 0, qz = 0, qw = 1) { const s = this.box; if (s.n >= s.max) return; const i = s.n++ * 11, f = s.f; f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = qx; f[i + 4] = qy; f[i + 5] = qz; f[i + 6] = qw; f[i + 7] = sx; f[i + 8] = sy; f[i + 9] = sz; s.u[i + 10] = c; }
  boxy(x, y, z, sx, sy, sz, c, yaw = 0) { this.boxq(x, y, z, sx, sy, sz, c, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)); }
  // плоский клинок от точки a к точке b: длинная ось y коробки вдоль ab, широкая сторона по w
  blade(ax, ay, az, bx, by, bz, w, th, c, wx = 1, wy = 0, wz = 0) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const L = Math.hypot(dx, dy, dz) || 1e-4; dx /= L; dy /= L; dz /= L; let k = wx * dx + wy * dy + wz * dz; wx -= dx * k; wy -= dy * k; wz -= dz * k; k = Math.hypot(wx, wy, wz); if (k < 1e-3) { wx = dy; wy = -dx; wz = 0; k = Math.hypot(wx, wy) || (wx = 1); } wx /= k; wy /= k; wz /= k; const zx = wy * dz - wz * dy, zy = wz * dx - wx * dz, zz = wx * dy - wy * dx;
    const t = wx + dy + zz; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(dz - zy) / s, (zx - wz) / s, (wy - dx) / s, s / 4]; } else if (wx > dy && wx > zz) { const s = Math.sqrt(1 + wx - dy - zz) * 2; q = [s / 4, (dx + wy) / s, (zx + wz) / s, (dz - zy) / s]; } else if (dy > zz) { const s = Math.sqrt(1 + dy - wx - zz) * 2; q = [(dx + wy) / s, s / 4, (zy + dz) / s, (zx - wz) / s]; } else { const s = Math.sqrt(1 + zz - wx - dy) * 2; q = [(zx + wz) / s, (zy + dz) / s, s / 4, (wy - dx) / s]; }
    this.boxq((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, w, L, th, c, q[0], q[1], q[2], q[3]);
  }
  // неподвижное (стены, деревья) запоминается один раз и потом просто копируется в поток
  mark() { return [this.caps.n, this.box.n, this.big.n]; }
  bake(m) { const c = this.caps, b = this.box, e = this.big, o = { e: e.u.slice(m[2] * 10, e.n * 10), c: c.u.slice(m[0] * 10, c.n * 10), b: b.u.slice(m[1] * 11, b.n * 11) }; c.n = m[0]; b.n = m[1]; e.n = m[2]; return o; }
  put(o) { const c = this.caps, b = this.box, e = this.big; e.u.set(o.e, e.n * 10); e.n += o.e.length / 10; c.u.set(o.c, c.n * 10); c.n += o.c.length / 10; b.u.set(o.b, b.n * 11); b.n += o.b.length / 11; }
  // полоска, повёрнутая к глазу: x y z середина, w длина, h толщина
  bar(x, y, z, w, h, c) { const R = this.R || [1, 0, 0]; this.dot(x, y, z, h, c, 4, R[0] * w, R[1] * w, R[2] * w); }
  // k: 0 свечение, 1 кружок, 2 кольцо, 3 дым, 4 полоска
  dot(x, y, z, r, c, k = 0, sx = 0, sy = 0, sz = 0) { const s = this.pt; if (s.n >= s.max) return; const i = s.n++ * 9, f = s.f; f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = r; f[i + 4] = sx; f[i + 5] = sy; f[i + 6] = sz; f[i + 7] = k; s.u[i + 8] = c; }
  // пятно на земле, r в метрах
  stain(x, z, r, c, a = Math.random() * TAU) { const s = this.dec; if (s.n >= s.max) return; const i = s.n++ * 5, f = s.f, F = this.fld; f[i] = x / F[2]; f[i + 1] = (z + 10) / F[3] * 2 - 1; f[i + 2] = r / F[2]; f[i + 3] = a; s.u[i + 4] = c; }
  trample(x, z, r, k) { if (this.trN < 8) this.tr.set([x, z, r, k], this.trN++ * 4); }

  /* ---------- вывод ---------- */
  light(p, sh) { const gl = this.gl, T = this.T, u = p.u; gl.uniform3fv(u.uSun, this.sun); gl.uniform3fv(u.uSunC, T.sunC); gl.uniform3fv(u.uAmb, T.amb); u.uGnd && gl.uniform3fv(u.uGnd, T.gnd); gl.uniform3fv(u.uFog, T.fog); u.uRim && gl.uniform3fv(u.uRim, T.rim); gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uFogD, T.fogD); gl.uniform1f(u.uShOn, sh ? 1 / this.shS * 1.6 : 0); if (sh) gl.uniform1f(u.uShOn, 1); gl.uniformMatrix4fv(u.uSh, false, this.shM); gl.uniform1i(u.uShT, 1); }
  draw(cam, dt, q = 1, o = null) {
    const gl = this.gl; if (this.lost || !this.T) return; const T = this.T, W = o?.W || this.cv.width, Hh = o?.H || this.cv.height; this.t += dt; const P = persp(cam.fov, W / Hh, .3, 420), V = look(cam.eye, cam.at, cam.up); this.eye = cam.eye; this.vp = mul(P, V); this.V = V; { const s = T.sun, l = Math.hypot(...s); this.sun = [s[0] / l, s[1] / l, s[2] / l]; } this.R = [V[0], V[4], V[8]]; this.U = [V[1], V[5], V[9]]; const Fw = [-V[2], -V[6], -V[10]];
    const ks = Math.tan(cam.fov / 2), S = Math.max(18, Math.min(46, cam.dist * 1.15)), c = [cam.at[0] + Fw[0] * S * .2, 0, cam.at[2] + Fw[2] * S * .25], tx = S * 2 / this.shS; c[0] = Math.round(c[0] / tx) * tx; c[2] = Math.round(c[2] / tx) * tx; const sh = q > .5, LV = look([c[0] + this.sun[0] * 90, this.sun[1] * 90, c[2] + this.sun[2] * 90], c, [0, 0, 1]), LP = ortho(S, 10, 190); this.shM = mul(LP, LV);
    this.caps.up(); this.big.up(); this.box.up(); this.pt.up(); const cL = this.caps.n > 5200 || q < .6;
    if (this.dec.n) { this.dec.up(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.dF); gl.viewport(0, 0, this.dW, this.dH); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.P.dec.p); gl.uniform1f(this.P.dec.u.uAsp, this.fld[2] * 2 / this.fld[3]); gl.bindVertexArray(this.vDec); const a = this.dec, F = this.fld; gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, a.n); a.n = 0; gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    if (sh) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.viewport(0, 0, this.shS, this.shS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.useProgram(this.P.capsD.p); gl.uniformMatrix4fv(this.P.capsD.u.uVP, false, this.shM); gl.bindVertexArray(this.vCapL); if (this.caps.n) gl.drawElementsInstanced(gl.TRIANGLES, this.nCapL, gl.UNSIGNED_SHORT, 0, this.caps.n); gl.bindVertexArray(this.vBig); if (this.big.n) gl.drawElementsInstanced(gl.TRIANGLES, this.nBig, gl.UNSIGNED_SHORT, 0, this.big.n); gl.useProgram(this.P.boxD.p); gl.uniformMatrix4fv(this.P.boxD.u.uVP, false, this.shM); gl.bindVertexArray(this.vBox); if (this.box.n) gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, this.box.n); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); if (o) gl.clearColor(...o.clear, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.dTex);
    let p = this.P.caps; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, this.vp); this.light(p, sh); gl.bindVertexArray(cL ? this.vCapL : this.vCap); if (this.caps.n) gl.drawElementsInstanced(gl.TRIANGLES, cL ? this.nCapL : this.nCap, gl.UNSIGNED_SHORT, 0, this.caps.n); gl.bindVertexArray(this.vBig); if (this.big.n) gl.drawElementsInstanced(gl.TRIANGLES, this.nBig, gl.UNSIGNED_SHORT, 0, this.big.n);
    p = this.P.box; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, this.vp); this.light(p, sh); gl.bindVertexArray(this.vBox); if (this.box.n) gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, this.box.n);
    if (!o) {
    if (this.nGs && q > .4) { p = this.P.grass; gl.useProgram(p.p); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(p.u.uVP, false, this.vp); this.light(p, sh); gl.uniform1f(p.u.uT, this.t); gl.uniform4fv(p.u.uWind, T.wind || [.5, .3, 1.6, 0]); for (let i = this.trN; i < 8; i++) this.tr.set([0, -999, .1, 0], i * 4); gl.uniform4fv(p.u.uTr, this.tr); gl.uniform3fv(p.u.uG0, T.g0); gl.uniform3fv(p.u.uG1, T.g1); gl.bindVertexArray(this.vGs); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 5, this.nGs * (q < .8 ? .55 : 1) | 0); gl.enable(gl.CULL_FACE); }
    p = this.P.ground; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, this.vp); this.light(p, sh); gl.uniform3fv(p.u.uA, T.a); gl.uniform3fv(p.u.uB, T.b); gl.uniform3fv(p.u.uD, T.d); gl.uniform4fv(p.u.uFld, this.fld); gl.uniform1i(p.u.uDec, 0); const A = this.aims, a4 = this.a4 ||= new Float32Array(20), c4 = this.c4 ||= new Float32Array(20); for (let i = 0; i < 5; i++) { const q = A[i]; a4.set(q ? [q.x, q.z, q.r, q.a ?? .8] : [0, 0, 1, 0], i * 4); if (q) c4.set([...q.c, q.k || 0], i * 4); } gl.uniform4fv(p.u.uAim, a4); gl.uniform4fv(p.u.uAimC, c4); gl.uniform1f(p.u.uT, this.t); gl.bindVertexArray(this.vGr); gl.drawElements(gl.TRIANGLES, this.nGr, gl.UNSIGNED_SHORT, 0);
    p = this.P.sky; gl.useProgram(p.p); const u = p.u; gl.uniform3fv(u.uR, this.R); gl.uniform3fv(u.uU, this.U); gl.uniform3fv(u.uF, Fw); gl.uniform2f(u.uK, ks * W / Hh, ks); gl.uniform3fv(u.uTop, T.top); gl.uniform3fv(u.uHor, T.hor); gl.uniform3fv(u.uSun, this.sun); gl.uniform3fv(u.uSunC, T.disc || T.sunC); gl.uniform3fv(u.uM0, T.m0); gl.uniform3fv(u.uM1, T.m1); gl.uniform1f(u.uT, this.t); gl.uniform1f(u.uCl, T.cloud ?? .5); gl.uniform1f(u.uStar, T.star || 0); gl.bindVertexArray(this.vNone); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (this.pt.n) { p = this.P.part; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, this.vp); gl.uniform3fv(p.u.uR, this.R); gl.uniform3fv(p.u.uU, this.U); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.vPt); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.pt.n); gl.depthMask(true); gl.disable(gl.BLEND); } gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
  }
  // точка мира на экране (доли 0..1) и обратно: луч в землю
  proj(x, y, z) { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return w <= .01 ? null : [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5, w]; }
  pick(u, v, cam, y = 0) { const k = Math.tan(cam.fov / 2), a = this.cv.width / this.cv.height, X = (u * 2 - 1) * k * a, Y = (1 - v * 2) * k, V = this.V, d = [0, 1, 2].map(i => -V[2 + i * 4] + V[i * 4] * X + V[1 + i * 4] * Y); if (d[1] > -.02) return null; const t = (y - cam.eye[1]) / d[1]; return [cam.eye[0] + d[0] * t, cam.eye[2] + d[2] * t, t]; }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.lost = true; }
}
