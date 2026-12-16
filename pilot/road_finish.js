import * as T from 'three';
// Procedural PBR maps adapted from the NLGS local viewer.
function seed(initial) {
  let n=initial
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
const clamp=v=>Math.min(255,Math.max(0,Math.round(v)))
const ease=x=>x*x*(3-2*x)
function layer(dst,N,nx,ny,weight,rnd){
  const grid=Float32Array.from({length:nx*ny},()=>rnd()*2-1)
  for(let j=0;j<N;j++){
    const y=j*ny/N, a=(y|0)*nx,b=(a+nx)%grid.length,v=ease(y%1)
    for(let i=0;i<N;i++){
      const x=i*nx/N,l=x|0,r=(l+1)%nx,u=ease(x-l)
      const top=grid[a+l]*(1-u)+grid[a+r]*u
      dst[j*N+i]+=weight*(top+(grid[b+l]*(1-u)+grid[b+r]*u-top)*v)
    }
  }
}
function texture(T,data,N,colour=false){
  const tex=new T.DataTexture(data,N,N,T.RGBAFormat)
  if(colour)tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter;tex.anisotropy=8;tex.needsUpdate=true
  return tex
}
// Generate aggregate and hairline cracks, then derive tangent-space normals
// from the same height samples. The surface roughness varies in the wheel paths.
// Share the expensive noise samples, but give each loaded section independent
// Three textures so unloading an adjacent tile cannot dispose live GPU handles.
const samples=new Map()
export function maps(T,type){
  if(!samples.has(type))samples.set(type,generate(type))
  const {N,albedo,normals,rgh}=samples.get(type)
  return {map:texture(T,albedo,N,true),normalMap:texture(T,normals,N),roughnessMap:texture(T,rgh,N)}
}
function generate(type){
  const concrete=type==='concrete',paint=type==='paint',N=concrete||paint?512:1024
  const rnd=seed(17421+N+(paint?2:0)),sz=N*N
  const albedo=new Uint8Array(4*sz),normals=new Uint8Array(4*sz),rgh=new Uint8Array(4*sz)
  const height=new Float32Array(sz),noise=new Float32Array(sz),dust=new Float32Array(sz)
  layer(noise,N,4,4,6,rnd)
  layer(noise,N,16,8,4,rnd)
  layer(noise,N,32,64,4,rnd)
  layer(noise,N,128,128,5,rnd)
  layer(dust,N,64,4,1,rnd)
  layer(dust,N,256,16,.65,rnd)
  // Measure outward from the inner white line on each carriageway.
  const tracks=new Float32Array(N),edge=new Float32Array(N)
  for(let x=0;x<N;x++){
    const offset=11.975*x/N-.4375
    if(!concrete&&!paint){
      const d=Math.min(...[1.875,5.625].map(c=>Math.abs(Math.abs(offset-c)-.89)))
      tracks[x]=Math.exp(-d*d/.145)
      edge[x]=Math.exp(-Math.pow((.5-Math.abs(x/N-.5))/.078,2))
    }
  }
  for(let y=0;y<N;y++){
    const drift=concrete||paint?0:Math.round(3*Math.sin(y*2*Math.PI/N))
    for(let x=0;x<N;x++){
      const i=y*N+x,p=i*4,pebble=(rnd()+rnd()+rnd()-1.5)
      const track=tracks[(x+N+drift)%N]
      let f=noise[i],rough
      if(paint){
        const loss=Math.max(0,Math.min(1,(pebble+f/20+(.5-Math.abs(x/N-.5)<.06?.35:0)-.47)*3))
        f=231+f*.82+pebble*24-loss*122
        rough=190+pebble*20; height[i]=.09*pebble-.36*loss
      }else if(concrete){
        const seam=(x%256<2||y%128<2)?35:0
        const hole=pebble< -1.23?32:0
        f=177+f*1.45+pebble*21+dust[i]*6-seam-hole
        rough=203+pebble*23; height[i]=.13*pebble-.023*seam-.014*hole
      }else{
        const spot=pebble>.84?33:pebble<-.86?-13:0
        f=76+f+pebble*32+spot+3*dust[i]-(16+dust[i]*5)*track+8*edge[x]
        rough=219-37*track+pebble*20; height[i]=.27*pebble+.003*spot
      }
      albedo[p]=clamp(f+(paint?5:concrete?4:-2))
      albedo[p+1]=clamp(f)
      albedo[p+2]=clamp(f+(paint?-20:concrete?-7:3))
      albedo[p+3]=255
      rgh[p]=rgh[p+1]=rgh[p+2]=clamp(rough);rgh[p+3]=255
    }
  }
  if(!paint&&!concrete){
    for(let a=0;a<18;a++){
      let x=rnd()*N,y=rnd()*N,angle=rnd()*Math.PI*2
      const n=10+rnd()*85
      for(let j=0;j<n;j++){
        x+=Math.cos(angle);y+=Math.sin(angle);angle+=(rnd()-.5)*.93
        const i=(Math.floor(x+N)%N)+(Math.floor(y+N)%N)*N
        for(let c=0;c<3;c++)albedo[i*4+c]*=.61
        height[i]-=.21
      }
    }
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,p=i*4,dx=height[i]-height[y*N+(x+1)%N],dy=height[i]-height[(i+N)%sz]
    const f=127/Math.sqrt(1+dx*dx+dy*dy)
    normals[p]=128+f*dx;normals[p+1]=128+f*dy;normals[p+2]=128+f;normals[p+3]=255
  }
  return {N,albedo,normals,rgh}
}

// Each face set keeps its own engineering mesh. Re-index UVs after member filtering.
function stripUV(mesh,paint){
  const g=mesh.geometry
  if(g.attributes.uv)return
  const p=g.attributes.position,uv=new Float32Array(p.count*2)
  let start=0
  for(const {m} of mesh.userData.ranges){
    const right=m.unit.startsWith('右')
    for(let i=start;i<start+m.v.length/3;i+=4){
      for(let k=0;k<4;k++){
        const outer=(k===1||k===2)!==right
        uv[2*(i+k)]=outer?1:0
        uv[2*(i+k)+1]=p.getX(i+k)/(paint?2.3:17)
      }
    }
    start+=m.v.length/3
  }
  if(start!==p.count)throw Error('路面截面顶点数量不符')
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
}

export function boxBatch(root,name,color,metalness,roughness,matrices,extra={}){
  if(!matrices.length)return
  const m=new T.MeshStandardMaterial({color,metalness,roughness,...extra})
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),m,matrices.length)
  matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
  mesh.castShadow=mesh.receiveShadow=true;mesh.name=name;root.add(mesh)
  return mesh
}

