// The live practice field behind every page: a robotics carpet seen from above
// at night, lit only by the robots' green vision lamps. The robots collect
// balls, drive to the hub and score, and the nearest one turns its lamp to
// follow the cursor.
//
// Simulation in plain JS (positions only), picture in one fragment shader.
// Capped at 30 fps, lowers its own resolution on slow machines, stops when the
// tab is hidden or nothing see-through is on screen, and draws a single still
// frame under reduced motion. assets/field.webp shows until it starts.
(function () {
  "use strict";

  var BOTS = 3, BALLS = 9;

  var VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

  var FRAG = [
    "precision highp float;",
    "uniform vec2 uRes;uniform float uUnit;uniform vec2 uHalf;uniform vec4 uBot[3];uniform vec3 uBotX[3];uniform vec4 uBall[9];uniform vec4 uHub;uniform vec4 uCalm;uniform float uCalmK;uniform float uTime;uniform sampler2D uN;",
    "const vec3 LAMP=vec3(.20,1.,.47);",
    "mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}",
    "float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}",
    "float hex(vec2 p,float r){p=abs(p);return max(dot(p,vec2(.8660254,.5)),p.y)-r;}",
    // Coverage of an edge at this pixel size.
    "float cov(float d){return clamp(.5-d*uUnit,0.,1.);}",
    // How much of a lamp gets past a round object on its way to p.
    "float past(vec2 l,vec2 p,vec2 c,float r){vec2 d=p-l;float n=dot(d,d);float h=dot(c-l,d)/n;if(h<=0.)return 1.;h=min(h,1.);float g=length(l+d*h-c)-r;float w=.02+.09*(1.-h)*sqrt(n);return smoothstep(-w,w,g);}",
    // Light from every lamp at p. n is the surface tilt; shiny returns light to the lamp like field tape does.
    "vec3 lamps(vec2 p,vec3 n,float shiny,int self){vec3 sum=vec3(0.);",
    " for(int i=0;i<3;i++){float on=uBotX[i].x;if(on<=0.)continue;vec2 f=vec2(cos(uBot[i].z),sin(uBot[i].z));vec2 l=uBot[i].xy+f*.47;vec2 v=p-l;float d=length(v)+1e-4;vec2 u=v/d;float a=dot(u,f);",
    "  float cone=smoothstep(.80,.965,a);float core=pow(max(a,0.),46.);",
    "  float spill=.05/(1.+9.*d*d);",
    "  float k=(cone*(.62+.8*core))/(1.+.34*d*d)*smoothstep(8.5,1.5,d);",
    "  if(k+spill<.0015)continue;float s=1.;",
    "  for(int j=0;j<9;j++){if(uBall[j].w>.5&&uBall[j].z<.1&&distance(p,uBall[j].xy)>.135)s*=past(l,p,uBall[j].xy,.125);}",
    "  if(length(p-uHub.xy)>.74)s*=past(l,p,uHub.xy,.7);",
    "  for(int j=0;j<3;j++){if(j!=i&&j!=self&&uBotX[j].x>0.)s*=past(l,p,uBot[j].xy,.46);}",
    "  float lam=clamp(dot(n,normalize(vec3(-u,.42))),0.,1.);",
    "  sum+=LAMP*(k*s*(1.+shiny*2.6)+spill)*lam*on*4.6;}",
    " return sum;}",
    "float tapeAt(vec2 p){float t=0.;vec2 h=uHalf;",
    " t=max(t,cov(abs(box(p,h-.55,.0))-.024));",
    " t=max(t,cov(max(abs(p.x-uHub.x*.0+h.x*.18)-.024,abs(p.y)-h.y+.55)));",
    " t=max(t,cov(abs(hex(p-uHub.xy,1.72))-.022));",
    " vec2 q=p-vec2(-h.x+1.55,h.y-1.5);t=max(t,cov(max(abs(box(q,vec2(1.,.95),0.))-.022,-1.)));",
    " q=p-vec2(h.x-1.5,-h.y+1.45);t=max(t,cov(max(abs(box(q,vec2(.95,.9),0.))-.022,-1.)));",
    " q=rot(.785)*(p-vec2(uHub.x-3.1,uHub.y-1.1));t=max(t,cov(min(box(q,vec2(.17,.028),0.),box(q,vec2(.028,.17),0.))));",
    " q=rot(.785)*(p-vec2(uHub.x+1.2,uHub.y-3.));t=max(t,cov(min(box(q,vec2(.17,.028),0.),box(q,vec2(.028,.17),0.))));",
    " return t;}",
    "void main(){",
    " vec2 p=(gl_FragCoord.xy-.5*uRes)/uUnit;",
    " vec4 a=texture2D(uN,p*.62);vec4 b=texture2D(uN,p*.11+.37);vec4 c=texture2D(uN,p*2.3+.11);",
    " vec2 g=(a.rg-.5)*1.5+(c.rg-.5)*1.1;",
    " vec3 n=normalize(vec3(g,1.));",
    " float pile=.72+.55*(a.b-.5)+.6*(c.b-.5);",
    " vec3 alb=vec3(.105,.118,.112)*pile*(.72+.62*b.b);",
    // Carpet comes in rolls; the seams catch the light.
    " float seam=abs(fract(p.x/3.66+.31)-.5)*3.66;seam=1.83-seam;alb*=1.-.45*cov(abs(seam)-.012);n.x+=.5*cov(abs(seam-.02)-.016);",
    " float tape=tapeAt(p)*smoothstep(.30,.50,a.b*.62+b.a*.55);",
    " alb=mix(alb,vec3(.42,.45,.43)*(.7+.5*a.b),tape);n=normalize(mix(n,vec3(g*.18,1.),tape));",
    // One dim ceiling light left on, high above the hub.
    " vec2 o=p-uHub.xy-vec2(.8,1.);float pool=exp(-dot(o,o)*.045);",
    " vec3 amb=vec3(.78,1.,.88)*(.026+.185*pool);",
    " float shade=1.;",
    " vec2 off=vec2(-.10,-.13);",
    " for(int j=0;j<9;j++){if(uBall[j].w>.5){float z=uBall[j].z;shade*=1.-.62*(1.-smoothstep(-.02,.13+z*.2,length(p-uBall[j].xy-off*(.5+z*2.))-.09))*uBall[j].w;}}",
    " shade*=1.-.8*(1.-smoothstep(-.1,.5,hex(p-uHub.xy-off*2.2,.66)));",
    " for(int i=0;i<3;i++){if(uBotX[i].x>0.)shade*=1.-.78*(1.-smoothstep(-.1,.3,box(rot(uBot[i].z)*(p-uBot[i].xy-off),vec2(.46),.1)));}",
    " vec3 col=alb*(amb*shade+lamps(p,n,tape,-1));",
    // Hub: a raised hexagon with a dark mouth that glows when a ball goes in.
    " vec2 q=p-uHub.xy;float h1=hex(q,.7),h2=hex(q,.5),h3=hex(q,.40);float m=cov(h1);",
    " if(m>0.){vec2 e=vec2(.012,0.);vec2 gr=normalize(vec2(hex(q+e.xy,.7)-hex(q-e.xy,.7),hex(q+e.yx,.7)-hex(q-e.yx,.7))+1e-5);",
    "  float rim=1.-cov(h2);vec3 hn=normalize(vec3(gr*mix(-.9,.75,smoothstep(.5,.66,.7+h1)),1.));vec3 hc=vec3(.17,.19,.18)*(.85+.3*a.b);",
    "  vec3 lit=hc*(amb*1.7*(.5+.5*dot(hn,normalize(vec3(.5,.62,.8))))+lamps(uHub.xy+normalize(q+1e-4)*.80,vec3(normalize(q+1e-4),.35),.0,-1)*rim*.42);",
    "  vec3 mouth=vec3(.003,.006,.004)+LAMP*(.05+uHub.z*1.3)*pow(smoothstep(-.42,.08,h3),3.)*.5;",
    "  lit=mix(lit,mouth,cov(h2));lit+=LAMP*(.22+uHub.z*1.1)*exp(-pow(abs(h2)*52.,2.));col=mix(col,lit,m);}",
    " else{col+=alb*LAMP*(.05+uHub.z*.8)*exp(-h1*2.2);}",
    // Balls
    " for(int j=0;j<9;j++){if(uBall[j].w>.01){vec2 d=p-uBall[j].xy;float z=uBall[j].z;float r=.125*(1.+z*.35);float k=cov(length(d)-r)*uBall[j].w;if(k>0.){vec2 s=d/r;float zz=sqrt(max(0.,1.-dot(s,s)));vec3 bn=vec3(s,zz);",
    "  vec3 bc=vec3(.78,.80,.70)*(.9+.25*c.b);vec3 l=bc*(amb*2.1*(.35+.65*max(0.,dot(bn,normalize(vec3(.5,.62,.8)))))+lamps(uBall[j].xy+s*.14,bn,.0,-1)*1.1);col=mix(col,l,k);}}}",
    // Robots
    " for(int i=0;i<3;i++){float on=uBotX[i].x;if(on>0.){vec2 r=rot(uBot[i].z)*(p-uBot[i].xy);float d=box(r,vec2(.47),.09);float k=cov(d);if(k>0.){",
    "  vec2 e=vec2(.01,0.);vec2 gr=vec2(box(r+e.xy,vec2(.47),.09)-box(r-e.xy,vec2(.47),.09),box(r+e.yx,vec2(.47),.09)-box(r-e.yx,vec2(.47),.09))/.02;",
    "  float bump=1.-cov(box(r,vec2(.375),.03));",
    "  vec2 wg=gr*rot(uBot[i].z);",
    "  float roll=(d+.047)/.047;vec3 bn=normalize(vec3(wg*roll*1.1,1.));",
    "  vec3 cloth=vec3(.020,.105,.055)*(.8+.5*c.b);",
    "  vec3 deck=vec3(.085,.093,.09)*(.86+.3*a.b);",
    // Lightening holes in the belly pan, then the parts bolted on top.
    "  vec2 hp=fract(r*11.)-.5;deck*=1.-.55*smoothstep(.31,.26,length(hp));",
    "  float bar=cov(abs(box(r,vec2(.355),.02))-.022);deck=mix(deck,vec3(.23,.25,.24),bar);",
    "  float bat=cov(box(r-vec2(-.21,0.),vec2(.075,.13),.015));deck=mix(deck,vec3(.03,.034,.032),bat);deck=mix(deck,vec3(.30,.32,.31),cov(box(r-vec2(-.21,0.),vec2(.05,.012),0.)));",
    "  float el=cov(box(r-vec2(.02,0.),vec2(.032,.25),.01));deck=mix(deck,vec3(.33,.36,.345),el);deck=mix(deck,vec3(.12,.13,.125),cov(abs(box(r-vec2(.02,0.),vec2(.032,.25),.01))-.006));",
    "  float brd=cov(box(r-vec2(-.05,.24),vec2(.09,.055),.01));deck=mix(deck,vec3(.10,.16,.13),brd*(1.-el));",
    "  float intake=cov(box(r-vec2(.29,0.),vec2(.022,.27),.02));deck=mix(deck,vec3(.20,.225,.21)*(.7+.5*step(.5,fract(r.y*9.))),intake);",
    "  for(int w=0;w<4;w++){vec2 wc=vec2(w<2?.26:-.26,(w==0||w==2)?.26:-.26);vec2 wr=r-wc;float wd=length(wr);deck=mix(deck,vec3(.045,.05,.048),cov(wd-.088));deck=mix(deck,vec3(.21,.23,.22),cov(abs(wd-.078)-.008));vec2 sr=rot(uBotX[i].y-uBot[i].z)*wr;deck=mix(deck,vec3(.30,.33,.31),cov(box(sr,vec2(.058,.02),.008)));}",
    "  vec3 base=mix(deck,cloth,bump);vec3 nn=mix(vec3(0.,0.,1.),bn,bump);",
    "  vec3 l=base*(amb*2.3*(.45+.55*max(0.,dot(nn,normalize(vec3(.5,.62,.8)))))+lamps(uBot[i].xy+normalize(p-uBot[i].xy+1e-4)*.62,normalize(vec3(wg,.5)),.0,i)*mix(.12,.75,bump));",
    // Status light along the back, and the lamp itself.
    "  float led=cov(box(r-vec2(-.345,0.),vec2(.011,.24),.008));l=mix(l,LAMP*(.85+.25*sin(uTime*2.+float(i)*2.)),led);",
    "  l+=LAMP*.10*exp(-abs(r.x+.345)*22.)*step(abs(r.y),.3);",
    "  if(uBotX[i].z>.01){float bz=length(r-vec2(.13,0.));l=mix(l,vec3(.70,.74,.66)*(amb*2.2+.05)*sqrt(max(0.,1.-bz*bz*52.)),cov(bz-.12)*uBotX[i].z);}",
    "  l=mix(l,vec3(.85,1.,.9)*2.4*on,cov(length(r-vec2(.44,0.))-.036));",
    "  col=mix(col,l,k);}",
    // A little of the beam hangs in the air.
    "  vec2 f=vec2(cos(uBot[i].z),sin(uBot[i].z));vec2 v=p-uBot[i].xy-f*.47;float dd=length(v)+1e-4;float an=dot(v/dd,f);col+=LAMP*on*(.024*smoothstep(.80,.97,an)/(1.+.5*dd*dd)+.16*exp(-dd*dd*70.)+.018*exp(-dd*3.));}}",
    // Hold the light back where words sit.
    " float cd=box(p-uCalm.xy,uCalm.zw,.4);float calm=1.-smoothstep(-.2,1.5,cd);col*=1.-uCalmK*calm;",
    " vec2 vg=gl_FragCoord.xy/uRes-.5;col*=1.-.55*dot(vg,vg);",
    " col=1.-exp(-col*1.7);col=pow(col,vec3(.4545));",
    " col+=(texture2D(uN,gl_FragCoord.xy/256.).a-.5)*.012;",
    " gl_FragColor=vec4(col,1.);}"
  ].join("\n");

  // ---- Noise: tilt in red/green, height in blue, slow blotches in alpha ----

  function noiseData(size) {
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function layer(cells) {
      var g = new Float32Array(cells * cells), out = new Float32Array(size * size), i, x, y;
      for (i = 0; i < g.length; i++) g[i] = rnd();
      for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
        var u = x / size * cells, v = y / size * cells, a = u | 0, b = v | 0, fu = u - a, fv = v - b;
        fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv);
        var a1 = (a + 1) % cells, b1 = (b + 1) % cells;
        out[y * size + x] = (g[b * cells + a] * (1 - fu) + g[b * cells + a1] * fu) * (1 - fv) + (g[b1 * cells + a] * (1 - fu) + g[b1 * cells + a1] * fu) * fv;
      }
      return out;
    }
    var A = layer(128), B = layer(64), C = layer(8), D = layer(16), E = layer(32), H = new Float32Array(size * size), px = new Uint8Array(size * size * 4), i, x, y;
    for (i = 0; i < H.length; i++) H[i] = A[i] * 0.6 + B[i] * 0.4;
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
      i = y * size + x;
      var dx = H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size], dy = H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x];
      px[i * 4] = 128 - dx * 110; px[i * 4 + 1] = 128 - dy * 110; px[i * 4 + 2] = H[i] * 255;
      px[i * 4 + 3] = (C[i] * 0.45 + D[i] * 0.3 + E[i] * 0.15 + rnd() * 0.1) * 255;
    }
    return px;
  }

  // ---- The practice: robots, balls, hub ----

  function Practice(seed) {
    var self = this, s = seed || 11;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    this.half = { x: 6.5, y: 4.1 };
    this.hub = { x: 2, y: 1, glow: 0, queue: [] };
    this.calm = null;
    this.look = null; // cursor, in field units
    this.time = 0;
    this.bots = []; this.balls = [];
    for (var i = 0; i < BOTS; i++) this.bots.push({ x: 0, y: 0, vx: 0, vy: 0, a: rnd() * 6, wheel: 0, on: 1, ball: null, carry: 0, wait: 0, spin: 0 });
    for (i = 0; i < BALLS; i++) this.balls.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, state: "free", show: 1 });

    function inCalm(x, y, pad) { var c = self.calm; return c && Math.abs(x - c.x) < c.hx + pad && Math.abs(y - c.y) < c.hy + pad; }
    function spot() {
      for (var k = 0; k < 40; k++) {
        var x = (rnd() * 2 - 1) * (self.half.x - 0.9), y = (rnd() * 2 - 1) * (self.half.y - 0.9);
        if (!inCalm(x, y, 0.5) && Math.hypot(x - self.hub.x, y - self.hub.y) > 1.5) return { x: x, y: y };
      }
      return { x: self.half.x - 1, y: self.half.y - 1 };
    }
    this.scatter = function (bots) {
      self.balls.forEach(function (b) { var q = spot(); b.x = q.x; b.y = q.y; b.z = 0; b.vx = b.vy = 0; b.state = "free"; b.show = 1; });
      self.bots.forEach(function (r, n) { var q = spot(); r.x = q.x; r.y = q.y; r.vx = r.vy = 0; r.on = n < bots ? 1 : 0; r.ball = null; r.carry = 0; });
      self.hub.queue = [];
    };

    this.step = function (dt) {
      self.time += dt;
      var hub = self.hub, half = self.half;
      hub.glow *= Math.exp(-dt * 2.2);
      // The hub hands each ball back a moment after it was scored.
      hub.queue = hub.queue.filter(function (q) {
        q.t -= dt;
        if (q.t > 0) return true;
        var a = rnd() * 6.283, tries = 0;
        while (tries++ < 12 && inCalm(hub.x + Math.cos(a) * 2.4, hub.y + Math.sin(a) * 2.4, 0.4)) a = rnd() * 6.283;
        var b = q.b, v = 2.2 + rnd() * 2.6;
        b.x = hub.x + Math.cos(a) * 0.8; b.y = hub.y + Math.sin(a) * 0.8; b.z = 0;
        b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.state = "free"; b.show = 1;
        return false;
      });

      self.balls.forEach(function (b) {
        if (b.state === "fly") {
          b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt;
          var k = 1 - b.t / b.T; b.z = Math.sin(k * 3.1416) * 1.1 + 0.5 * k;
          if (b.t <= 0) { b.state = "in"; b.show = 0; hub.glow = 1; hub.queue.push({ b: b, t: 0.9 + rnd() * 1.6 }); }
        } else if (b.state === "free") {
          b.x += b.vx * dt; b.y += b.vy * dt;
          var f = Math.exp(-dt * 1.15); b.vx *= f; b.vy *= f;
          if (Math.abs(b.x) > half.x - 0.6) { b.vx = -Math.sign(b.x) * Math.abs(b.vx) * 0.5; b.x = Math.sign(b.x) * (half.x - 0.6); }
          if (Math.abs(b.y) > half.y - 0.6) { b.vy = -Math.sign(b.y) * Math.abs(b.vy) * 0.5; b.y = Math.sign(b.y) * (half.y - 0.6); }
        }
      });

      // The robot nearest the cursor keeps its lamp on it.
      var watcher = null, best = 1e9;
      if (self.look) self.bots.forEach(function (r) { if (r.on) { var d = Math.hypot(r.x - self.look.x, r.y - self.look.y) * (r.watch ? 0.7 : 1); if (d < best) { best = d; watcher = r; } } });

      self.bots.forEach(function (r) {
        if (!r.on) return;
        r.watch = r === watcher;
        var tx, ty, face, stop = 0;
        if (r.wait > 0) r.wait -= dt;
        if (r.carry) {
          var ax = r.x - hub.x, ay = r.y - hub.y, ad = Math.hypot(ax, ay) || 1;
          tx = hub.x + ax / ad * 2.05; ty = hub.y + ay / ad * 2.05; face = Math.atan2(-ay, -ax);
          if (inCalm(tx, ty, 0.6)) { tx = hub.x + 1.5; ty = hub.y + 1.5; }
          var err = Math.abs(Math.atan2(Math.sin(face - r.a), Math.cos(face - r.a)));
          if (ad < 2.6 && (err < 0.12 || r.watch) && r.wait <= 0) {
            var b = r.ball, T = 0.62;
            b.state = "fly"; b.show = 1; b.T = b.t = T; b.x = r.x + Math.cos(face) * 0.2; b.y = r.y + Math.sin(face) * 0.2;
            b.vx = (hub.x - b.x) / T; b.vy = (hub.y - b.y) / T; r.carry = 0; r.ball = null; r.wait = 0.5;
          }
        } else {
          if (!r.ball || r.ball.state !== "free") {
            var pick = null, pd = 1e9;
            self.balls.forEach(function (b) {
              if (b.state !== "free" || inCalm(b.x, b.y, 0.2) || self.bots.some(function (o) { return o !== r && o.ball === b; })) return;
              var d = Math.hypot(b.x - r.x, b.y - r.y) + rnd() * 1.5;
              if (d < pd) { pd = d; pick = b; }
            });
            r.ball = pick;
          }
          if (r.ball) {
            tx = r.ball.x; ty = r.ball.y; face = Math.atan2(ty - r.y, tx - r.x);
            if (Math.hypot(tx - r.x, ty - r.y) < 0.5) { r.ball.state = "held"; r.ball.show = 0; r.carry = 1; r.wait = 0.35; }
          } else { tx = r.x; ty = r.y; face = r.a; stop = 1; }
        }
        // Steer: towards the target, away from the hub, the others, the walls and the words.
        var dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy) || 1, speed = stop ? 0 : Math.min(1.75, d * 1.7 + 0.25);
        if (r.wait > 0) speed *= 0.25;
        var wx = dx / d * speed, wy = dy / d * speed;
        function push(px, py, reach, force) { var ex = r.x - px, ey = r.y - py, e = Math.hypot(ex, ey) || 0.01; if (e < reach) { var k = (reach - e) / reach * force; wx += ex / e * k - ey / e * k * 0.7; wy += ey / e * k + ex / e * k * 0.7; } }
        push(hub.x, hub.y, 1.55, 5);
        self.bots.forEach(function (o) { if (o !== r && o.on) push(o.x, o.y, 1.6, 3.2); });
        if (self.calm && inCalm(r.x, r.y, 0.75)) { wx += (r.x > self.calm.x ? 1 : -1) * 1.6; wy += (r.y > self.calm.y ? 1 : -1) * 2.2; }
        wx -= Math.max(0, r.x - half.x + 0.8) * 4; wx -= Math.min(0, r.x + half.x - 0.8) * 4;
        wy -= Math.max(0, r.y - half.y + 0.8) * 4; wy -= Math.min(0, r.y + half.y - 0.8) * 4;
        var k2 = 1 - Math.exp(-dt * 3.2);
        r.vx += (wx - r.vx) * k2; r.vy += (wy - r.vy) * k2;
        r.x += r.vx * dt; r.y += r.vy * dt;
        if (r.watch) face = Math.atan2(self.look.y - r.y, self.look.x - r.x);
        // Turning has weight: it speeds up, then settles.
        var turn = Math.atan2(Math.sin(face - r.a), Math.cos(face - r.a));
        r.spin += (turn * 26 - r.spin * 9.5) * dt; r.spin = Math.max(-3.6, Math.min(3.6, r.spin)); r.a += r.spin * dt;
        if (Math.hypot(r.vx, r.vy) > 0.08) { var wa = Math.atan2(r.vy, r.vx), wt = Math.atan2(Math.sin(wa - r.wheel), Math.cos(wa - r.wheel)); r.wheel += wt * (1 - Math.exp(-dt * 9)); }
      });
    };
  }

  // ---- Drawing ----

  function Renderer(canvas) {
    var gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: false });
    if (!gl) return null;
    function sh(type, src) {
      var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn("field:", gl.getShaderInfoLog(o)); return null; }
      return o;
    }
    var v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!v || !f) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    var u = {};
    ["uRes", "uUnit", "uHalf", "uBot", "uBotX", "uBall", "uHub", "uCalm", "uCalmK", "uTime"].forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });
    var bot = new Float32Array(BOTS * 4), botX = new Float32Array(BOTS * 3), ball = new Float32Array(BALLS * 4);

    return {
      gl: gl,
      draw: function (sim, w, h, calmK) {
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h);
        sim.bots.forEach(function (r, i) { bot.set([r.x, r.y, r.a, 0], i * 4); botX.set([r.on, r.wheel, r.carry], i * 3); });
        sim.balls.forEach(function (b, i) { ball.set([b.x, b.y, b.z, b.show], i * 4); });
        gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uUnit, h / (sim.half.y * 2)); gl.uniform2f(u.uHalf, sim.half.x, sim.half.y);
        gl.uniform4fv(u.uBot, bot); gl.uniform3fv(u.uBotX, botX); gl.uniform4fv(u.uBall, ball);
        gl.uniform4f(u.uHub, sim.hub.x, sim.hub.y, sim.hub.glow, 0);
        var c = sim.calm || { x: 99, y: 99, hx: 0, hy: 0 };
        gl.uniform4f(u.uCalm, c.x, c.y, c.hx, c.hy); gl.uniform1f(u.uCalmK, calmK); gl.uniform1f(u.uTime, sim.time);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  // Used once to make assets/field.webp.
  window.__fieldStill = function (w, h, hub, calm, seconds, seed) {
    var c = document.createElement("canvas"), r = Renderer(c), sim = new Practice(seed);
    sim.half = { x: 4.1 * w / h, y: 4.1 }; sim.hub.x = hub[0] * sim.half.x; sim.hub.y = hub[1] * sim.half.y; sim.calm = calm;
    sim.scatter(BOTS);
    for (var t = 0; t < seconds; t += 1 / 30) sim.step(1 / 30);
    r.draw(sim, w, h, calm ? 0.75 : 0);
    return c.toDataURL("image/webp", 0.82);
  };

  // ---- On the page ----

  function start() {
    var canvas = document.createElement("canvas");
    canvas.className = "carpet";
    canvas.setAttribute("aria-hidden", "true");
    var r;
    try { r = Renderer(canvas); } catch (e) { r = null; }
    if (!r) return;
    document.body.insertBefore(canvas, document.body.firstChild);

    var sim = new Practice(), quality = 1, slow = 0, last = 0, frame = 0, first = true, narrow = false, running = false;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var landing = function () { return document.body.classList.contains("page-index") && document.documentElement.getAttribute("data-auth") !== "in"; };
    var W = 0, H = 0;

    // Where the words are, so the lamps stay off them.
    function measure() {
      W = window.innerWidth; H = window.innerHeight;
      var was = sim.half.x + "|" + sim.hub.x, unit;
      narrow = W < 720;
      sim.half.y = narrow ? 4.9 : 4.1; sim.half.x = sim.half.y * W / H; unit = H / (sim.half.y * 2);
      if (landing()) { sim.hub.x = narrow ? 0.05 * sim.half.x : 0.30 * sim.half.x; sim.hub.y = (narrow ? 0.44 : 0.24) * sim.half.y; }
      else { sim.hub.x = (narrow ? 0.3 : 0.62) * sim.half.x; sim.hub.y = 0.62 * sim.half.y; }
      var el = [].filter.call(document.querySelectorAll("[data-calm], .page-head"), function (n) { return n.offsetParent && n.getBoundingClientRect().bottom > 0 && n.getBoundingClientRect().top < H; })[0];
      if (el) {
        var b = el.getBoundingClientRect();
        sim.calm = { x: ((b.left + b.right) / 2 - W / 2) / unit, y: (H / 2 - (b.top + b.bottom) / 2) / unit, hx: b.width / 2 / unit, hy: b.height / 2 / unit };
      } else sim.calm = null;
      if (was !== sim.half.x + "|" + sim.hub.x) return true;
      return false;
    }
    function reset() {
      if (!measure() && !first) return;
      sim.scatter(narrow ? 2 : 3);
      for (var i = 0; i < 260; i++) sim.step(1 / 30);
      if (!running) paint();
    }
    function paint() {
      var s = quality * Math.min(window.devicePixelRatio || 1, 1.25);
      // The scene only follows the words on the landing page; elsewhere they scroll away.
      r.draw(sim, Math.round(W * s), Math.round(H * s), sim.calm ? 0.72 : 0);
      if (first) { first = false; canvas.classList.add("is-on"); }
    }
    function visible() {
      if (document.hidden) return false;
      if (!landing()) return window.scrollY < H * 1.5;
      return [].some.call(document.querySelectorAll("[data-sky]"), function (n) { var b = n.getBoundingClientRect(); return b.height && b.bottom > 0 && b.top < H; });
    }
    function loop(now) {
      if (!running) return;
      requestAnimationFrame(loop);
      if (now - last < 31) return;
      var gap = now - last; last = now;
      if (++frame % 6 === 0) { if (!visible()) return; measure(); }
      if (!visible()) return;
      // Fall back to a softer picture if frames keep arriving late.
      if (gap > 48 && gap < 300) { if (++slow > 24 && quality > 0.45) { quality *= 0.8; slow = 0; } } else if (slow > 0) slow -= 0.5;
      sim.step(Math.min(gap, 60) / 1000);
      paint();
    }
    function go() {
      var want = !reduce.matches;
      if (want && !running) { running = true; last = 0; requestAnimationFrame(loop); }
      if (!want) { running = false; paint(); }
    }

    reset(); paint(); go();
    reduce.addEventListener("change", go);
    var timer;
    window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(reset, 160); });
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var unit = H / (sim.half.y * 2);
      sim.look = { x: (e.clientX - W / 2) / unit, y: (H / 2 - e.clientY) / unit };
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", function () { sim.look = null; });
    // Signing in on the landing page swaps the layout without a reload.
    new MutationObserver(function () { setTimeout(reset, 50); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-auth"] });
    canvas.addEventListener("webglcontextlost", function () { running = false; canvas.classList.remove("is-on"); });
  }

  if (document.body && !window.__fieldManual) start();
})();
