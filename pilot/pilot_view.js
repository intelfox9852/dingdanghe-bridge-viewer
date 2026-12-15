import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export async function setupGroundPilot({scene,terrain,oblique}){
 const label=document.createElement('label');label.style.cssText='padding:8px;background:#edf5ee;border-radius:6px';label.textContent='仅看原测绘地形';
 const box=document.createElement('input');box.type='checkbox';box.id='groundPilotShow';label.prepend(box);document.getElementById('menu').prepend(label);
 const gltf=await new GLTFLoader().loadAsync('./pilot/survey-ground-preview.glb');
 const ground=gltf.scene;ground.visible=false;ground.name='Blender地形基础_非完整仿真场景';scene.add(ground);
 const activate=()=>{
  const photo=document.getElementById('obliqueShow');
  if(box.checked&&photo?.checked)photo.click();
  ground.visible=box.checked&&terrain.mode==='3d';
  terrain.setMode(terrain.mode);
  if(box.checked)terrain.land.visible=false;
 };
 box.onchange=activate;
 return {ground,update(){if(box.checked){terrain.land.visible=false;ground.visible=terrain.mode==='3d'}},isEnabled:()=>box.checked};
}
