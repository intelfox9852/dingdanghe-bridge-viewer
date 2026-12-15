import * as T from 'three';
import {createSatellite} from './satellite17.js?v=banks3';

const byId=k=>document.getElementById(k);
const tint='#172736';
export function addSurroundings({scene,terrain}){
 scene.background=new T.Color(tint);
 const bar=document.createElement('nav');bar.id='sceneBar';bar.setAttribute('aria-label','场景切换');
 const buttons=byId('villagePanel').querySelector('.pair');
 const source=byId('showSource'),simulation=byId('showVillage');
 source.title='对照原始倾斜摄影，保留当前视角';
 simulation.title='查看重建的房屋、农田、道路和植被，保留当前视角';
 bar.append(buttons);buttons.setAttribute('role','group');buttons.setAttribute('aria-label','三维场景');
 const sat=document.createElement('button');sat.id='contextToggle';sat.textContent='L17 卫片';
 sat.setAttribute('aria-label','显示周边 L17 卫片');sat.setAttribute('aria-pressed','true');
 sat.title='显示或隐藏模型外围的卫星影像';
 bar.append(sat);document.body.append(bar);
 const credit=document.createElement('a');credit.id='imageryCredit';credit.target='_blank';credit.rel='noopener';
 credit.href='https://jiangsu.tianditu.gov.cn/historyraster/rest/services/History/js_yxdt_2021/MapServer';
 credit.textContent='天地图·江苏 2021 影像  ·  L17';document.body.append(credit);
 const state={ring:null,enabled:true,fill:null,ready:false,failed:false};
 const loader=new T.TextureLoader();
 const root='./pilot/';
 function busy(button,value){
   if(button.getAttribute('aria-busy')!==String(value))button.setAttribute('aria-busy',String(value));
 }
 function update(){
   busy(source,window.village.mode==='photo'&&terrain.mode==='3d'&&!window.bridge?.oblique?.tiles?.visibleTiles?.size);
   busy(simulation,window.village.mode==='village'&&!window.village.loaded);
   const visible=state.enabled&&terrain.mode==='3d';
   if(sat.disabled!==(terrain.mode!=='3d'||state.failed))sat.disabled=terrain.mode!=='3d'||state.failed;
   if(state.ring){
     state.ring.visible=visible;
     state.satellite.update(window.bridge?.camera,window.village.mode);
   }
   const hide=!state.ready||!visible;
   if(credit.hidden!==hide)credit.hidden=hide;
   // The original masked material already excludes the active 3D tiles and river.
   const mat=terrain.land.material;
   window.bridge?.oblique?.joinBanks?.(state.fill,state.satellite?.outline,terrain.obliqueFallback.active);
   if(state.fill&&terrain.obliqueFallback.active&&mat.alphaMap){
      if(state.satellite&&mat.alphaMap!==state.satellite.coverage){
        mat.alphaMap=state.satellite.coverage;mat.needsUpdate=true;
      }
      if(mat.map!==state.fill){
        mat.map=state.fill;mat.color.set('#ffffff');mat.needsUpdate=true;
      }
   }
 }
 function display(enabled){state.enabled=enabled;sat.setAttribute('aria-pressed',String(enabled));update()}
 sat.onclick=()=>display(!state.enabled);
 byId('villagePanel').querySelector('[data-view="region"]').addEventListener('click',()=>display(true));
 state.update=update;window.siteContext=state;update();
 createSatellite(tint).then(satellite=>{
   state.satellite=satellite;state.ring=satellite.ring;
   scene.add(state.ring);state.ready=true;update();
 }).catch(e=>{sat.textContent='卫片未加载';state.failed=true;update();console.warn('周边卫片读取失败',e)});
 loader.loadAsync(root+'context17/fill.jpg?v=17d').then(t=>{
   t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;state.fill=t;update();
 }).catch(e=>console.warn('未能读取无覆盖区农田',e));
 return state;
}
