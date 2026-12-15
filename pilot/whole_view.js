import * as T from 'three';
import { float, texture, uniform, mix, min, vec3 } from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {setupGroundPilot as setupSource} from './pilot_view.js?v=banks1';
const $=id=>document.getElementById(id);
const next=new URLSearchParams(location.search).get('view')||'whole';
const presets={
 infill:[[10,4,-239],[-68,198,136]],
 region:[[0,3,0],[565,2570,1860]],
 whole:[[0,4,0],[240,945,1160]],
 belt:[[-123,5,56],[-146,272,380]],
 corridor:[[-64,5,58],[-325,212,300]],
 channel:[[478,2,45],[-310,592,356]],
 river:[[508,6,57],[158,116,164]],
 west:[[-584,4,46],[-104,137,234]],
 east:[[670,5,52],[-103,100,151]],
 south:[[-48,6,254],[36,66,85]],
 north:[[-219,6,-47],[64,58,97]],
 orchards:[[437,5,-64],[83,71,92]],
 village:[[-181,3.8,123],[-51,107,126]],
 homes:[[-194,7,117],[-17,20,39]],
 court:[[-127,6,144],[39,31,32]],
 blue:[[-264,6,114],[-22,15,38]],
 lane:[[-185,5,213],[-15,26,-51]],
 field:[[-151,4,65],[39,44,59]]
};
export async function setupGroundPilot(settings){
 const {scene,terrain,camera,controls,renderer,oblique}=settings;
 const section=document.createElement('section');section.id='villagePanel';
 section.innerHTML='<style>#villagePanel{margin:14px 0;color:#264444}#villagePanel button{padding:5px 9px;font-size:13px}#villagePanel .pick{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#eff5f1;border-radius:8px;padding:6px 8px;margin:10px 0;font-size:13px}#villagePanel [hidden]{display:none}#villagePanel .buttons{margin-top:7px}#villagePanel small{display:block;line-height:1.55}#villagePanel input{vertical-align:-1px}#villagePanel b{font-size:15px}#villagePanel #villageInfo{border-left:3px solid #508576;padding-left:8px;margin:8px 0;font-size:12px}#villagePanel .pair{display:flex;gap:6px;margin:8px 0}#villagePanel .pair button{flex:1}#villagePanel .active{background:#176e66;color:white;border-color:#176e66}@media(max-width:650px){#menu{max-height:50vh!important}#villagePanel{margin:7px 0}}</style>'+
 '<b>全域重建</b>　<small style="display:inline">1,700 × 600 m</small>'+
 '<div class="pair"><button id="showVillage" style="flex:1.7">全域三维仿真重建</button><button id="showSource">倾斜摄影</button></div>'+
 '<div id="villageOptions"><div class="pick">'+[['house','房屋与棚体'],['field','农田'],['road','道路与院坪'],['tree','树木与灌木']].map(([id,name])=>'<label><input type="checkbox" id="v-'+id+'" checked>'+name+'</label>').join('')+
 '<label><input type="checkbox" id="v-pond" checked>沟渠与池塘</label><label><input type="checkbox" id="v-shade" checked>烘焙阴影</label></div></div>'+
 '<div class="buttons">'+Object.entries({whole:'全域鸟瞰',belt:'沿线村庄',river:'主桥河道',west:'西侧农田',east:'东侧农田',village:'村庄近景',south:'南侧院落',north:'北侧民居',orchards:'堤岸林带',homes:'连排民房',field:'田间道路',corridor:'顺桥远眺',infill:'补建农田',region:'卫片全景'}).map(([k,n])=>'<button data-view="'+k+'">'+n+'</button>').join('')+'</div>'+
 '<div id="villageInfo" role="status">切换图层可在同一视角比较实景。</div><small>建筑和田界按影像判读，缺测区参考卫片补建。高度、立面、作物和植被为估算。</small>';
 $('menu').querySelector('.rule').before(section);
 const root=new T.Group();root.name='叮当河 · 全域仿真';root.visible=false;scene.add(root);
 let active='village',loaded=false,loading=null,source;
 const parts={},loader=new GLTFLoader(), info=$('villageInfo'),flagHouse=uniform(1),flagTree=uniform(1),flagBridge=uniform(1);
 let picked=null;
 const hub={root,parts,get mode(){return active},get loaded(){return loaded},get picked(){return picked},locate,show};
 window.village=hub;
 $('menu').querySelector('.tag').textContent='施工图参数模型 · 全域仿真预览';
 $('numbers').checked=false;
 function enter3D(){
    if($('detailExit')&&!$('detailExit').hidden)$('detailExit').click();
    if(terrain.mode!=='3d'){$('terrainMode').value='3d';$('terrainMode').dispatchEvent(new Event('change'))}
 }
 function locate(id){
    enter3D();
    const [p,d]=presets[id]||presets.whole;
    const menuWidth=innerWidth>=950&&!$('menu').hidden?$('menu').offsetWidth+22:0;
    let w=Math.max(1,1.27/camera.aspect);
    controls.target.set(...p);
    if(id==='whole'){
      const dir=new T.Vector3(...d).normalize();
      const side=new T.Vector3().crossVectors(camera.up,dir).normalize();
      const top=new T.Vector3().crossVectors(dir,side);
      const angle=Math.tan(camera.fov*Math.PI/360);
      const covered=menuWidth/innerWidth;
      let dist=0;
      for(const x of [-850,850])for(const z of [-300,300]){
        const q=new T.Vector3(x,0,z);
        dist=Math.max(dist,q.dot(dir)+1.045*Math.max(Math.abs(q.dot(side))/(camera.aspect*(1-covered)),Math.abs(q.dot(top)))/angle)
      }
      w=dist*(1+.14*covered)/new T.Vector3(...d).length();
      controls.target.addScaledVector(side,-covered*dist*angle*camera.aspect*.89);
    }else if(menuWidth){
      const shift=id==='village'?15:id==='field'?8:Math.min(55,Math.max(5,Math.abs(d[2])*.145));
      controls.target.x-=Math.sign(d[2])*shift;
    }
    camera.position.copy(controls.target).addScaledVector(new T.Vector3(...d),w);
    camera.near=Math.max(.05,controls.target.distanceTo(camera.position)/1500);camera.updateProjectionMatrix();controls.update();
    section.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
 }
 const def='点击房屋、田块或路段可查看估算尺寸。';
 function unpick(){
   if(picked){picked.mesh.material=picked.original;picked.tint.dispose();picked=null}
 }
 function syncVisibility(){
   const in3D=terrain.mode==='3d';
   root.visible=in3D&&loaded&&active==='village';
   if(source)source.ground.visible=in3D&&active==='ground';
   if(root.visible||source?.ground.visible)terrain.land.visible=false;
 }
 function sync(){
   syncVisibility();
   box.checked=active==='ground';
   $('villageOptions').hidden=active!=='village';
   for(const [id,mode] of [['showVillage','village'],['showSource','photo']]){
     $(id).classList.toggle('active',active===mode);
     $(id).setAttribute('aria-pressed',String(active===mode));
   }
   for(const k of ['house','field','road','tree'])if(parts[k])parts[k].visible=$('v-'+k).checked;
   for(const obj of parts.site?.children||[])if(obj.name.startsWith('Site_Ditch'))obj.visible=$('v-pond').checked;
   flagBridge.value=Number($('v-shade').checked);
   flagHouse.value=Number($('v-house').checked&&$('v-shade').checked);
   flagTree.value=Number($('v-tree').checked&&$('v-shade').checked);
 }
 // Embedded trees share 18 masters. Draw detailed crowns near the eye, inexpensive
 // silhouettes at distance, using one instance buffer per master and one per distant type.
 const detailSets=[],farSets=new Map(),lastCamera=new T.Vector3(1e6,0,0);
 const lastLook=new T.Vector3(),look=new T.Vector3(),relative=new T.Vector3();
 // Compound crowns share one draw per distant habit. A stem and raised lobes
 // keep the silhouette and its contact with the shadow legible at oblique angles.
 function distantTree(kind,width,y,height){
   const vertices=[],colors=[],geo=new T.BufferGeometry(),shape=new T.IcosahedronGeometry(1,0);
   const crown=shape.attributes.position,col=new T.Color();
   function vertex(x,y,z,c){vertices.push(x,y,z);colors.push(c.r,c.g,c.b)}
   const radius=kind==='shrub'?.055:.022;
   for(let k=0;k<5;k++){
     const a=2*Math.PI*k/5,b=2*Math.PI*(k+1)/5;
     col.setRGB(.42,.23,.145);
     for(const i of [a,b])vertex(radius*Math.cos(i),-.018,radius*Math.sin(i),col);
     vertex(.006,y+.16,.01,col);
   }
   for(let j=0;j<7;j++){
     const a=j*2.4,r=j===0?0:.52,dx=r*Math.cos(a),dz=r*Math.sin(a);
     const cY=j===0?.34:(j%3-1)*.26-.16;
     const factor=.48+(j%4)*.047;
     for(let k=0;k<crown.count;k++){
       const px=crown.getX(k),py=crown.getY(k),pz=crown.getZ(k);
       const h=cY+(j===0?.72:.62)*py;
       const lum=.56+.42*(h+.5)+.11*Math.cos(j)+.14*Math.sin(Math.floor(k/3)*5+j);
       col.setRGB(lum,lum,lum*.93);
       vertex((dx+factor*px)*width,y+h*height,(dz+factor*pz)*width,col);
     }
   }
   shape.dispose();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo;
 }
 function packTrees(g){
   g.updateMatrixWorld(true);
   const groups=new Map();
   g.traverse(o=>{if(o.isMesh){
     const key=o.geometry.uuid;
     if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);
   }});
   const out=new T.Group(),small=innerWidth<800;
   const palette=['#456a3b','#52723e','#4c764a','#436942','#567540','#3d6144'];
   const mat=new T.MeshStandardMaterial({roughness:1,flatShading:true,vertexColors:true,side:T.DoubleSide});
   for(const [kind,width,y,height] of [['shrub',.56,.48,.5],['poplar',.21,.59,.434],['broadleaf',.4,.61,.425]]){
     const geom=distantTree(kind,width,y,height);
     const far=new T.InstancedMesh(geom,mat,g.children.length);
     far.name='Far_'+kind;far.frustumCulled=false;far.count=0;farSets.set(kind,far);out.add(far);
   }
   let index=0;
   for(const list of groups.values()){
     const first=list[0],mesh=new T.InstancedMesh(first.geometry,first.material,list.length);
     mesh.name='Near_'+index;mesh.frustumCulled=false;out.add(mesh);
     const kind=first.userData.kind,far=farSets.get(kind);
     const tint=new T.Color(palette[index++%palette.length]);
     detailSets.push({list,mesh,far,tint,range:small?230:485});
   }
   updateCrowns();return out;
 }
 function updateCrowns(){
   camera.getWorldDirection(look);
   if(lastCamera.distanceToSquared(camera.position)<16&&lastLook.dot(look)>.998)return;
   lastCamera.copy(camera.position);lastLook.copy(look);
   const priorities=[];
   for(const {list,range} of detailSets)for(const obj of list){
     const dst=relative.subVectors(obj.position,camera.position).length();
     const projected=obj.scale.y*innerHeight/Math.max(1,dst);
     const forward=relative.dot(look)/Math.max(1,dst);
     obj.detailPriority=(dst<range&&forward>.45&&projected>6)?projected*forward:0;
     if(obj.detailPriority>0)priorities.push(obj);
   }
   const detailed=new Set(priorities.sort((a,b)=>b.detailPriority-a.detailPriority).slice(0,innerWidth<800?205:540));
   for(const f of farSets.values())f.count=0;
   for(const {list,mesh,far,tint} of detailSets){
     mesh.count=0;
     for(const obj of list){
       if(detailed.has(obj))mesh.setMatrixAt(mesh.count++,obj.matrixWorld);
       else{far.setColorAt(far.count,tint);far.setMatrixAt(far.count++,obj.matrixWorld)}
     }
     mesh.instanceMatrix.needsUpdate=true;mesh.visible=mesh.count>0;
   }
   for(const f of farSets.values()){
     f.instanceMatrix.needsUpdate=true;if(f.instanceColor)f.instanceColor.needsUpdate=true;f.visible=f.count>0;
   }
 }
 async function load(){
   const masks=await new T.TextureLoader().loadAsync('./pilot/whole-light.png?rev=3');
   masks.flipY=false;masks.anisotropy=4;
   const oc=texture(masks);
   const lit=min(min(mix(float(1),oc.r,flagHouse),mix(float(1),oc.g,flagTree)),mix(float(1),oc.b,flagBridge));
   const gain=lit.div(min(min(oc.r,oc.g),oc.b).max(.25));
   const staged=await Promise.all(['site','field','road','house','tree'].map(async key=>{
     let g=(await loader.loadAsync('./pilot/whole-'+key+'.glb?rev=3')).scene;
     if(key==='tree')g=packTrees(g);
     const cache=new Map();
     g.traverse(o=>{if(!o.isMesh)return;
       const mat=o.material;
       if(mat.map&&key!=='house'){
          if(!cache.has(mat)){
            mat.map.anisotropy=4;
            const m=new T.MeshStandardNodeMaterial({roughness:.94,side:T.DoubleSide});
            // Balance sunlit terrain with the L17 and LS field references. Keep
            // engineering materials, buildings and the river independent.
            const balance=key==='road'?vec3(.9,.91,.95):vec3(.9,.81,1.075);
            m.colorNode=texture(mat.map).rgb.mul(gain).mul(balance);m.name=mat.name;cache.set(mat,m);
          }
          o.material=cache.get(mat);
       }
     });return [key,g];
   }));
   for(const [key,g] of staged){parts[key]=g;root.add(g)}
   loaded=true;sync();if(active==='village')info.textContent=def;
 }
 function setPhoto(){
    const el=$('obliqueShow');
    if(!el)return;
    // The streaming module adds its checkbox before it finishes opening the tileset.
    // Keep the user's last choice, then apply it to the module when ready.
    el.checked=active==='photo';
    if(oblique()?.tiles&&oblique().enabled!==el.checked)el.dispatchEvent(new Event('change'));
 }
 function show(mode){
    enter3D();
    const unavailable=mode==='photo'&&window.obliqueReady&&!oblique()?.tiles;
    if(unavailable)mode='village';
    active=mode;unpick();
    setPhoto();
    terrain.setMode(terrain.mode);sync();
    if(mode==='village'){
      info.textContent=loaded?def:'正在读取全域地形、民居、路网和植被…';
      if(unavailable)info.textContent='倾斜摄影暂不可用，已切回全域三维仿真重建。';
      loading??=load().catch(e=>{loading=null;console.error(e);if(active==='village'){show('survey');info.textContent='仿真模型加载失败，可点“全域三维仿真重建”重试。'}});
    }else info.textContent=mode==='photo'?'当前显示倾斜摄影，缺测区以仿真地表衔接。可在上方切回相同视角。':mode==='ground'?'仅查看测绘地形试件。':'当前显示测绘地形。';
 }
 $('showSource').onclick=()=>show('photo');
 $('showVillage').onclick=()=>{show('village')};
 section.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{if(active==='ground'||active==='survey')show('village');locate(btn.dataset.view)});
 section.querySelectorAll('input').forEach(el=>el.onchange=()=>{unpick();info.textContent=def;sync()});
 const ray=new T.Raycaster();let down;
 const canvas=renderer.domElement;
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
 canvas.addEventListener('pointerup',e=>{
    if(!root.visible||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5||$('measure').classList.contains('active'))return;
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
    const targets=['house','field','road','site'].map(key=>parts[key]).filter(g=>g.visible);
    const hit=ray.intersectObjects(targets,true)[0];unpick();info.textContent=def;
    if(!hit||hit.object.userData.layer==='Site')return;
    const mesh=hit.object,u=mesh.userData,b=new T.Box3().setFromObject(mesh),sz=b.getSize(new T.Vector3());
    const overlay=mesh.material.clone();overlay.emissive.set('#a65d13');overlay.emissiveIntensity=1;
    picked={mesh,original:mesh.material,tint:overlay};mesh.material=overlay;
    if(u.layer==='House'){
      info.textContent='房屋 '+u.feature.split('_')[1]+' · '+({flat:'平屋顶',shed:'坡顶棚屋',gable:'双坡屋顶'}[u.kind]||'')+' · 估算面宽 '+u.w.toFixed(1)+' m，进深 '+u.d.toFixed(1)+' m，檐高 '+u.height.toFixed(1)+' m';
    }else if(u.layer==='Field'){
      info.textContent='农田 '+u.feature.slice(6)+' · 估算投影面积 '+u.area.toFixed(0)+' m²';
    }else info.textContent=(u.width_est?'道路 ':'院坪 ')+u.feature.split('_')[1]+(u.width_est?' · 估算路宽 '+u.width_est.toFixed(2)+' m':' · 约 '+sz.x.toFixed(1)+' × '+sz.z.toFixed(1)+' m');
 });
 const groundReady=setupSource(settings);
 const box=$('groundPilotShow');
 section.after(box.parentElement);
 const selectGround=()=>show(box.checked?'ground':'survey');
 box.onchange=selectGround;
 // Native input changes bubble after the streaming module updates its enabled flag.
 // Our own non-bubbling sync events never trigger a second scene selection.
 $('menu').addEventListener('change',e=>{
   if(e.target.id==='obliqueShow')show(e.target.checked?'photo':'village');
   else if(['terrainMode','water','survey'].includes(e.target.id))syncVisibility();
 });
 queueMicrotask(()=>locate(Object.hasOwn(presets,next)?next:'whole'));
 show(new URLSearchParams(location.search).get('scene')==='photo'?'photo':'village');
 source=await groundReady;
 box.onchange=selectGround;
 syncVisibility();
 let hooked=false;
 const enclosed=['顶板束','腹板束','底板束','引桥钢束','引桥正弯矩束','引桥负弯矩束'];
 function skipEnclosedSteel(){
   const b=window.bridge;if(!b)return;
   // Keep the engineering object model and checkbox states intact. Suppress internal tubes
   // only while both decks are completely opaque, intact and distant.
   const solid=b.mode!=='wire',occluded=(root.visible||active==='photo'&&terrain.mode==='3d')&&solid&&b.hiddenUnits.size===0&&
     !$('xray').classList.contains('active')&&camera.position.distanceTo(controls.target)>90&&
     ['主桥箱梁','引桥箱梁','调平层','桥面铺装','引桥湿接头'].every(k=>b.cats.get(k)?.solid.visible);
   for(const key of enclosed){
     const c=b.cats.get(key);
     if(c)c.solid.visible=!occluded&&solid&&c.visible&&!c.detailEmpty;
   }
 }
 return {...source,update(){
   if(!hooked)setPhoto();
   if(!hooked&&window.obliqueReady){
      hooked=true;
      // Late tiles reapply the survey mask even after the photo layer is disabled.
      // Resolve visibility after that callback, before the next render or reflection.
      oblique()?.tiles?.addEventListener('load-model',syncVisibility);
      if(active==='photo'&&!oblique()?.tiles)show('photo');
      for(const name of ['桥面铺装','路基路面','白色标线']){
        const m=window.bridge?.cats.get(name)?.solid.material;
        if(m){m.polygonOffset=false;m.needsUpdate=true}
      }
   }
   syncVisibility();
   if(root.visible&&parts.tree?.visible)updateCrowns();
   if(root.visible){
      const near=Math.max(.05,camera.position.distanceTo(controls.target)/1500);
      if(Math.abs(camera.near-near)>near*.15){camera.near=near;camera.updateProjectionMatrix()}
   }
   skipEnclosedSteel();
 }};
}
