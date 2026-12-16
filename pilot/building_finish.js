import * as T from 'three'
import {houseMaterial,dressHouse} from './house_surfaces.js?v=house1'
import {architecturalDetails} from './facade_details.js?v=house1'
import {texture,positionWorld,vec2,vec3} from 'three/tsl'
import {boxBatch,maps} from './road_finish.js?v=day1'

export function finishSites(parts,data,gain){
  const detail=new T.Group()
  detail.name='建筑立面与厂房采光 · 仿真'
  const mullions=[],metal=[],glass=[],slats=[],signs=[],door=[],covers=[]
  const skin=houseMaterial()
  const architecture=architecturalDetails(detail)
  parts.house.updateMatrixWorld(true)
  parts.house.traverse(o=>{
    if(!o.isMesh)return
    const u=o.userData,{w,d,height:h}=u
    const house=dressHouse(o,skin)
    architecture.add(o,house)
    const spec=data.sheds[u.feature.split('_')[1]]
    if(!spec||w<8||d<4.8)return
    const [pitch,front]=spec
    function add(list,x,y,z,a,b,c,slope=0){
      const matrix=new T.Matrix4().makeRotationX(slope).scale(new T.Vector3(a,b,c))
      matrix.setPosition(x,y,z)
      list.push(matrix.premultiply(o.matrixWorld))
    }
    const count=Math.max(1,Math.floor(w/5.4)),span=Math.min(d*.305,2.7),width=Math.min(1.34,w/count*.27)
    for(const sign of [-1,1]){
      for(let i=0;i<count;i++){
        const x=w*((i+.5)/count-.5),slope=sign*Math.atan(pitch)
        const y=h+d*.247*pitch+.098,z=sign*d*.253
        // A raised frame and crossbars sit on the actual pitch of each ribbed roof.
        add(metal,x,y,z,width+.12,.065,span+.12,slope)
        add(glass,x,y+.048,z,width,.042,span,slope)
        for(const offset of [-.33,0,.33]){
          add(metal,x,y+.075-offset*span*Math.sin(slope),z+offset*span*Math.cos(slope),width+.025,.032,.044,slope)
        }
      }
    }
    if(h>6&&w>10){
      const panes=Math.min(12,Math.round(w/3.15))
      for(const sign of [-1,1])for(let j=0;j<panes;j++){
        const x=w*((j+.5)/panes-.5),y=h*.68+.53,z=sign*(d/2+.062)
        for(const k of [-1,1])add(mullions,x+w/8.5/panes*k,y,z,.048,1.02,.056)
        add(mullions,x,y+.16,z,w*.70/panes,.047,.055)
      }
    }
    if(w<12||h<3.1)return
    // Align roller shutters to the existing opening bays, leaving adjacent windows exposed.
    const bays=Math.min(7,Math.max(1,Math.round(w/3.35)))
    const entry=bays<6?Math.floor((bays-1)/2):1
    const side=-front,wide=Math.min(w/bays*.91,3.7),high=Math.min(h*.8,3.35)
    for(const j of (bays>=6?[entry,bays-2]:[entry])){
      const x=w*((j+.5)/bays-.5),z=side*(d/2+.044)
      add(door,x,high/2,z,wide,high,.06)
      for(let k=.17;k<high;k+=.162)add(slats,x,k,z+side*.035,wide,.021,.026)
      for(const s of [-1,1])add(metal,x+s*wide/2,high/2,z,.114,high,.135)
      add(covers,x,high+.08,z+side*.19,wide+.28,.16,.54)
      for(const s of [-1,1])add(signs,x+s*wide/2,.51,z+side*.085,.105,.78,.06)
    }
  })
  boxBatch(detail,'天窗框与门框',0xabb8be,.36,.38,metal)
  boxBatch(detail,'采光天窗',0x9ccddc,.19,.19,glass,{emissive:0x223239})
  boxBatch(detail,'卷帘门',0x8799a5,.32,.52,door)
  boxBatch(detail,'卷帘压筋',0x617480,.36,.42,slats)
  boxBatch(detail,'高窗格栅',0xd1d8d7,.17,.38,mullions)
  boxBatch(detail,'门楣',0x445564,.29,.48,covers)
  boxBatch(detail,'门侧警示',0xf6a537,.13,.5,signs)
  const concrete=maps(T,'concrete')
  const yard=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.91})
  yard.colorNode=texture(concrete.map,positionWorld.xz.div(vec2(10,18))).rgb.mul(gain)
  let yards=0
  parts.road.traverse(o=>{
    if(o.isMesh&&o.name.startsWith('Road_Y')){
      o.material=yard;yards++
    }
  })
  const base=new T.BufferGeometry()
  base.setAttribute('position',new T.Float32BufferAttribute(data.paving,3))
  base.computeVertexNormals()
  const top=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.91,flatShading:true})
  const uv=vec2(positionWorld.x.mul(.985).add(positionWorld.z.mul(.174)),positionWorld.z.mul(.985).sub(positionWorld.x.mul(.174)))
  top.colorNode=texture(concrete.map,uv.div(vec2(8,14))).rgb
  const apron=new T.Mesh(base,top)
  apron.name='厂区硬化坪';apron.receiveShadow=true
  detail.add(apron)
  const facades=architecture.build()
  detail.userData={yards,skylights:glass.length,gates:door.length,...facades.stats}
  detail.updateFacades=facades.update
  return detail
}
