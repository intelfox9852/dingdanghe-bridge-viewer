import {greenBanks} from './embankment.js?v=house1'
import * as T from 'three'
import {uniform,texture,vec2,vec3,positionWorld,cameraPosition,normalize,mix,dot,color,sin} from 'three/tsl'
import {cloudNoise,roadFinish} from './road_finish.js?v=day1'

const el=id=>document.getElementById(id)
const coarse=matchMedia('(pointer:coarse)').matches||innerWidth<800
function atmosphere(scene,terrain,fog){
  const mesh=scene.getObjectByName('Water reflection sky')
  const base=mesh.material,m=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
  const direction=normalize(positionWorld.sub(cameraPosition))
  const sun=uniform(new T.Vector3()),drift=uniform(0),warm=uniform(0),clock=uniform(0)
  // The distant satellite tiles terminate on this same horizon in linear RGB.
  const haze=uniform(fog.color)
  const zenith=mix(color(0x2968a5),color(0x526794),warm)
  const altitude=direction.y.max(0)
  const uv=direction.xz.div(altitude.add(.16)).mul(.135).add(vec2(drift,drift.mul(.32)))
  const noise=cloudNoise()
  const density=texture(noise,uv).r.mul(.79).add(texture(noise,uv.mul(2.83).sub(drift)).r.mul(.21))
  const rim=texture(noise,uv.add(sun.xz.mul(.008))).r.sub(density)
  const clouds=density.smoothstep(.454,.72).mul(altitude.smoothstep(.005,.135)).mul(.93)
  const cloudColor=mix(vec3(.96,.98,1),vec3(1,.75,.56),warm).mul(rim.mul(.83).add(.91).clamp(.63,1.1))
  const cone=dot(direction,sun).max(0)
  const halo=cone.pow(13).mul(.22).add(cone.pow(250).mul(.68)).add(cone.pow(7400).mul(5))
  const sky=mix(haze,zenith,altitude.pow(.54))
  const day=mix(sky,cloudColor,clouds).add(vec3(1,.85,.59).mul(halo).mul(altitude.smoothstep(0,.045)))
  m.colorNode=mix(color(0x172736),day,direction.y.smoothstep(-.24,-.09))
  // Reuse the original planar reflection, shoreline, 1.77 m datum and animated normals.
  const water=terrain.waterEffect.material
  const enabled=uniform(0)
  const p=positionWorld.xz
  const a=sin(p.x.mul(4.1).add(p.y.mul(3.7)).add(clock.mul(1.42)))
  const b=sin(p.x.mul(7.5).sub(p.y.mul(5.8)).sub(clock.mul(2.35)))
  const normal=normalize(vec3(a.mul(.041),1,b.mul(.047)))
  const eye=normalize(cameraPosition.sub(positionWorld))
  const glint=dot(normal,normalize(eye.add(sun))).max(0).pow(260).mul(eye.y.smoothstep(0,.09)).mul(enabled)
  // Short ripples on the near water break up reflected silhouettes without tinting the banks.
  const wind=texture(noise,p.mul(vec2(.062,.183)).add(vec2(clock.mul(.011),clock.mul(.024)))).r.sub(.5)
  const ripple=wind.mul(.117).add(a.mul(b).mul(.013)).mul(eye.y.smoothstep(0,.068)).mul(enabled)
    .mul(positionWorld.y.smoothstep(1.75,1.77)).mul(cameraPosition.sub(positionWorld).length().smoothstep(15,135).oneMinus())
  water.colorNode=water.colorNode.mul(ripple.add(1)).add(vec3(.83,.66,.39).mul(glint))

  return (active,dir,t,low)=>{
    if(active){
      mesh.material=m;mesh.layers.enable(0);sun.value.copy(dir)
      warm.value=low;drift.value=t*.00145
      if(terrain.water.visible&&terrain.water.material===water)clock.value=t
    }else{
      mesh.layers.disable(0);mesh.material=base
    }
    enabled.value=+active

  }
}

