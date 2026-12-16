import * as T from 'three'
import {attribute,texture,vec2,vec3,positionWorld,mix} from 'three/tsl'
import {cloudNoise} from './road_finish.js?v=day1'

function random(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function grassMat(){
  const rng=random(5921),n=512
  const canvas=document.createElement('canvas');canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#6d7640';ctx.fillRect(0,0,n,n)
  const colors=['#516434','#677634','#788947','#425832','#485b31','#8d9858','#a8a564','#b4ac6b','#858656']
  for(let i=0;i<45000;i++){
    const x=rng()*n,y=rng()*n,w=.8+2.4*rng(),h=3+rng()*10,bend=rng()*12-6
    ctx.fillStyle=colors[Math.floor(rng()*colors.length)]
    for(const a of x<12?[x,x+n]:x>n-12?[x,x-n]:[x])for(const b of y<14?[y,y+n]:[y]){
      ctx.beginPath();ctx.moveTo(a-w,b);ctx.quadraticCurveTo(a-w,b-h*.42,a+bend,b-h)
      ctx.lineTo(a+w,b);ctx.fill()
    }
  }
  const blades=new T.CanvasTexture(canvas)
  blades.wrapS=blades.wrapT=T.RepeatWrapping;blades.anisotropy=4;blades.colorSpace=T.SRGBColorSpace
  const low=cloudNoise(),uv=attribute('bankUV','vec3')
  // Vary the scale and bearing of the turf so the noise grid is not visible down-slope.
  const warp=texture(low,uv.xy.div(vec2(27,23))).r.sub(.5)
  const v=uv.xy.add(vec2(warp.mul(.85),warp.mul(.52)))
  const patch=texture(low,vec2(v.x.mul(.84).add(v.y.mul(.54)),v.y.mul(.84).sub(v.x.mul(.54))).div(vec2(56,27))).r
  const grain=texture(low,vec2(v.x.mul(.95).sub(v.y.mul(.31)),v.y.mul(.95).add(v.x.mul(.31))).div(vec2(9.7,7.4))).r
  const run=texture(low,v.div(vec2(6.7,49))).r
  const cover=texture(blades,uv.xy.div(3.8)).rgb
  const shade=patch.mul(.36).add(grain.mul(.38)).add(run.mul(.11)).add(warp.add(.5).mul(.15))
  const margin=grain.sub(.52).mul(.085)
  const toe=uv.z.add(margin).smoothstep(.78,1)
  const top=uv.z.add(margin).smoothstep(.008,.065).oneMinus()
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.97,flatShading:true})
  const green=mix(vec3(.043,.107,.036),vec3(.212,.258,.085),shade.smoothstep(.16,.84))
  const soil=vec3(.288,.205,.112).mul(grain.mul(.69).add(.62))
  const turf=green.mul(cover.mul(2.9).add(.43)).mul(run.mul(.21).add(.89))
  const shoulder=top.mul(.8).add(toe.mul(.46)).add(shade.smoothstep(.66,.78).mul(.53)).clamp()
  mat.colorNode=mix(turf,soil,shoulder).mul(toe.mul(-.34).add(1))
  return mat
}

