// Hạt hiệu ứng. Hình hạt: 0 tròn, 1 sao, 2 giấy màu, 3 cánh hoa, 4 bông tuyết, 5 lá phong, 6 nốt nhạc, 7 đồng tiền, 8 trái tim, 9 bong bóng, 10 lông vũ. Từ 6 trở lên luôn đứng thẳng
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
export function particles(scene, PN) {
  const array = n => new Float32Array(PN * n);
  const pt = { position: array(3), color: array(3), size: array(1), alpha: array(1), shape: array(1), rot: array(1) };
  const live = Array.from({ length: PN }, () => ({ age: 1, max: 0 }));
  const geo = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(pt)) geo.setAttribute(k, new THREE.BufferAttribute(a, a.length / PN).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 400 } }, transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: `attribute float size,alpha,shape,rot;uniform float scale;varying vec3 vC;varying float vA,vS,vR;
void main(){vC=color;vA=alpha;vS=shape;vR=rot;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vC;varying float vA,vS,vR;
void main(){vec2 p=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);float a;vec3 col=vC;
if(vS<.5)a=1.-smoothstep(.36,.5,length(p));
else if(vS<1.5){float e=.19+.27*pow(abs(cos(atan(p.y,p.x)*2.5)),3.);a=1.-smoothstep(e-.01,e+.03,length(p));col=mix(col,vec3(.17,.05,.07),smoothstep(e-.09,e-.035,length(p))*.8);}
else if(vS<2.5)a=step(abs(p.x),.42)*step(abs(p.y),.2);
else if(vS>3.5){float r=length(p),e;
if(vS<4.5){float k=mod(atan(p.y,p.x),1.0472)-.5236;vec2 q=r*vec2(cos(k),abs(sin(k)));e=q.x<.46?q.y-.035:1.;if(q.x>.2&&q.x<.4)e=min(e,abs(q.y-(q.x-.2)*.75)-.03);a=1.-smoothstep(0.,.02,e);}
else if(vS<5.5){float t=abs(atan(p.x,-p.y)),k=1.-abs(fract(t+.5)-.5)*2.;e=r-.12-(.35-.075*t)*k;a=1.-smoothstep(-.01,.02,e);if(abs(p.x)<.022&&p.y>0.&&p.y<.47)a=1.;col=mix(col,vec3(.35,.05,.05),(1.-smoothstep(.0,.025,abs(k-1.)*r))*.35);}
else if(vS<6.5){e=length((p-vec2(-.1,.27))/vec2(.17,.125))-1.;a=1.-smoothstep(-.05,.1,e);if(abs(p.x-.045)<.03&&p.y>-.42&&p.y<.28)a=1.;if(p.x>.04&&p.x<.3&&abs(p.y+.36-(p.x-.04)*.9)<.075)a=1.;}
else if(vS<7.5){a=1.-smoothstep(.4,.44,r);col=mix(col,vec3(.55,.3,.05),max(smoothstep(.34,.37,r),1.-smoothstep(.02,.04,abs(r-.25)))*.75);}
else if(vS<8.5){vec2 q=vec2(p.x,.04-p.y)*2.7;e=dot(q,q)-1.;a=1.-smoothstep(-.02,.06,e*e*e-q.x*q.x*q.y*q.y*q.y);col=mix(col,vec3(1.),(1.-smoothstep(.04,.08,length(p-vec2(-.17,-.16))))*.8);}
else if(vS<9.5){a=(1.-smoothstep(.44,.48,r))*(.22+.78*smoothstep(.33,.42,r));float s=1.-smoothstep(.05,.09,length(p-vec2(-.16,-.17)));a=max(a,s);col=mix(col,vec3(1.),s);}
else{vec2 q=vec2(.86*p.x-.5*p.y,.5*p.x+.86*p.y);q.x+=q.y*q.y*.35;float w=.17*sqrt(max(0.,1.-pow((q.y+.06)/.38,2.)))*(1.-.22*step(.72,fract(q.y*7.+abs(q.x)*4.)));a=1.-smoothstep(w-.01,w+.02,abs(q.x));float v=(1.-smoothstep(.012,.024,abs(q.x)))*step(-.36,q.y)*step(q.y,.46);a=max(a,v);col=mix(col,vec3(.42,.36,.42),max(v,smoothstep(w-.05,w-.01,abs(q.x))*.75));}
}
else{float w=.27*(1.-pow(abs(p.y*2.1),2.))*(1.+p.y);a=1.-smoothstep(w-.03,w+.01,abs(p.x));a*=1.-smoothstep(.02,.05,p.y-.38+max(0.,.1-abs(p.x)));col=mix(col,vec3(1.),smoothstep(.1,-.4,p.y)*.6);}
if(a*vA<.02)discard;gl_FragColor=vec4(col,a*vA);
#include <colorspace_fragment>
}`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  let head = 0;
  return {
    points,
    scale(h, fov) { mat.uniforms.scale.value = h / 2 / Math.tan(fov * Math.PI / 360); },
    emit(p, { n = 10, spread = 3, up = 2, life = 1, s = 0.3, g = -7, colors = ['#fff'], shape = 0, r = 0, ball }) { // ball: nổ tròn đều mọi phía như pháo hoa
      for (let i = 0; i < n; i++) {
        const j = head, a = Math.random() * 6.28, y = ball ? rand(-1, 1) : 0, v = spread * (ball ? Math.sqrt(1 - y * y) : Math.sqrt(Math.random()));
        head = (head + 1) % PN;
        pt.position.set([p.x + rand(-r, r), p.y + rand(-r, r) / 2, p.z + rand(-r, r)], j * 3);
        new THREE.Color(colors[Math.random() * colors.length | 0]).toArray(pt.color, j * 3);
        const calm = shape > 5 ? 0.06 : 1; // hình có trên có dưới thì chỉ lắc nhẹ
        pt.shape[j] = shape; pt.rot[j] = calm < 1 ? (a - 3.14) * calm : a;
        live[j] = { age: 0, max: life * rand(0.6, 1.3), v: [Math.cos(a) * v, ball ? spread * y : up * rand(0.5, 1.5), Math.sin(a) * v], g, s: s * rand(0.6, 1.4), spin: rand(-6, 6) * calm };
      }
    },
    step(dt) {
      live.forEach((q, j) => {
        if (q.age >= q.max) { pt.alpha[j] = pt.size[j] = 0; return; }
        q.age += dt;
        const k = Math.min(1, q.age / q.max), drag = 1 - dt * 1.8;
        q.v[0] *= drag; q.v[2] *= drag; q.v[1] = q.v[1] * drag + q.g * dt;
        for (let a = 0; a < 3; a++) pt.position[j * 3 + a] += q.v[a] * dt;
        pt.rot[j] += q.spin * dt;
        pt.alpha[j] = k < 0.8 ? 1 : (1 - k) * 5;
        pt.size[j] = q.s * (pt.shape[j] >= 2 ? 1 : Math.min(1, k * 8) * (1 - k / 2));
      });
      for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
    },
  };
}
/* Vòng sóng và ô sáng loang ra trên mặt bàn. Dùng lại 24 tấm phẳng */
export function pulses(scene) {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pool = Array.from({ length: 24 }, () => {
    const o = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    o.visible = false; o.renderOrder = 5; scene.add(o);
    return o;
  });
  let head = 0;
  return {
    emit(map, p, color, w, d = w, ms = 420, grow = 0.68) {
      const o = pool[head++ % pool.length];
      o.position.copy(p); o.material.map = map; o.material.color.set(color); o.visible = true;
      Object.assign(o.userData, { w, d, ms, grow, age: 0 });
    },
    step(dt) {
      for (const o of pool) if (o.visible) {
        const u = o.userData, k = Math.min(1, (u.age += dt * 1000) / u.ms), s = 1 - u.grow * (1 - k) ** 2;
        o.scale.set(u.w * s, 1, u.d * s);
        o.material.opacity = 1 - k * k; o.visible = k < 1;
      }
    },
  };
}
/* Dải ruy băng bay theo quân cờ. Độ dài tính theo thời gian nên máy nhanh hay chậm đều như nhau */
export function ribbon(scene, camera, maps) {
  const N = 32, LIFE = 300, pts = Array.from({ length: N }, () => new THREE.Vector3()), times = new Float64Array(N);
  const geo = new THREE.PlaneGeometry(1, 1, 1, N - 1), { position, uv } = geo.attributes;
  const strip = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: maps[0], side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  strip.frustumCulled = false; strip.visible = false; strip.renderOrder = 6; scene.add(strip);
  const along = new THREE.Vector3(), across = new THREE.Vector3();
  let len = 0;
  return {
    add(p, team) {
      if (strip.material.map !== maps[team]) { len = 0; strip.material.map = maps[team]; }
      pts.unshift(pts.pop().copy(p).setY(p.y + 0.5)); times.copyWithin(1, 0); times[0] = performance.now();
      len = Math.min(N, len + 1);
    },
    step(now) {
      while (len && now - times[len - 1] > LIFE) len--;
      if (!(strip.visible = len > 1)) return;
      for (let i = 0; i < len; i++) {
        const p = pts[i], old = Math.max(0, (now - times[i]) / LIFE);
        along.subVectors(pts[Math.max(i - 1, 0)], pts[Math.min(i + 1, len - 1)]);
        across.subVectors(camera.position, p).cross(along).normalize().multiplyScalar(0.3 * (1 - old));
        position.setXYZ(i * 2, p.x - across.x, p.y - across.y, p.z - across.z);
        position.setXYZ(i * 2 + 1, p.x + across.x, p.y + across.y, p.z + across.z);
        uv.setY(i * 2, 1 - old); uv.setY(i * 2 + 1, 1 - old);
      }
      geo.setDrawRange(0, (len - 1) * 6);
      position.needsUpdate = uv.needsUpdate = true;
    },
  };
}
// Vệt bước chân theo món đang dùng
export const trailOf = ({ id, colors, shape, g = shape === 0 ? -1 : -4 }) => (id === 'bui' ? { n: 3, spread: 2, up: 0.8, life: 0.6, s: 0.42, g: 1, r: 0.3 }
  : { n: 9, spread: 2.2, up: 2.4, life: 1.1, s: shape === 0 ? 0.24 : 0.42, g, r: 0.35, colors, shape });
