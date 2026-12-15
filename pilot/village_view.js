import * as T from 'three';
import { float, texture, uniform, mix, min } from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {setupGroundPilot as setupSource} from './pilot_view.js?v=banks1';
const $=id=>document.getElementById(id);
const next=new URLSearchParams(location.search).get('view');
const presets={
 village:[[-181,3.8,123],[-51,107,126]],
 homes:[[-194,7,117],[-17,20,39]],
 court:[[-127,6,144],[39,31,32]],
 blue:[[-264,6,114],[-22,15,38]],
 lane:[[-185,5,213],[-15,26,-51]],
 field:[[-151,4,65],[39,44,59]]
};
export async function setupGroundPilot(settings){
 const {scene,terrain,camera,controls,renderer,oblique}=settings;
 const launch=Object.hasOwn(presets,next);
 const section=document.createElement('section');section.id='villagePanel';
 section.innerHTML='<style>#villagePanel{margin:14px 0;color:#264444}#villagePanel button{padding:5px 9px;font-size:13px}#villagePanel .pick{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#eff5f1;border-radius:8px;padding:6px 8px;margin:10px 0;font-size:13px}#villagePanel [hidden]{display:none}#villagePanel .buttons{margin-top:7px}#villagePanel small{display:block;line-height:1.55}#villagePanel input{vertical-align:-1px}#villagePanel b{font-size:15px}#villagePanel #villageInfo{border-left:3px solid #508576;padding-left:8px;margin:8px 0;font-size:12px}#villagePanel .pair{display:flex;gap:6px;margin:8px 0}#villagePanel .pair button{flex:1}#villagePanel .active{background:#176e66;color:white;border-color:#176e66}@media(max-width:650px){#menu{max-height:50vh!important}#villagePanel{margin:7px 0}}</style>'+
 '<b>村庄样区</b>　<small style="display:inline">300 × 300 m</small>'+
 '<div class="pair"><button id="showVillage">分层重建</button><button id="showSource">原始实景</button></div>'+
 '<div id="villageOptions"><div class="pick">'+[['house','房屋与棚体'],['field','农田'],['road','道路与院坪'],['tree','树木与灌木']].map(([id,name])=>'<label><input type="checkbox" id="v-'+id+'" checked>'+name+'</label>').join('')+
 '</div><label style="font-size:12px"><input type="checkbox" id="v-shade" checked>烘焙阴影</label></div>'+
 '<div class="buttons">'+Object.entries({village:'样区全景',homes:'连排民房',court:'长楼院落',blue:'蓝顶棚屋',lane:'路口民房',field:'田间道路'}).map(([k,n])=>'<button data-view="'+k+'">'+n+'</button>').join('')+'</div>'+
 '<div id="villageInfo" role="status">切换图层可在同一视角比较实景。</div><small>按实景描绘轮廓，屋高、门窗和作物为估算。桥梁和河面沿用工程模型。</small>';
 $('menu').querySelector('.rule').before(section);
 const root=new T.Group();root.name='叮当河 · 村庄重建样区';root.visible=false;scene.add(root);
 let active=launch?'village':'photo',loaded=false,loading=null,source;
 const parts={},loader=new GLTFLoader(), info=$('villageInfo'),flagHouse=uniform(1),flagTree=uniform(1);
 let picked=null;
 const hub={root,parts,get mode(){return active},get loaded(){return loaded},get picked(){return picked},locate,show};
 window.village=hub;
 function locate(id){
    if($('detailExit')&&!$('detailExit').hidden)$('detailExit').click();
    if(terrain.mode!=='3d'){$('terrainMode').value='3d';$('terrainMode').dispatchEvent(new Event('change'))}
    const [p,d]=presets[id],w=Math.max(1,1.33/camera.aspect);
    controls.target.set(...p);
    if(innerWidth>=950){
      const shift=id==='village'?15:id==='field'?8:5;
      controls.target.x-=Math.sign(d[2])*shift;
    }
    camera.position.copy(controls.target).addScaledVector(new T.Vector3(...d),w);
    camera.near=.05;camera.updateProjectionMatrix();controls.update();
    section.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
 }
 const def='点击房屋、田块或路段，可查看该单体的编号和估算尺寸。';
 function unpick(){
   if(picked){picked.mesh.material=picked.original;picked.tint.dispose();picked=null}
 }
 function sync(){
   const on=active==='village';
   root.visible=on&&loaded&&terrain.mode==='3d';
   $('villageOptions').hidden=!on;
   $('showVillage').classList.toggle('active',on);
   $('showSource').classList.toggle('active',active==='photo');
   if(root.visible)terrain.land.visible=false;
   for(const k of ['house','field','road','tree'])if(parts[k])parts[k].visible=$('v-'+k).checked;
   flagHouse.value=Number($('v-house').checked&&$('v-shade').checked);
   flagTree.value=Number($('v-tree').checked&&$('v-shade').checked);
 }
 function packTrees(g){
   g.updateMatrixWorld(true);
   const groups=new Map();
   g.traverse(o=>{if(o.isMesh){const key=o.geometry.uuid;
     if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o)}});
   const out=new T.Group();
   for(const list of groups.values()){
     const first=list[0],mesh=new T.InstancedMesh(first.geometry,first.material,list.length);
     list.forEach((o,i)=>mesh.setMatrixAt(i,o.matrixWorld));mesh.computeBoundingSphere();out.add(mesh);
   }
   return out;
 }
 async function load(){
   const masks=await new T.TextureLoader().loadAsync('./pilot/village-light.png');
   masks.flipY=false;masks.anisotropy=4;
   const oc=texture(masks);
   const gain=min(mix(float(1),oc.r,flagHouse),mix(float(1),oc.g,flagTree)).div(oc.b.max(.25));
   const staged=await Promise.all(['site','context','field','road','house','tree'].map(async key=>{
     let g=(await loader.loadAsync('./pilot/village-'+key+'.glb')).scene;
     if(key==='tree')g=packTrees(g);
     const cache=new Map();
     g.traverse(o=>{if(!o.isMesh)return;
       const mat=o.material;
       if(mat.map&&key!=='house'){
          if(!cache.has(mat)){
            mat.map.anisotropy=4;
            const m=new T.MeshStandardNodeMaterial({roughness:.94,side:T.DoubleSide});
            m.colorNode=texture(mat.map).rgb.mul(gain);m.name=mat.name;cache.set(mat,m);
          }
          o.material=cache.get(mat);
       }
     });return [key,g];
   }));
   for(const [key,g] of staged){parts[key]=g;root.add(g)}
   loaded=true;sync();if(active==='village')info.textContent=def;
 }
 function setPhoto(enabled){
    if(!window.obliqueReady)return;
    const el=$('obliqueShow');
    if(el&&oblique().enabled!==enabled&&oblique().tiles){el.checked=enabled;el.dispatchEvent(new Event('change'))}
 }
 function show(mode){
    active=mode;unpick();
    if(source&&mode!=='ground'&&$('groundPilotShow').checked)$('groundPilotShow').click();
    setPhoto(mode==='photo');
    terrain.setMode(terrain.mode);sync();
    if(mode==='village'){
      info.textContent=loaded?def:'正在读取村庄分层模型…';
      loading??=load().catch(e=>{loading=null;console.error(e);if(active==='village'){show('survey');info.textContent='样区加载失败，可点“分层重建”重试。'}});
    }else info.textContent=mode==='photo'?'当前显示原始倾斜摄影。可切回同一视角的重建模型。':mode==='ground'?'仅查看测绘地形试件。':'当前显示测绘地形。';
 }
 $('showSource').onclick=()=>show('photo');
 $('showVillage').onclick=()=>{if(!loaded)locate('village');show('village')};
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
      info.textContent='农田 '+u.feature.split('_')[1]+' · 估算投影面积 '+u.area.toFixed(0)+' m²';
    }else info.textContent=(u.width_est?'道路 ':'院坪 ')+u.feature.split('_')[1]+(u.width_est?' · 估算路宽 '+u.width_est.toFixed(2)+' m':' · 约 '+sz.x.toFixed(1)+' × '+sz.z.toFixed(1)+' m');
 });
 if(launch){queueMicrotask(()=>locate(next));show('village')}else sync();
 source=await setupSource(settings);
 const box=$('groundPilotShow');
 section.after(box.parentElement);
 box.addEventListener('change',()=>{if(box.checked)show('ground');else if(active==='ground')show('survey')});
 let hooked=false;
 return {...source,update(){
   if(!hooked&&window.obliqueReady){
      hooked=true;setPhoto(active==='photo');
      $('obliqueShow')?.addEventListener('change',e=>{if(e.target.checked&&active!=='photo')show('photo');else if(!e.target.checked&&active==='photo'&&!box.checked)show('survey')});
   }
   source.update();
   root.visible=active==='village'&&loaded&&terrain.mode==='3d';
   if(root.visible)terrain.land.visible=false;
 }};
}