// Slope faces are consecutive surveyed strips, with 0,3 on the shoulder and 1,2 at the toe.
function slopeUV(mesh){
  const g=mesh.geometry
  if(g.attributes.bankUV)return
  const p=g.attributes.position,uv=new Float32Array(3*p.count)
  for(let i=0;i<p.count;i+=4){
    for(let k=0;k<4;k++){
      const j=i+k,outer=k===1||k===2
      const a=i+(k<2?0:3)
      const down=Math.hypot(p.getY(j)-p.getY(a),p.getZ(j)-p.getZ(a))
      uv[3*j]=p.getX(j);uv[3*j+1]=down;uv[3*j+2]=+outer
    }
  }
  g.setAttribute('bankUV',new T.BufferAttribute(uv,3))
}
function clumps(mesh,scene){
  const rng=random(336),blade=[],colors=[]
  for(let i=0;i<12;i++){
    const a=rng()*Math.PI*2,s=Math.sin(a),c=Math.cos(a),r=.13*rng(),h=.055+.132*rng()
    const x=c*r,z=s*r,w=.016
    blade.push(x+s*w,-.028,z-c*w,x-s*w,-.028,z+c*w,x+c*.066,h,z+s*.066)
    colors.push(.42,.51,.28,.53,.56,.26,1.38,1.28,.86)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(blade,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const groups=[]
  for(const {m} of mesh.userData.ranges){
    const p=m.v,instances=[],q=new T.Quaternion(),up=new T.Vector3(0,1,0)
    function v(i){return new T.Vector3(p[i],p[i+2],-p[i+1])}
    for(let j=0;j<p.length;j+=12){
      const a=v(j),b=v(j+3),c=v(j+6),d=v(j+9)
      const first=new T.Triangle(d,a,b).getNormal(new T.Vector3())
      const second=new T.Triangle(b,c,d).getNormal(new T.Vector3())
      for(let k=0;k<26;k++){
        const s=rng(),t=k<16?.054+.901*rng():.844+.134*rng()
        if(t<.84&&rng()<.36)continue
        // Use the same diagonal as the source face to keep each tuft on the bank.
        const loc=t+s<1?a.clone().multiplyScalar(1-s-t).addScaledVector(b,t).addScaledVector(d,s):
          c.clone().multiplyScalar(t+s-1).addScaledVector(d,1-t).addScaledVector(b,1-s)
        const scale=(.51+rng()*.44)*(t>.84?1.17:1)
        const matrix=new T.Matrix4().compose(loc,q.setFromAxisAngle(up,rng()*6.28),new T.Vector3(scale,scale,scale))
        // Shear each tuft's footprint into the triangle, keeping growth vertical.
        // Aligning only its centre leaves the downhill roots suspended above the grass.
        const n=t+s<1?first:second,e=matrix.elements
        if(Math.abs(n.y)>.001){
          e[1]=-(n.x*e[0]+n.z*e[2])/n.y
          e[9]=-(n.x*e[8]+n.z*e[10])/n.y
        }
        instances.push([matrix,new T.Color([0x7b8c3d,0x758345,0x68773e,0xa69c55][Math.floor(rng()*4)])])
      }
    }
    const reeds=new T.InstancedMesh(g,mat,instances.length)
    instances.forEach(([m,c],j)=>{reeds.setMatrixAt(j,m);reeds.setColorAt(j,c)})
    reeds.name=m.unit+' · 坡面短草';reeds.receiveShadow=true;reeds.computeBoundingSphere()
    groups.push({reeds,unit:m.unit});scene.add(reeds)
  }
  return groups
}

export function greenBanks(scene,cats,camera){
  const slopes=cats.get('路基边坡').solid,fill=cats.get('路基填土').solid
  const original=slopes.material,originalFill=fill.material,vegetated=grassMat()
  const cover=clumps(slopes,scene)
  const gravel=new T.MeshStandardNodeMaterial({side:T.DoubleSide,flatShading:true,roughness:.96})
  const noise=cloudNoise()
  const xy=vec2(positionWorld.x,positionWorld.z.add(positionWorld.y))
  const grain=texture(noise,xy.mul(.87)).r.mul(.62).add(texture(noise,xy.mul(.09)).r.mul(.38))
  gravel.colorNode=mix(vec3(.133,.105,.064),vec3(.401,.32,.22),grain)
  return sim=>{
    if(sim)slopeUV(slopes)
    slopes.material=sim?vegetated:original
    fill.material=sim?gravel:originalFill
    const plants=sim&&slopes.visible&&document.getElementById('v-tree')?.checked!==false
    for(const {reeds,unit} of cover){
      reeds.visible=plants&&slopes.userData.ranges.some(r=>r.m.unit===unit)&&reeds.boundingSphere.distanceToPoint(camera.position)<125
    }
  }
}
