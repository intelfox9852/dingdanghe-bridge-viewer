import * as T from 'three';
import {attribute,texture,vec2,vec3,vec4,mix,uniform,positionWorld,smoothstep,min,max,output} from 'three/tsl';

const path='./pilot/context17/';
const revision='l17d';
const loader=new T.TextureLoader();
const resource=name=>path+name+'?v='+revision;
const read=name=>fetch(resource(name)).then(r=>{if(!r.ok)throw Error(r.status+' '+name);return r.json()});
async function satelliteImage(name){
 const map=await loader.loadAsync(resource(name+'.jpg'));
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}

// This ring starts exactly at the survey grid. Only the short vertical skirt
// is below the scene, no cap underneath the river, houses or terrain.
function centreGeometry({outline},{tileSize:side,apron}){
 const pos=[],uv=[],idx=[],n=outline.length;
 const layers=[-1,0,3,10,23,45,74,105,140,180,230,310,480,675,side-300];
 for(const [i,step] of layers.entries()){
   const d=Math.max(0,step);
   function coord(v,half,corner){
     const pad=Math.sign(v)*Math.max(0,(Math.abs(v)-half+corner)/corner);
     return v+pad*Math.min(d,180)+v/half*(side-half-180)*Math.max(0,d-180)/(side-300-180);
   }
   for(let j=0;j<n;j++){
     const [x,z,h,water]=outline[j];
     const X=coord(x,850,105),Z=coord(z,300,65);
     pos.push(X,i===0?h-6:T.MathUtils.lerp(water?1.77:h,3.35,T.MathUtils.smoothstep(d,0,water?155:90)),Z);
     uv.push(.5+X/(2*(side+apron)),.5-Z/(2*(side+apron)));
     if(i){
       const a=(i-1)*n+j,c=(i-1)*n+(j+1)%n;
       idx.push(a,c,c+n,a,c+n,a+n);
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);geo.computeBoundingSphere();
 return geo;
}

// Outer L17 tiles replace, rather than overlap, their overview geometry. Keep
// a filtered pyramid level for distant views and a bounded cache on each device.
function surround(ring,info,overview,tint){
 const {rows,columns,tileSize,apron}=info;
 const tiles=[],frustum=new T.Frustum(),vp=new T.Matrix4();
 const mobile=innerWidth<820||navigator.maxTouchPoints>1&&navigator.deviceMemory<=6;
 const cap=mobile?5:12,parallel=mobile?1:2;
 const sky=new T.Color(tint),background=vec3(sky.r,sky.g,sky.b);
 const far=texture(overview,attribute('atlasUV','vec2'));
 const fade=attribute('haze','float');
 function makeMaterial(rgb){
   const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
   m.colorNode=mix(rgb,background,fade);return m;
 }
 const base=makeMaterial(far.rgb);
 const pad=apron/(tileSize+2*apron);
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
   if(Math.abs(i+.5-columns/2)<1&&Math.abs(j+.5-rows/2)<1)continue;
   const x=(i+.5-columns/2)*tileSize,z=(j+.5-rows/2)*tileSize;
   const g=new T.PlaneGeometry(tileSize,tileSize,4,4);
   g.rotateX(-Math.PI/2);g.translate(x,3.35,z);
   const {uv}=g.attributes,atlas=[],haze=[];
   for(let k=0;k<uv.count;k++){
      const u=uv.getX(k),v=uv.getY(k),U=(i+u)/columns,V=1-(j+1-v)/rows;
      atlas.push(U,V);
      haze.push(T.MathUtils.smoothstep(Math.max(Math.abs(U*2-1),Math.abs(V*2-1)),.69,1));
      uv.setXY(k,pad+u*(1-2*pad),pad+v*(1-2*pad));
   }
   g.setAttribute('atlasUV',new T.Float32BufferAttribute(atlas,2));
   g.setAttribute('haze',new T.Float32BufferAttribute(haze,1));
   g.computeBoundingBox();
   const mesh=new T.Mesh(g,base);ring.add(mesh);
   mesh.name='L17 · '+i+'-'+j;
   tiles.push({key:i+'-'+j,mesh,bounds:g.boundingBox,waiting:false,retry:0});
 }
 let selected=new Set(),now=0,last=-Infinity,reading=0;
 const cache=new Map();
 function drop(tile){
   const entry=cache.get(tile);
   tile.mesh.material=base;entry.map.dispose();entry.material.dispose();cache.delete(tile);
 }
 async function start(tile){
   tile.waiting=true;reading++;
   try{
     const map=await satelliteImage(tile.key);
     if(!selected.has(tile)){map.dispose();return}
     while(cache.size>=cap){
        const old=[...cache.keys()].find(t=>!selected.has(t));
        if(!old){map.dispose();return}
        drop(old);
     }
     const opacity=uniform(0),material=makeMaterial(mix(far.rgb,texture(map).rgb,opacity));
     tile.mesh.material=material;
     cache.set(tile,{map,material,opacity,time:performance.now()});
   }catch(e){
     tile.retry=performance.now()+30000;
     console.warn('外围卫片暂用全景层',tile.key,e);
   }finally{reading--;tile.waiting=false}
 }
 function tick(camera){
   now=performance.now();
   if(!ring.visible||!camera){
     selected.clear();
     if(!ring.visible&&now-last>3500)for(const t of cache.keys())drop(t);
     return;
   }
   if(now-last>250){
      last=now;
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(vp,camera.coordinateSystem);
      const pixels=innerHeight*Math.min(devicePixelRatio,1.7)/(2*Math.tan(camera.fov*Math.PI/360));
      const visible=[];
      for(const t of tiles){
         if(!frustum.intersectsBox(t.bounds))continue;
         const d=t.bounds.distanceToPoint(camera.position);
         if(d>pixels*(cache.has(t)?3.9:3.35))continue;
         const point=t.bounds.getCenter(new T.Vector3()).project(camera);
         t.score=d+145*Math.min(3,Math.hypot(point.x,point.y));
         visible.push(t);
      }
      selected=new Set(visible.sort((a,b)=>a.score-b.score).slice(0,cap));
   }
   for(const t of selected){
     if(reading>=parallel)break;
     if(!cache.has(t)&&!t.waiting&&t.retry<now)start(t);
   }
   for(const entry of cache.values()){
     if(entry.opacity.value<1)entry.opacity.value=T.MathUtils.smoothstep(now-entry.time,0,270);
   }
 }
 return {tick,cap,get pending(){return reading},get loaded(){return [...cache.keys()].map(t=>t.key)}};
}

// The inside fringe samples the same georeferenced texels as the ring. Use
// world positions so UV packing of GLBs and the 3D Tiles LOD do not matter.
function createMatching(sim,coverage,info){
 const extent=2*(info.tileSize+info.apron),p=positionWorld;
 const xy=vec2(p.x,p.z.negate());
 const outerUV=xy.div(extent).add(.5);
 const surveyUV=xy.div(vec2(1700,600)).add(.5);
 const boundary=min(p.x.abs().negate().add(850),p.z.abs().negate().add(300));
 const enabled=uniform(1);
 const band=smoothstep(0,28,boundary).oneMinus().mul(enabled);
 const ground=smoothstep(5.8,9.5,p.y).oneMinus();
 const joined=max(band,texture(coverage,surveyUV).b).mul(ground).mul(.90);
 const satellite=texture(sim,outerUV).rgb;
 function attachModel(parts){
   const treated=new Set();
   for(const layer of ['field','site','road'])parts[layer].traverse(o=>{
     const m=o.material;
     if(!o.isMesh||!m?.colorNode||treated.has(m))return;
     treated.add(m);
     // Fade after lighting to keep short furrow end faces from producing
     // a dotted line at the survey boundary. Preserve feature highlights.
     const share=band.mul(layer==='road' ? .86 : .98);
     m.outputNode=vec4(mix(output.rgb,satellite,share),output.a);
     m.needsUpdate=true;
   });
 }
 function attachPhoto(tiles,photo){
   const edge=texture(photo,outerUV).rgb;
   const convert=m=>{
     if(!m.map||m.colorNode)return m;
     const map=m.map;
     if(!map.isCompressedTexture){
       map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
     }
     // Keep the river mask installed by photo_banks before the first tile rendered.
     const dst=m;
     const raw=texture(map),rgb=raw.rgb.mul(vec3(m.color.r,m.color.g,m.color.b));
     // Reduce excess magenta on sunlit walls, lanes and levees while keeping
     // vegetation and coloured roofs distinct. The original map is read only.
     const cast=max(0,min(rgb.r,rgb.b).sub(rgb.g));
     const corrected=rgb.add(vec3(-.09,.52,-.48).mul(cast));
     dst.colorNode=vec4(mix(corrected,edge,joined),raw.a);
     dst.needsUpdate=true;return dst;
   };
   const apply=content=>content.traverse(o=>{
     if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);
   });
   tiles.addEventListener('load-model',event=>apply(event.scene));
   tiles.forEachLoadedModel(apply);
 }
 return {enabled,attachModel,attachPhoto};
}

