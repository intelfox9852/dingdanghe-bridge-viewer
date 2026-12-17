import {plant} from './greenery.js?v=day1';
import {finishSites} from './building_finish.js?v=house1';
import * as T from 'three';
import { float, texture, uniform, mix, min, vec3 } from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {setupGroundPilot as setupSource} from './pilot_view.js?v=banks1';
const $=id=>document.getElementById(id);
const next=new URLSearchParams(location.search).get('view')||'whole';
const presets={
 horizon:[[474.4,79.3,154.96],[105.6,18.7,29.04]],
 slope:[[-777,5.65,5],[-61,33,64]],
 eastbank:[[778,5.65,57],[64,34,-63]],
 facade:[[-191.4,7.3,120],[-12,5.6,23.4]],
 vista:[[468,13.5,57],[131,25,74]],
 drive:[[-667,11.45,6.25],[-46,.51,.21]],
 approach:[[-762,8.1,9.5],[-42,1.92,.48]],
 factory:[[-116,8,267],[-42,23,21]],
 bank:[[484,4,-58],[11,3.8,39]],
 stream:[[516,7,40],[11,-1,132]],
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
 '<div class="buttons" id="wholeViews">'+Object.entries({whole:'全域鸟瞰',vista:'斜望主桥',approach:'路基护栏',slope:'西端边坡',eastbank:'东端边坡',facade:'民房立面',drive:'桥面行车',factory:'厂区近景',bank:'岸边植被',stream:'水上望桥',belt:'沿线村庄',river:'主桥河道',west:'西侧农田',east:'东侧农田',village:'村庄近景',south:'南侧院落',north:'北侧民居',orchards:'堤岸林带',homes:'连排民房',field:'田间道路',corridor:'顺桥远眺',horizon:'低空顺桥',infill:'补建农田',region:'卫片全景'}).map(([k,n])=>'<button data-view="'+k+'">'+n+'</button>').join('')+'</div>'+
 '<div id="villageInfo" role="status">切换图层可在同一视角比较实景。</div><small>建筑和田界按影像判读，缺测区参考卫片补建。3,275 株乔木、道路附属设施及建筑细节为仿真示意。</small>';
 $('menu').querySelector('.rule').before(section);
 const root=new T.Group();root.name='叮当河 · 全域仿真';root.visible=false;scene.add(root);
 let active='village',loaded=false,loading=null,source;
 const parts={},loader=new GLTFLoader(), info=$('villageInfo'),flagHouse=uniform(1),flagTree=uniform(1),flagBridge=uniform(1);
 let picked=null,updateCrowns=()=>{};const live=uniform(0);
 const hub={root,parts,live,get mode(){return active},get loaded(){return loaded},get picked(){return picked},locate,show};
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
    }else if(['slope','eastbank','facade','approach','drive','stream','bank','factory','vista','horizon'].includes(id)){w=1;}else if(menuWidth){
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
   if(hub.buildings){
     hub.buildings.visible=$('v-house').checked;
     hub.buildings.getObjectByName('厂区硬化坪').visible=$('v-road').checked;
   }
   flagBridge.value=Number($('v-shade').checked);
   flagHouse.value=Number($('v-house').checked&&$('v-shade').checked);
   flagTree.value=Number($('v-tree').checked&&$('v-shade').checked);
 }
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
 async function load(){
   const masks=await new T.TextureLoader().loadAsync('./pilot/whole-light.png?rev=3');
   masks.flipY=false;masks.anisotropy=4;
   const oc=texture(masks);
   const lit=min(min(mix(float(1),oc.r,flagHouse),mix(float(1),oc.g,flagTree)),mix(float(1),oc.b,flagBridge));
   const gain=mix(lit,float(1),live).div(min(min(oc.r,oc.g),oc.b).max(.25));
   const planting=fetch('./pilot/landscape.json?v=house1').then(r=>r.json())
   const staged=await Promise.all(['site','field','road','house'].map(async key=>{
     let g=(await loader.loadAsync('./pilot/whole-'+key+'.glb?rev=3')).scene;

     const cache=new Map();
     g.traverse(o=>{if(!o.isMesh)return;
       o.receiveShadow=true;const mat=o.material;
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
   const data=await planting,plants=plant(data,camera,distantTree);
   // Reduce only the raised crop ridges at the road edge. The survey mesh is unchanged.
   for(const [name,patch] of Object.entries(data.cropEnds||{})){
     const geo=parts.field.getObjectByName(name)?.geometry,p=geo?.attributes.position;
     if(!p||p.count!==patch.count)continue;
     for(let j=0;j<patch.vertices.length;j+=2)p.setY(patch.vertices[j],patch.vertices[j+1]);
     p.needsUpdate=true;geo.computeVertexNormals();
   }
   parts.tree=plants.out;root.add(parts.tree);updateCrowns=plants.update;
   const buildings=finishSites(parts,data,gain);root.add(buildings);hub.buildings=buildings;
   buildings.updateFacades(camera);
   $('v-tree').parentElement.lastChild.textContent='乔木与草灌';
   $('v-tree').parentElement.title=data.trees.length.toLocaleString('zh-CN')+' 株乔木，另含低灌木、草丛和岸边植物';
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
    }else info.textContent=mode==='photo'?'桥梁沿用仿真材质和模拟日照，周边保留实景纹理。可在上方切回相同视角。':mode==='ground'?'仅查看测绘地形试件。':'当前显示测绘地形。';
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
 // The orbit radius can be short even when the camera is far outside the bridge.
 // Keep internal steel visible within the beam envelope and whenever a layer opens it up.
 let deckBoxes
 function nearBeam(b){
    deckBoxes??=b.cats.get('桥面铺装').list.map(m=>{
       const box=b.unitBounds([m]).expandByScalar(.38)
       box.min.y-=7.5
       return box
    })
    return deckBoxes.some(box=>box.containsPoint(camera.position))
 }
 function skipEnclosedSteel(){
   const b=window.bridge;if(!b)return;
   // Keep the engineering object model and checkbox states intact. Suppress internal tubes
   // only outside completely opaque, intact decks.
   const solid=b.mode!=='wire',occluded=(root.visible||active==='photo'&&terrain.mode==='3d')&&solid&&b.hiddenUnits.size===0&&
     !$('xray').classList.contains('active')&&(camera.position.distanceTo(controls.target)>90||!nearBeam(b))&&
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
   if(root.visible&&hub.buildings?.visible)hub.buildings.updateFacades(camera);
   if(terrain.mode==='3d'&&(active==='village'||active==='photo')){
      const near=Math.max(.05,camera.position.distanceTo(controls.target)/1500);
      if(Math.abs(camera.near-near)>near*.15){camera.near=near;camera.updateProjectionMatrix()}
   }
   skipEnclosedSteel();
 }};
}