export function setupDaylight({scene,light,renderer,camera,controls,cats,terrain}){
  const controlsPanel=document.createElement('div')
  controlsPanel.id='sunOptions'
  controlsPanel.innerHTML=`<style>
  #menu #villagePanel #wholeViews{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
  #menu #villagePanel #wholeViews button{padding:6px 2px;margin:0}
  #sunOptions{border-block:1px solid #365164;padding:9px 0;margin:9px 0;font-size:13px}
  #sunOptions .sunLine{display:flex;align-items:center;gap:9px}
  #sunOptions label{margin:0!important;white-space:nowrap}
  #sunTime{accent-color:#73dacc;width:100%;margin:8px 0}
  #sunStamp{color:#ffcf86;font-variant-numeric:tabular-nums;margin-right:auto}
  #sunOptions #sunPlay{padding:4px 10px}#shadeHint{margin-left:auto;font-size:11px}
  </style><div class="sunLine"><label for="sunTime">模拟日照</label><output id="sunStamp">15:30</output>
  <button id="sunPlay" aria-pressed="false">播放</button></div>
  <input id="sunTime" type="range" min="390" max="1050" step="1" value="930" aria-label="模拟时刻">
  <div class="sunLine"><label><input id="liveSun" type="checkbox" checked>近景实时阴影</label><small id="shadeHint"></small></div>`
  // Both 3D surroundings share the engineering bridge and its sun controls.
  el('villageOptions').after(controlsPanel)
  const slider=el('sunTime'),live=el('liveSun'),play=el('sunPlay')
  let minute=930,playing=false,last=performance.now(),changed=true
  function animate(on){
    playing=on;play.textContent=on?'暂停':'播放';play.setAttribute('aria-pressed',String(on))
  }
  play.onclick=()=>{if(minute>=1050)minute=390;animate(!playing)}
  slider.oninput=()=>{animate(false);minute=+slider.value;changed=true}
  el('menu').addEventListener('change',()=>{changed=true})
  const fog=new T.Fog(0xb7d4e6,155,1280)
  const banks=greenBanks(scene,cats,camera),decor=roadFinish(scene,cats),sky=atmosphere(scene,terrain,fog)
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  const original=light.position.clone()
  const shadow=light.shadow,cam=shadow.camera
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  shadow.autoUpdate=false;shadow.mapSize.setScalar(coarse?1024:2048)
  shadow.bias=-.00012;shadow.normalBias=.035;shadow.radius=1.4
  shadow.intensity=.93
  scene.add(light.target)
  const cast=/箱梁|护栏|墩柱|盖梁|台帽|桥台|横梁|路基边坡|路基填土|路基路面|桥面铺装/
  for(const [name,c] of cats){
    c.solid.castShadow=cast.test(name)
    c.solid.receiveShadow=c.solid.castShadow||name==='白色标线'||name==='调平层'
  }
  const dir=new T.Vector3(),anchor=new T.Vector3(1e5,0,0)
  let previous=false,previousVillage=false,extent=0,shadowState=false,previousHidden=0,lastShadow=-1
  const stats={time:minute,updates:0,live:false}
  window.daylight=stats
  function update(now){
    const b=window.bridge,v=window.village
    const photo=v?.mode==='photo'
    const active=terrain.mode==='3d'&&(photo||v?.mode==='village')&&b?.mode!=='wire'
    if(controlsPanel.hidden===active)controlsPanel.hidden=!active
    // Shadow casters change when the reconstructed surroundings appear/disappear,
    // including when the first village load completes at a stationary camera.
    if(previousVillage!==v?.root.visible){previousVillage=v?.root.visible;changed=true}
    const xray=el('xray').classList.contains('active')
    banks(active&&!xray)
    decor(active&&!xray,!!b?.hiddenUnits.size)
    const dt=Math.min(.1,(now-last)*.001);last=now
    if(playing&&active){minute+=dt*8;if(minute>=1050){minute=1050;animate(false)}}
    if(!active&&previous){
      light.position.copy(original);light.target.position.set(0,0,0)
      light.intensity=2.3;light.color.set(0xffffff);hemi.intensity=2.1;hemi.color.set(0xffffff)
      light.castShadow=false;scene.fog=null;sky(false);shadowState=false
      v.live.value=0;stats.live=false
    }
    if(previous!==active)changed=true
    previous=active
    if(!active)return
    const hour=minute/60,theta=(hour-12)*Math.PI/12
    dir.set(-Math.sin(theta),.9*Math.cos(theta)+.045,.28+.15*Math.cos(theta)).normalize()
    const low=Math.max(0,Math.min(1,(.62-dir.y)/.49))
    const stamp=Math.round(minute)
    if(stats.time!==stamp||changed){
      slider.value=String(stamp)
      el('sunStamp').textContent=String(Math.floor(stamp/60)).padStart(2,0)+':'+String(stamp%60).padStart(2,0)
      stats.time=stamp
    }
    sky(true,dir,now*.001,low)
    hemi.color.setRGB(.88,.951,1);hemi.intensity=1.52-.37*low
    light.intensity=2.81-.62*low;light.color.setRGB(1,.944-low*.34,.858-low*.51)
    const distance=camera.position.distanceTo(controls.target)
    const nearby=distance<(coarse?225:395)
    scene.fog=distance<425?fog:null
    fog.near=100+distance*1.3;fog.far=1060+distance*3.6
    fog.color.setRGB(.49+.39*low,.67-.11*low,.79-.39*low)
    const enabled=live.checked&&nearby&&!xray
    const r=Math.max(52,Math.ceil(distance/16)*16*1.16)
    if(shadowState!==enabled||previousHidden!==b.hiddenUnits.size)changed=true
    previousHidden=b.hiddenUnits.size
    const hint=enabled?'近景实时投影':photo?'实景原有光影':(el('v-shade').checked?'烘焙阴影':'阴影已关')
    if(el('shadeHint').textContent!==hint)el('shadeHint').textContent=hint
    v.live.value=+(enabled&&!photo);shadowState=enabled;stats.live=enabled;light.castShadow=enabled
    if(!enabled||changed||anchor.distanceTo(controls.target)>r*.12||extent!==r||Math.abs(lastShadow-minute)>.75){
      anchor.copy(controls.target);extent=r
      light.target.position.copy(anchor)
      light.position.copy(anchor).addScaledVector(dir,Math.max(480,r*2.2))
      if(enabled){
        Object.assign(cam,{left:-r,right:r,bottom:-r,top:r,near:1,far:Math.max(1000,r*4)})
        cam.updateProjectionMatrix()
        shadow.needsUpdate=true;stats.updates++;lastShadow=minute
      }
      changed=false
    }
  }
  return {update}
}