export async function createSatellite(tint){
 const [info,perimeter,overview,sim,coverage]=await Promise.all([
   read('map.json'),read('edge.json'),satelliteImage('overview'),satelliteImage('simulation'),loader.loadAsync(resource('coverage.png'))
 ]);
 coverage.minFilter=coverage.magFilter=T.LinearFilter;coverage.generateMipmaps=false;
 // The bank may cross the last 2.5 m cell between vertices. Level both
 // vertices of that cell so the river end meets the ring without a slit.
 const border=perimeter.outline;
 for(let i=1;i<border.length-1;i++){
   if(border[i-1][3]||border[i][3]||border[i+1][3])border[i][2]=1.77;
 }
 const matching=createMatching(sim,coverage,info);
 const material=new T.MeshBasicMaterial({map:sim,side:T.DoubleSide});
 const ring=new T.Mesh(centreGeometry(perimeter,info),material);
 ring.name='天地图·江苏 2021 · L17 · 工程边界外';
 const detail=surround(ring,info,overview,tint);
 let photo=null,loading=false,retry=0,modelReady=false,tilesReady=false;
 function update(camera,mode){
   matching.enabled.value=ring.visible?1:0;
   if(!modelReady&&window.village.loaded){
     modelReady=true;matching.attachModel(window.village.parts);
   }
   if(!tilesReady&&photo&&window.bridge?.oblique?.tiles){
     tilesReady=true;matching.attachPhoto(window.bridge.oblique.tiles,photo);
   }
   if(ring.visible&&mode==='photo'&&!photo&&!loading&&performance.now()>retry){
      loading=true;
      satelliteImage('photo').then(t=>{photo=t}).catch(e=>{
        retry=performance.now()+15000;console.warn('实景卫片配色未能加载',e);
      }).finally(()=>loading=false);
   }
   const target=mode==='photo'&&photo?photo:sim;
   if(material.map!==target){material.map=target;material.needsUpdate=true}
   detail.tick(camera);
 }
 return {ring,update,info,detail,coverage,outline:perimeter.outline,get colourMode(){return material.map===photo?'photo':'simulation'}};
}
