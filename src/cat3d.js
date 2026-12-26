// The 3D cat. Same poses as cat.js, but every joint gets a depth and the whole animal is
// one soft surface (a signed distance field) lit and drawn by the graphics card, so he can
// turn to any angle. Body space: x forward, y up, z to his side. Yaw 0 looks right along
// the taskbar, a quarter turn looks at you, a half turn looks left.
const Cat3D = (() => {
  const VERT = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
  const FRAG = `precision highp float;
varying vec2 v; uniform vec4 view; // pixels per unit is baked into view: half width, half height, center x, center y
uniform vec2 yaw, hyaw, hpit, hrol; // cos, sin
uniform vec4 J[16]; // xyz + radius: 0 rear 1 chest 2 head | hips and feet 3..10 | tail 11..15
uniform vec3 fur, shade, pale, line, eyeC; uniform vec4 face; // open, happy, mouth, pupil
uniform vec4 look; // pupil side, pupil up, blush, haunch
uniform vec4 kind; // stripes, points, socks, rim
uniform vec2 ears; uniform float px;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a,pa=p-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-4),0.,1.);return length(pa-ba*h)-mix(r1,r2,h);}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-4);}
vec3 toHead(vec3 p){p-=J[2].xyz;p=vec3(p.x*hyaw.x+p.z*hyaw.y,p.y,-p.x*hyaw.y+p.z*hyaw.x);p=vec3(p.x*hpit.x+p.y*hpit.y,-p.x*hpit.y+p.y*hpit.x,p.z);return vec3(p.x,p.y*hrol.x+p.z*hrol.y,-p.y*hrol.y+p.z*hrol.x);}
float ear(vec3 h,float s,float flick){vec3 q=vec3((h.x+2.-flick*3.)*1.55,h.y,h.z*s);float d=cone(q,vec3(0.,10.,12.5),vec3(-2.,27.-flick*3.,17.),7.6,1.7);return d*.68;}
float headD(vec3 h){float d=ell(h,vec3(18.5,17.,22.));d=smin(d,ell(h-vec3(13.,-7.,0.),vec3(8.,6.2,10.5)),6.);d=smin(d,ear(h,1.,ears.x),3.);d=smin(d,ear(h,-1.,ears.y),3.);return d;}
float legD(vec3 p,vec4 a,vec4 b){float d=cone(p,a.xyz,b.xyz+vec3(0.,4.6,0.),a.w,4.7);return smin(d,ell(p-b.xyz-vec3(2.2,4.1,0.),vec3(7.,4.5,5.6)),2.5);}
float tailD(vec3 p){float d=1e3;for(int i=11;i<15;i++)d=min(d,cone(p,J[i].xyz,J[i+1].xyz,J[i].w,J[i+1].w));return d;}
float map(vec3 p){
  float d=cone(p,J[0].xyz,J[1].xyz,J[0].w,J[1].w);
  d=smin(d,cone(p,J[1].xyz,J[2].xyz-vec3(2.,3.,0.),12.,10.),7.);
  if(look.w>.02){vec3 q=vec3(p.xy,abs(p.z));d=smin(d,length(q-J[0].xyz-vec3(4.,-5.,7.5))-11.5*look.w,5.);}
  float l=min(min(legD(p,J[3],J[4]),legD(p,J[5],J[6])),min(legD(p,J[7],J[8]),legD(p,J[9],J[10])));
  d=smin(d,l,4.);d=smin(d,tailD(p),3.5);
  float far=length(p-J[2].xyz)-37.;if(far<d)d=min(d,far>6.?far:headD(toHead(p)));
  return d;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.));}
float on(float d){return 1.-smoothstep(-.55,.55,d);} // painted edge
vec3 paint(vec3 p,out float gloss){
  gloss=0.;vec3 c=fur;vec3 h=toHead(p);float hd=headD(h),td=tailD(p);
  float bd=min(cone(p,J[0].xyz,J[1].xyz,J[0].w,J[1].w),cone(p,J[1].xyz,J[2].xyz,12.,10.));
  vec3 ax=J[1].xyz-J[0].xyz;float L=length(ax);ax/=L;vec3 up=normalize(vec3(-ax.y,ax.x,0.));vec3 q=p-J[0].xyz;float t=dot(q,ax),u=dot(q,up);
  if(hd<min(bd,td)+.6){
    float z=h.z,y=h.y,f=step(0.,h.x),s=sign(z),az=abs(z);
    if(kind.y>.5)c=mix(c,shade,.85*f*on(length(vec2(z/15.,(y+4.)/12.))*12.-11.)); else c=mix(c,pale,f*on(length(vec2(z/12.5,(y+8.)/8.5))*8.5-8.5));
    if(kind.z>.5)c=mix(c,pale,f*on(max(az-(12.-y)*.28,y-11.)));
    if(kind.x>.5){float st=min(seg(vec2(z,y),vec2(0.,10.),vec2(0.,22.)),seg(vec2(az,y),vec2(5.6,11.5),vec2(6.6,22.)))-1.7;st=min(st,seg(vec2(h.x,y),vec2(-1.,-3.),vec2(7.,-3.5))-1.5+step(az,14.)*9.);c=mix(c,shade,on(st)*step(-6.,h.x));}
    float e=min(ear(h,1.,ears.x),ear(h,-1.,ears.y));
    if(y>12.){if(kind.y>.5)c=mix(c,shade,smoothstep(13.,17.,y));vec2 k=vec2((az-14.6)/4.6,(y-18.)/7.);c=mix(c,vec3(.97,.66,.66),smoothstep(.8,2.4,h.x+2.+(y-10.)*.11)*on((length(k)-1.)*4.5));}
    if(f>.5){
      vec2 E=vec2(az-9.6,y-1.5);
      if(face.y>.5||face.x<.16){float a=face.y>.5?abs(length(E-vec2(0.,-3.))-4.6)+step(E.y,-1.6)*9.:abs(length(E-vec2(0.,2.2))-4.6)+step(.8,E.y)*9.;c=mix(c,kind.w>.5?vec3(1.):kind.y>.5?vec3(.16,.1,.07):line,on(a-1.15));}
      else{float d=(length(E/vec2(6.2,7.*face.x))-1.)*6.*min(1.,face.x+.2);c=mix(c,line,on(d-1.5));float in_=on(d);
        vec3 ic=mix(eyeC*.72,eyeC*1.12,smoothstep(5.,-6.,E.y));ic=mix(ic,vec3(.07,.055,.05),on((length((vec2(z-s*9.6,E.y)-look.xy*2.4)/vec2(.86,1.))-face.w)));
        ic=mix(ic,vec3(1.),on(length(vec2(z-s*9.6,E.y)-look.xy*1.6-vec2(-2.,2.4))-1.75));ic=mix(ic,vec3(1.),.7*on(length(vec2(z-s*9.6,E.y)-look.xy*1.6-vec2(1.8,-2.2))-.8));c=mix(c,ic,in_);gloss=in_;}
      c=mix(c,vec3(1.,.45,.52),look.z*.5*on(length(vec2((az-15.)/4.4,(y+6.5)/2.8))*2.8-2.8));
      float nd=max(abs(z)*.9+(-y-3.4)*.75-2.2,y+3.6);c=mix(c,vec3(.93,.47,.5),on(nd));
      vec3 mc=kind.y>.5?vec3(.16,.1,.07):vec3(.35,.2,.17);
      if(face.z>.1){float md=(length(vec2(z/4.,(y+11.)/(1.+4.2*face.z)))-1.)*3.6;c=mix(c,mc,on(md-1.));c=mix(c,vec3(.48,.13,.2),on(md));c=mix(c,vec3(1.,.6,.65),on(length(vec2(z/2.6,(y+11.6+2.2*face.z)/1.9))*1.9-1.9)*step(.45,face.z)*on(md));}
      else{float w=abs(length(vec2(az-2.7,y+7.6))-2.7)+step(-7.4,y)*9.;w=min(w,seg(vec2(z,y),vec2(0.,-6.2),vec2(0.,-7.8)));c=mix(c,mc,on(w-.75));}
    }
    return c;}
  if(td<bd-.4){float t2=length(p-J[15].xyz);if(kind.y>.5)c=shade;else c=mix(c,kind.x>.5?shade:pale,on(t2-9.));if(kind.x>.5&&kind.y<.5)c=mix(c,shade,on(abs(mod(t2,13.)-6.5)-1.9)*step(9.,t2));return c;}
  // belly, stripes, paws
  c=mix(c,pale,on(max(-(t-L*.45)*.5,length(vec2((u+(t<L?9.:6.))/9.,p.z/8.5))*8.5-8.5))*step(.001,ax.x+1.));
  float chest=length((p-J[1].xyz-vec3(10.,-3.,0.))/vec3(9.,12.,8.));c=mix(c,pale,on((chest-1.)*8.));
  if(kind.x>.5){float w=1e3;for(int i=0;i<3;i++)w=min(w,abs(t-L*(-.1+.36*float(i))+abs(p.z)*.12)-2.1);w=max(w,3.-u);c=mix(c,shade,on(w));}
  float fd=1e3,ld=1e3;
  for(int i=0;i<4;i++){vec4 a=i==0?J[3]:i==1?J[5]:i==2?J[7]:J[9],b=i==0?J[4]:i==1?J[6]:i==2?J[8]:J[10];fd=min(fd,length(p-b.xyz-vec3(1.,3.,0.)));ld=min(ld,legD(p,a,b));}
  if(kind.y>.5)c=mix(c,shade,(1.-smoothstep(9.,19.,fd))*on(ld-1.5));else if(kind.x+kind.z>.5)c=mix(c,pale,on(fd-9.6)*on(ld-1.5));
  return c;}
void main(){
  vec2 s=v*view.xy+view.zw;float tilt=.14;vec3 ro=vec3(s.x,s.y,0.),rd=vec3(0.,-sin(tilt),-cos(tilt));ro-=rd*75.;
  ro=vec3(ro.x*yaw.x+ro.z*yaw.y,ro.y,-ro.x*yaw.y+ro.z*yaw.x);rd=vec3(rd.x*yaw.x+rd.z*yaw.y,rd.y,-rd.x*yaw.y+rd.z*yaw.x);
  float t=0.,m=1e3,hit=0.;
  for(int i=0;i<64;i++){float d=map(ro+rd*t);m=min(m,d);if(d<.06){hit=1.;break;}t+=d*.92;if(t>150.)break;}
  float W=2.;
  if(hit<.5){float a=1.-smoothstep(W-px*.7,W+px*.7,m);vec3 c=line;if(kind.w>.5){float b=1.-smoothstep(W+1.1-px*.7,W+1.1+px*.7,m);c=mix(vec3(.55,.55,.63),line,a);a=b;}gl_FragColor=vec4(c*a,a);return;}
  vec3 p=ro+rd*t;vec2 e=vec2(.35,-.35);vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
  float g;vec3 c=paint(p,g);
  vec3 lw=normalize(vec3(-.45,.8,.62)),l=vec3(lw.x*yaw.x+lw.z*yaw.y,lw.y,-lw.x*yaw.y+lw.z*yaw.x);
  float dif=dot(n,l)*.5+.5,ao=clamp(.45+.55*map(p+n*5.)/5.,0.,1.),edge=clamp(dot(n,-rd),0.,1.);
  vec3 dark=c*mix(vec3(.62,.5,.6),vec3(.7,.62,.72),.5);
  vec3 col=mix(dark,c*1.06,smoothstep(.22,.72,dif)*mix(.55,1.,ao));
  col+=.10*pow(1.-edge,2.5)*smoothstep(.4,.9,dif)*(1.-g);col+=.10*pow(max(dot(n,normalize(l-rd)),0.),18.)*(1.-g);col=mix(col,c,g*.75);
  col=mix(line,col,mix(.35,1.,smoothstep(.02,.26,edge)));
  gl_FragColor=vec4(clamp(col,0.,1.),1.);}`;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const cs = (a) => [Math.cos(a), Math.sin(a)];
  let gl = null, cv = null, U = {}, failed = false;

  function init(force) {
    cv = document.createElement('canvas'); cv.width = 240; cv.height = 190;
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !force });
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['view', 'yaw', 'hyaw', 'hpit', 'hrol', 'J', 'fur', 'shade', 'pale', 'line', 'eyeC', 'face', 'look', 'kind', 'ears', 'px']) U[n] = gl.getUniformLocation(pr, n);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; }); cv.addEventListener('webglcontextrestored', () => { try { init(force); } catch { failed = true; } });
    return true;
  }
  function ready(force) { if (gl) return true; if (failed && !force) return false; try { failed = !init(force); } catch (e) { console.warn('3D look is off:', e.message); failed = true; gl = null; } return !failed; }

  // Draws onto a 2D context whose current transform has the cat's feet at 0,0 (y down), like drawCat.
  // a: {yaw, headYaw, pitch, roll, eyeX, eyeY}
  function draw(c, p, f, coat, a) {
    const k = COATS[coat] || COATS.ginger, tr = c.getTransform(), scale = Math.min(Math.hypot(tr.a, tr.b), 2.6);
    const w = Math.ceil(240 * scale), h = Math.ceil(190 * scale); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const J = [], put = (x, y, z, r) => J.push(x, -y, z, r);
    put(p.rx, p.ry, 0, p.rr * .92); put(p.cx, p.cy, 0, p.cr * .92); put(p.hx, p.hy, 0, 1);
    const wide = 7.2, leg = (x, y, z, fx, fy, fz) => { put(x, y, z, 6.4); put(fx, fy, fz, 1); };
    leg(p.rx - 1, p.ry + 4, wide, p.rnx, p.rny, wide + p.hau * 3.5); leg(p.rx - 1, p.ry + 4, -wide, p.rfx + 3 + p.hau * 3, p.rfy, -wide - p.hau * 3.5);
    leg(p.cx, p.cy + 5, 6, p.fnx, p.fny, 6); leg(p.cx, p.cy + 5, -6, p.ffx + 3 + p.hau * 3, p.ffy, -6);
    const bx = p.rx - p.rr * .55, by = p.ry + 2, wrap = f.tailFront ? 1 : 0;
    for (let i = 0; i < 5; i++) { const t = i / 4, m = 1 - t, B = (q0, q1, q2, q3) => m * m * m * q0 + 3 * m * m * t * q1 + 3 * m * t * t * q2 + t * t * t * q3;
      put(B(bx, p.rx + p.t1x, p.rx + p.t2x, p.rx + p.t3x), Math.min(-4, B(by, p.ry + p.t1y, p.ry + p.t2y, p.ry + p.t3y)), wrap * Math.sin(t * Math.PI * .75) * 21, 4.9 - t * .5); }
    gl.uniform4fv(U.J, J); gl.uniform4f(U.view, 120, 95, 0, 77); gl.uniform1f(U.px, 1 / scale);
    gl.uniform2fv(U.yaw, cs(a.yaw)); gl.uniform2fv(U.hyaw, cs(a.headYaw - a.yaw)); gl.uniform2fv(U.hpit, cs(a.pitch)); gl.uniform2fv(U.hrol, cs(a.roll));
    for (const [u, col] of [['fur', k.fur], ['shade', k.shade], ['pale', k.pale], ['line', k.line], ['eyeC', k.eye]]) gl.uniform3fv(U[u], rgb(col));
    gl.uniform4f(U.face, f.wink ? 0 : f.eye, f.happy, f.mouth, f.pupil + .3); gl.uniform4f(U.look, -a.eyeX, -a.eyeY, f.blush, p.hau);
    gl.uniform4f(U.kind, k.stripes ? 1 : 0, k.points ? 1 : 0, k.socks ? 1 : 0, k.rim ? 1 : 0); gl.uniform2f(U.ears, Math.max(0, f.earFlick), 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.drawImage(cv, -120, -172, 240, 190);

    // whiskers and whatever he is carrying, placed in head space and projected onto the screen
    const at = (x, y, z) => { const [cr, sr] = cs(a.roll), y1 = y * cr - z * sr, z1 = y * sr + z * cr, [cp, sp] = cs(a.pitch), x2 = x * cp - y1 * sp, y2 = x * sp + y1 * cp, [cy, sy] = cs(a.headYaw);
      const X = x2 * cy - z1 * sy + p.hx * Math.cos(a.yaw), Z = x2 * sy + z1 * cy + p.hx * Math.sin(a.yaw); return [X, p.hy - y2 * Math.cos(.14) + Z * Math.sin(.14), x2 * sy + z1 * cy]; };
    c.strokeStyle = k.rim ? '#e8e8f0' : k.line; c.lineWidth = 1.1; c.lineCap = 'round'; c.globalAlpha = .7;
    for (const s of [-1, 1]) if (at(12, 0, s * 13)[2] > 1) for (const d of [-1.6, 2]) { const r = at(14, -6 + d, s * 13.5), e = at(11, -5 + d * 2.6, s * 29); c.beginPath(); c.moveTo(r[0], r[1]); c.lineTo(e[0], e[1]); c.stroke(); }
    c.globalAlpha = 1;
    if (f.gift) { const [x, y] = at(23, -12, 0); c.save(); c.translate(x, y); drawGift(c, f.gift); c.restore(); }
  }
  return { ready, draw };
})();
