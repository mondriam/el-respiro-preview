import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const section = document.querySelector('#rio-inmersivo');
const stage = section?.querySelector('.rio-inmersivo-stage');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const photo = section?.querySelector('img');
const clamp = t => Math.max(0, Math.min(1, t));
const smooth = (a,b,t) => THREE.MathUtils.smoothstep(t,a,b);

async function mount() {
  if (!stage || motion.matches || !window.WebGL2RenderingContext) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true}); }
  catch { return; }
  let shaderFailed = false;
  renderer.debug.onShaderError = () => { shaderFailed = true; };
  const scene = new THREE.Scene();
  renderer.setClearColor(0x000000,0);
  const camera = new THREE.PerspectiveCamera(45, 1, .08, 90);
  const picture = await new THREE.TextureLoader().loadAsync(window.elRespiroRioTexturas?.foto || photo.getAttribute('src')).catch(() => null);
  if (!picture) { renderer.dispose(); return; }
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const aspect = picture.image.width / picture.image.height;
  const halfHeight = Math.tan(Math.PI / 8);
  const geometry = new THREE.PlaneGeometry(1,1,120,180);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const lobe = (u,v,x,y,sx,sy) => Math.exp(-(((u-x)/sx)**2+((v-y)/sy)**2));
  // The reference camera casts rays through the photograph. Each vertex lies
  // along its own ray, at a depth set by the corresponding landscape feature.
  for (let i=0; i<positions.count; i++) {
    const u = uv.getX(i), v = 1-uv.getY(i);
    const leftBuildings = lobe(u,v,.03,.18,.28,.30)*2.4;
    const rightForest = lobe(u,v,.96,.33,.31,.36)*2.9;
    const foreground = smooth(.49,1,v)*5.4;
    const riverbed = lobe(u,v,.71,.45,.22,.21)*1.8;
    const d = 10.5-leftBuildings-rightForest-foreground+riverbed;
    positions.setXYZ(i,(2*u-1)*aspect*halfHeight*d,(1-2*v)*halfHeight*d,-d);
  }
  const phase = {value:0};
  const atlas = await new THREE.TextureLoader().loadAsync(
    window.elRespiroRioTexturas?.agua || photo.getAttribute('src').replace('rio-inmersivo.webp','rio-inmersivo-agua.webp')
  ).catch(() => null);
  if (atlas) {
    atlas.generateMipmaps = false;
    atlas.minFilter = THREE.LinearFilter;
  }
  const surface = new THREE.MeshBasicMaterial({map:picture});
  surface.onBeforeCompile = shader => {
    shader.uniforms.journey = phase;
    shader.uniforms.waterAtlas = {value:atlas || picture};
    shader.uniforms.hasAtlas = {value:atlas ? 1 : 0};
    shader.fragmentShader = 'uniform float journey; uniform sampler2D waterAtlas; uniform float hasAtlas;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 p = vec2(vMapUv.x, 1.0-vMapUv.y);
      vec3 c = diffuseColor.rgb;
      float teal = smoothstep(.014,.105,min(c.g,c.b)-c.r);
      float bed = smoothstep(.286,.335,p.y) * (1.0-smoothstep(.605,.663,p.y));
      bed *= smoothstep(.225,.47,p.x);
      float flow = p.y - .29*p.x;
      float eddy = sin(p.x*192. + p.y*75.)*.8 + sin(p.x*345.-p.y*127.)*.42;
      float crest = pow(.5+.5*sin(flow*390. + eddy - journey*117.),5.);
      float broken = pow(.5+.5*sin(p.x*251.+p.y*120.+sin(p.y*90.-journey*25.)),3.);
      vec2 local = mix(vec2(.025),vec2(.975),clamp(vec2((p.x-.25)/.75,(p.y-.31)/.34),0.,1.));
      float frame = journey * 46.;
      vec2 aTile = vec2(mod(floor(frame),8.),floor(frame/8.));
      vec2 bTile = vec2(mod(floor(frame)+1.,8.),floor((floor(frame)+1.)/8.));
      vec2 aUv = (aTile+local)/vec2(8.,6.);
      vec2 bUv = (bTile+local)/vec2(8.,6.);
      float flowLight = mix(texture2D(waterAtlas,vec2(aUv.x,1.-aUv.y)).r,
        texture2D(waterAtlas,vec2(bUv.x,1.-bUv.y)).r,fract(frame));
      float foam = mix(crest * broken, smoothstep(.22,.86,flowLight) * (.28+.55*crest),hasAtlas) * teal * bed;
      diffuseColor.rgb += vec3(.10,.23,.21) * foam;
    `);
  };
  scene.add(new THREE.Mesh(geometry,surface));
  const foliage = [];
  if (window.elRespiroRioFrente) {
    const bytes = Uint8Array.from(atob(window.elRespiroRioFrente), c => c.charCodeAt(0));
    const asset = await new GLTFLoader().parseAsync(bytes.buffer, '').catch(() => null);
    if (asset) {
      scene.add(new THREE.HemisphereLight('#bec6ff','#253927',1.7));
      const rim = new THREE.DirectionalLight('#ffb581',2.4);
      rim.position.set(3,3,1);
      scene.add(rim);
      const riverLight = new THREE.DirectionalLight('#55e9d2',1.2);
      riverLight.position.set(-2,0,-3);
      scene.add(riverLight);
      asset.scene.traverse(o => {if (o.isMesh) o.material.side=THREE.DoubleSide;});
      for (const [u,v,d,scale,rotation] of [
        [.92,.72,3.5,.60,-.35], [.15,.91,3.9,.52,1.8], [.94,.99,2.9,.56,2.6],
      ]) {
        const group = asset.scene.clone(true);
        group.position.set((2*u-1)*aspect*halfHeight*d,(1-2*v)*halfHeight*d,-d);
        group.scale.setScalar(scale);
        group.rotation.y=rotation;
        scene.add(group);
        foliage.push({group,rotation});
      }
    }
  }

  if (window.elRespiroRioEnredaderas) {
    const bytes = Uint8Array.from(atob(window.elRespiroRioEnredaderas), c => c.charCodeAt(0));
    const asset = await new GLTFLoader().parseAsync(bytes.buffer, '').catch(() => null);
    if (asset) {
      if (!foliage.length) scene.add(new THREE.HemisphereLight('#bec6ff','#253927',1.7));
      asset.scene.traverse(o => {if(o.isMesh)o.material.side=THREE.DoubleSide;});
      for (const [u,v,d,scale,rotation] of [
        [.064,-.036,2.55,.60,-.15],
        [.154,-.085,4.25,.76,.32],
        [.253,-.064,6.35,.60,-.38],
      ]) {
        const group=asset.scene.clone(true);
        group.position.set((2*u-1)*aspect*halfHeight*d,(1-2*v)*halfHeight*d,-d);
        group.scale.setScalar(scale);
        group.rotation.y=rotation;
        scene.add(group);
        foliage.push({group,rotation});
      }
    }
  }

  const random = n => {const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v);};
  const moteData = Array.from({length:112},(_,i)=>[
    random(i*5),random(i*5+1),random(i*5+2),random(i*5+3),random(i*5+4)
  ]);
  const dustGeo = new THREE.BufferGeometry();
  const dustPosition = new Float32Array(moteData.length*3);
  dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPosition,3));
  dustGeo.setAttribute('seed',new THREE.BufferAttribute(new Float32Array(moteData.map(m=>m[4])),1));
  const dust = new THREE.Points(dustGeo,new THREE.ShaderMaterial({
    uniforms:{journey:phase},
    vertexShader:`attribute float seed; uniform float journey; varying float strength;
      void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
      gl_PointSize=clamp((17.+seed*30.)/-v.z,1.5,14.);
      strength=(.22+.67*pow(.5+.5*sin(seed*91.+journey*18.),2.));}`,
    fragmentShader:`varying float strength;
      void main(){vec2 p=gl_PointCoord-.5;float r=length(p);float glow=exp(-r*r*18.)*.29;
      float core=exp(-r*r*100.);gl_FragColor=vec4(1.,.68+core*.25,.28+core*.48,(glow+core)*strength);}`,
    blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,
  }));
  dust.frustumCulled=false;
  scene.add(dust);

  const birdMaterial = new THREE.MeshBasicMaterial({color:'#202131',side:THREE.DoubleSide});
  const featherMaterial = new THREE.MeshBasicMaterial({color:'#594557',side:THREE.DoubleSide});
  const wing = new THREE.Shape();
  wing.moveTo(0,0); wing.quadraticCurveTo(.14,.16,.46,.14);
  wing.quadraticCurveTo(.72,.11,.91,-.11); wing.lineTo(.60,-.047);
  wing.lineTo(.54,-.125); wing.lineTo(.44,-.082); wing.lineTo(.36,-.16);
  wing.quadraticCurveTo(.17,-.12,0,-.075); wing.closePath();
  const wingGeo = new THREE.ShapeGeometry(wing);
  const bodyGeo = new THREE.SphereGeometry(.10,12,8);
  const birds = Array.from({length:5},(_,i)=>{
    const group=new THREE.Group();
    const body=new THREE.Mesh(bodyGeo,birdMaterial);body.scale.set(.55,1.85,.6);
    const right=new THREE.Mesh(wingGeo,birdMaterial);
    const left=new THREE.Mesh(wingGeo,featherMaterial);left.scale.x=-1;
    group.add(body,right,left);scene.add(group);
    group.scale.setScalar(i===0?.58:.23+random(i)*.20);
    return {group,left,right};
  });

  // Light trails live on the road plane. Their phases are purely scroll driven.
  const roadPoints=[[.045,.314],[.17,.283],[.31,.253],[.445,.228]].map(([u,v])=>{
    const depth=10.43-lobe(u,v,.03,.18,.28,.30)*2.4-lobe(u,v,.96,.33,.31,.36)*2.9
      -smooth(.49,1,v)*5.4+lobe(u,v,.71,.45,.22,.21)*1.8;
    return new THREE.Vector3((2*u-1)*aspect*halfHeight*depth,(1-2*v)*halfHeight*depth,-depth);
  });
  const road=new THREE.CatmullRomCurve3(roadPoints);
  const trails=Array.from({length:8},(_,i)=>{
    const line=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({
      color:i%3?'#ff5276':'#ffbf96',transparent:true,opacity:.5,blending:THREE.AdditiveBlending,
    }));
    scene.add(line);
    line.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(21),3));
    line.frustumCulled=false;
    return line;
  });

  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.domElement.setAttribute('aria-hidden','true');
  stage.prepend(renderer.domElement);
  let width=0,height=0,visible=false,queued=0;
  function draw(){
    queued=0;
    if(!visible || motion.matches || !width || !height)return;
    const rect=section.getBoundingClientRect();
    const p=clamp(-rect.top/Math.max(1,rect.height-height));
    phase.value=p;
    const fullHeight = section.clientHeight;
    const fullWidth = Math.max(width, fullHeight * aspect);
    const offsetY = Math.min(fullHeight - height, Math.max(0, -rect.top));
    camera.fov=45;
    camera.position.set(.10*Math.sin(p*Math.PI), .04*Math.sin(p*Math.PI*2), 0);
    camera.rotation.set(0,0,0);
    camera.setViewOffset(fullWidth,fullHeight,(fullWidth-width)/2,offsetY,width,height);
    section.style.setProperty('--rio-titulo', 1-smooth(.20,.62,p));
    foliage.forEach(({group,rotation},i)=>{
      group.rotation.y=rotation + .14*Math.sin(p*4+i);
      group.rotation.z=.05*Math.sin(p*7+i);
    });
    moteData.forEach(([a,b,c,d,e],i)=>{
      const z=-2.8-c*5.5;
      const sweep=p*(1+c);
      dustPosition.set([(a-.45)*5.3+Math.sin(sweep*7+d*8)*.29,
        (b-.45)*4.6+Math.cos(sweep*5+e*9)*.32,z],i*3);
    });
    dustGeo.attributes.position.needsUpdate=true;
    birds.forEach(({group,left,right},i)=>{
      const q=(p-.19-i*.046)/(.45+i*.04);
      group.visible=q>0&&q<1;
      if(!group.visible)return;
      group.position.set(2.0-q*4.2, .38-q*1.48+i*.075+Math.sin(q*3)*.25,-2.3-i*.48+q*.48);
      group.rotation.set(-.22,.29,-.26+.35*q);
      const stroke=Math.sin(q*(20+i)*Math.PI)*.62;
      right.rotation.y=-stroke;left.rotation.y=stroke;
      right.rotation.x=stroke*.6;left.rotation.x=stroke*.6;
    });
    trails.forEach((line,i)=>{
      const attr=line.geometry.attributes.position;
      const lead=(p*(1.5+i*.071)+i*.17)%1;
      for(let j=0;j<7;j++){
        const k=clamp(lead-j*.031);
        const v=road.getPoint(k);
        attr.setXYZ(j,v.x+.035*(i%3),v.y-.020*(i%3),v.z+.08);
      }
      attr.needsUpdate=true;
      line.material.opacity=smooth(.02,.12,lead)*(1-smooth(.77,.99,lead))*.54;
    });
    renderer.render(scene,camera);
    section.classList.toggle('rio-inmersivo-listo', !shaderFailed);
  }
  function request(){if(!queued && visible && !motion.matches)queued=requestAnimationFrame(draw);}
  new ResizeObserver(()=>{
    width=stage.clientWidth;height=stage.clientHeight;
    if(!width||!height)return;
    camera.aspect=width/height;
    renderer.setSize(width,height,false);
    request();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request();}).observe(stage);
  addEventListener('scroll',request,{passive:true});
  motion.addEventListener('change',()=>{
    section.classList.toggle('rio-inmersivo-listo',!motion.matches);
    request();
  });
}
if (section && !motion.matches) {
  const preload = new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){preload.disconnect();mount().catch(()=>{});}
  },{rootMargin:'100% 0px'});
  preload.observe(section);
}