const up=new T.Vector3(0,1,0)
function vertex(v,i){return new T.Vector3(v[i],v[i+2],-v[i+1])}
function addFixtures(root,cats){
  const posts=[],markers=[],blades=[],shoes=[],caps=[],clips=[],steel=[]
  const shape=[[-.042,.165],[0,.155],[.066,.106],[.066,.07],[.002,.014],[.002,-.014],[.066,-.07],[.066,-.106],[0,-.155],[-.042,-.165]]
  function run(points,sign,median,isWall){
    let cursor=.52,postIndex=0
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dir=b.clone().sub(a),dist=dir.length()
      if(dist<.001)continue
      dir.normalize()
      const side=new T.Vector3().crossVectors(dir,up).normalize().multiplyScalar(sign)
      const offset=(p,d,h)=>p.clone().addScaledVector(side,d).addScaledVector(up,h)
      function box(list,p,d,h,l,w,t,angle=0){
        const yaw=-Math.atan2(dir.z,dir.x)+angle
        list.push(new T.Matrix4().compose(offset(p,d,h),new T.Quaternion().setFromAxisAngle(up,yaw),new T.Vector3(l,w,t)))
      }
      if(!isWall){
        // Sweep a folded W-section along the actual paved edges, independent of abutment skew.
        const point=(p,j)=>offset(p,.22-shape[j][0],.68+shape[j][1]).toArray()
        for(let j=1;j<shape.length;j++){
          const p=point(a,j-1),q=point(a,j),r=point(b,j),s=point(b,j-1)
          steel.push(...p,...q,...r,...r,...s,...p)
        }
      }
      while(cursor<dist){
        const p=a.clone().addScaledVector(dir,cursor)
        if(isWall||median&&sign===1){
          const d=isWall?0:.266,h=isWall?0:.844
          box(shoes,p,d,h+.02,.19,.069,.14)
          box(blades,p,d,h+.405,.044,.734,.203,.24)
          box(caps,p,d,h+.765,.048,.038,.211,.24)
        }
        if(!isWall&&postIndex++%2===0){
          box(posts,p,.333,.31,.115,1.15,.11)
          box(clips,p,.266,.681,.184,.158,.135)
          box(markers,p,.257,.839,.065,.094,.11)
        }
        cursor+=1
      }
      cursor-=dist
    }
  }
  for(const m of cats.get('路基路面').list){
    const left=m.unit.startsWith('左')
    for(const median of [false,true]){
      const pts=[],k=left===median?9:6
      for(let i=0;i<m.v.length;i+=12)pts.push(vertex(m.v,i+k))
      run(pts,left===median?1:-1,median,false)
    }
  }
  for(const m of cats.get('护栏').list){
    if(!m.name.startsWith('左')||!m.name.includes('内SS'))continue
    // Local section crest, from the wall profile itself. One row on the median side.
    const v=m.v,pts=[]
    let stride=3
    while(stride<v.length&&Math.hypot(v[stride]-v[0],v[stride+1]-v[1])<1.25)stride+=3
    if(stride<96||v.length%stride)continue
    for(let i=0;i<v.length;i+=stride)pts.push(vertex(v,i+90).lerp(vertex(v,i+93),.5))
    run(pts,1,true,true)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(steel,3));g.computeVertexNormals()
  const rail=new T.Mesh(g,new T.MeshStandardMaterial({color:0xced9de,metalness:.34,roughness:.38,side:T.DoubleSide}))
  rail.castShadow=rail.receiveShadow=true;rail.name='镀锌波形梁';root.add(rail)
  boxBatch(root,'波形梁立柱',0x9aaab1,.36,.52,posts)
  boxBatch(root,'波形梁托架',0x73828a,.32,.48,clips)
  boxBatch(root,'反光片',0xffae30,.08,.28,markers)
  boxBatch(root,'防眩板',0x146252,.09,.52,blades)
  boxBatch(root,'防眩板底座',0x45535e,.27,.48,shoes)
  boxBatch(root,'防眩板包边',0x388066,.15,.38,caps)
}
export function roadFinish(scene,cats){
  const decor=new T.Group();decor.name='路侧与中分带 · 仿真';scene.add(decor)
  addFixtures(decor,cats)
  const roads=['桥面铺装','路基路面','白色标线'].map((key,i)=>{
    const mesh=cats.get(key).solid,paint=i===2
    const design=mesh.material
    const pbr=new T.MeshStandardMaterial({...maps(T,paint?'paint':'asphalt'),flatShading:true,roughness:.99,
        metalness:0,side:T.DoubleSide,normalScale:new T.Vector2(.6,.6)})
    return {mesh,design,pbr,paint}
  })
  return function update(sim,hasHidden){
    decor.visible=sim&&!hasHidden&&cats.get('护栏').solid.visible&&cats.get('路基路面').solid.visible&&cats.get('桥面铺装').solid.visible
    for(const {mesh,design,pbr,paint} of roads){
      if(sim)stripUV(mesh,paint)
      if((mesh.material===pbr)!==sim){
        const m=sim?pbr:design
        for(const prop of ['transparent','opacity','depthWrite','side'])m[prop]=mesh.material[prop]
        m.needsUpdate=true;mesh.material=m
      }
    }
  }
}

export function cloudNoise(){
  const n=512,f=new Float32Array(n*n),rnd=seed(8961),rgba=new Uint8Array(n*n*4)
  for(let j=0;j<6;j++)layer(f,n,8<<j,8<<j,1/1.85**j,rnd)
  for(let i=0;i<f.length;i++)rgba.fill(clamp(128+92*f[i]),i*4,i*4+4)
  const t=texture(T,rgba,n);t.anisotropy=1;return t
}
