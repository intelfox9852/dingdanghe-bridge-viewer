import * as T from 'three';
// Seeded branch and leaf primitives shared with the NLGS scene.
function generator(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}
const tau = Math.PI * 2
const turn = Math.PI * (3 - Math.sqrt(5))

// Each tile is one spray of leaves, not an entire tree billboard. The four
// variations have different branch layout, gaps, colour and silhouette.
let source
function leafAtlas(T) {
  if(source){const tex=new T.CanvasTexture(source);tex.colorSpace=T.SRGBColorSpace;return tex}
  const canvas = document.createElement('canvas')
  const n = 512, rng = generator(9182)
  canvas.width = canvas.height = n * 2
  const ctx = canvas.getContext('2d')
  for (let tile = 0; tile < 4; tile++) {
    ctx.save()
    ctx.translate((tile % 2) * n, (2 - Math.floor(tile / 2)) * n)
    ctx.scale(n, -n)
    const twigs = []
    for (let i = 0; i < 31; i++) {
      const a = i * turn + tile
      const d = Math.sqrt((i + 1) / 31) * (.25 + rng() * .14)
      const x = .5 + Math.sin(a) * d, y = .55 + Math.cos(a) * d * .98
      ctx.strokeStyle = i % 3 ? '#574832' : '#68553c'
      ctx.lineWidth = .0025 + rng() * .003
      ctx.beginPath()
      ctx.moveTo(.5, .015)
      ctx.quadraticCurveTo(.5 + (x - .5) * .23, y * .58, x, y)
      ctx.stroke()
      twigs.push({x, y, shade: .64 + rng() * .55})
    }
    // Deeper leaves shadowed, outermost tips brighter and warmer.
    for (const {x, y, shade} of twigs.reverse()) {
      for (let leaf = 0; leaf < 24; leaf++) {
        const a = rng() * tau
        const d = .112 * Math.sqrt(rng())
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d
        if (px < .068 || px > .932 || py > .932 || py < .07) continue
        const intensity = shade * (.68 + .47 * rng()) * (.67 + .43 * py)
        const warm = rng() * 29
        ctx.fillStyle = 'rgb(' + [intensity * (97 + warm), intensity * (144 + warm * .56), intensity * (71 - warm * .35)].map(Math.round).join(',') + ')'
        const size = .010 + rng() * .020
        ctx.beginPath()
        ctx.ellipse(px, py, size, size * (.25 + .42 * rng()), a + rng(), 0, tau)
        ctx.fill()
      }
    }
    ctx.restore()
  }
  source=canvas
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.name = 'NLGS Leaf sprays'
  return texture
}

function meshData(T) {
  const pos = [], normal = [], color = [], uv = [], index = []
  return {
    add(p, n, value, u, v) {
      pos.push(p.x, p.y, p.z)
      normal.push(n.x, n.y, n.z)
      color.push(value, value, value)
      if (u !== undefined) uv.push(u, v)
      return pos.length / 3 - 1
    },
    quad(a, b, c, d) { index.push(a, b, c, a, c, d) },
    finish() {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(index)
      return g
    }
  }
}

// A family of rounded, upright and spreading tree shapes, normalized to unit height.
function sapling(T, variant) {
  const rng = generator(531 + variant * 911)
  const wood = meshData(T), leaves = meshData(T)
  const V = (x, y, z) => new T.Vector3(x, y, z)
  const up = V(0, 1, 0)
  function limb(base, end, r0, r1, sides) {
    const axis = end.clone().sub(base).normalize()
    const right = V(1, 0, 0).cross(axis).normalize(), forward = axis.clone().cross(right)
    const start = [], finish = []
    for (let i = 0; i < sides; i++) {
      const angle = tau * i / sides
      const N = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(forward, Math.sin(angle))
      const light = .55 + .48 * rng()
      start.push(wood.add(base.clone().addScaledVector(N, r0), N, light))
      finish.push(wood.add(end.clone().addScaledVector(N, r1), N, light * .88))
    }
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides
      wood.quad(start[i], start[next], finish[next], finish[i])
    }
  }
  const bend = V((rng() - .5) * .075, 1, (rng() - .5) * .075)
  const stem = y => bend.clone().multiplyScalar(y)
  limb(stem(-.12), stem(.27), .025, .016, 6)
  limb(stem(.27), stem(.86), .016, .004, 6)
  const spread = [1, .8, 1.08, .92][variant]
  const base = [.27, .19, .26, .33][variant]
  const count = [19, 20, 19, 18][variant]
  for (let j = 0; j < count; j++) {
    const f = j / (count - 1)
    const a = j * turn + rng() * .45
    const reach = (j === count - 1 ? .02 : .105 + .058 * Math.sin(f * Math.PI)) * spread * (1.1 - f * .38)
    const tip = stem(base + .115 + (.68 - base) * f + rng() * .044)
      .add(V(Math.cos(a) * reach, 0, Math.sin(a) * reach))
    limb(stem(base + .51 * f), tip, .009 - f * .005, .002, 3)
    const shade = .65 + .55 * f + rng() * .18
    for (let k = 0; k < 3; k++) {
      const theta = a + (k === 0 ? -.85 : k === 1 ? .86 : 0) + rng() * .36
      const radial = V(Math.cos(theta), 0, Math.sin(theta))
      const side = V(-Math.sin(theta), 0, Math.cos(theta))
      const tilt = (k === 2 ? .89 : .31) + rng() * .39 - f * .19
      const along = up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(radial, Math.sin(tilt))
      const length = (.26 + rng() * .064) * (k === 2 ? .89 : 1)
      const width = (.26 + rng() * .088) * spread
      const tile = Math.floor(rng() * 4)
      const corners = []
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const point = tip.clone().addScaledVector(side, (u - .5) * width).addScaledVector(along, length * v)
        const n = radial.clone().addScaledVector(side, u - .5).addScaledVector(up, .45 + v + f).normalize()
        corners.push(leaves.add(point, n, shade * (.51 + v * .8), ((tile % 2) + u) / 2, (Math.floor(tile / 2) + v) / 2))
      }
      if (k === 2) leaves.quad(...corners) // the upper spray faces the sky
      else leaves.quad(corners[0], corners[3], corners[2], corners[1])
    }
  }
  return [wood.finish(), leaves.finish()]
}


function tuft(reed,rng){
  const v=[],c=[],geo=new T.BufferGeometry()
  const put=(x,y,z,tone)=>{
    v.push(x,y,z)
    c.push(tone*.83,tone,tone*.54)
  }
  for(let i=0;i<(reed?28:23);i++){
    const x=(rng()-.5)*1.52,z=(rng()-.5)*.64,h=(.46+.54*rng())*(reed?1.18:.48)
    const a=tau*rng(),dx=Math.sin(a),dz=Math.cos(a),w=reed?.029:.024,bend=.09+rng()*.24
    const p=(y,s,b,f)=>put(x+s*dz+dx*b,y,z-s*dx+dz*b,f)
    p(-.13,-w,0,.24);p(-.13,w,0,.24);p(h*.54,-w,bend*.22,.73)
    p(h*.54,w,bend*.22,.82);p(h*.54,-w,bend*.22,.73);p(-.13,w,0,.24)
    p(h*.54,-w,bend*.22,.73);p(h*.54,w,bend*.22,.82);p(h,0,bend,1.37)
    if(reed&&i%5===0){
      p(h*.87,-.03,bend*.75,1.32);p(h,0,bend,1.65);p(h+.12,.02,bend*1.06,1.5)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals()
  return geo
}
export function plant(data,camera,distantTree){
  const out=new T.Group(),rng=generator(89324),groups=[],low=[]
  const axis=new T.Vector3(0,1,0),q=new T.Quaternion(),size=new T.Vector3()
  function item(row,w,h,tint){
    const [x,y,z,,a]=row,center=new T.Vector3(x,z,-y)
    const matrix=new T.Matrix4().compose(center,q.setFromAxisAngle(axis,a),size.set(w,h,w*(.84+.32*rng())))
    return {center,matrix,tint}
  }
  function batch(name,g,m,n,shadows=false){
    const mesh=new T.InstancedMesh(g,m,n)
    mesh.name=name;mesh.count=0;mesh.frustumCulled=false
    mesh.castShadow=shadows;mesh.receiveShadow=true;out.add(mesh)
    return mesh
  }
  const wood=new T.MeshLambertMaterial({color:0x6c5741,vertexColors:true})
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:leafAtlas(T),alphaTest:.32,emissive:0x0c1509})
  const farMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const palette=[0x516e3d,0x436438,0x617f3e,0x3d6341]
  const types=[[],[],[],[]]
  for(const r of data.trees)types[r[5]?1:[0,2,3][Math.floor(rng()*3)]].push(r)
  types.push(data.shrubs)
  const variants=Array.from({length:4},(_,i)=>sapling(T,i))
  types.forEach((rows,i)=>{
    const shrub=i===4,kind=shrub?'shrub':i===1?'poplar':'broadleaf'
    const [w,l]=variants[i%4],n=rows.length
    const near=batch('Boughs_'+i,w,wood,n,true),leaf=batch('Sprays_'+i,l,leaves,n,true)
    const far=batch('Distant_'+i,distantTree(kind,.355,.61,.421),farMat,n,true)
    const items=rows.map(r=>{
      const h=r[3],width=h*(shrub?1.52:i===1?.63:1)*(.87+rng()*.24)
      const t=item(r,width,h,new T.Color(palette[i%4]).multiplyScalar(.73+.61*rng()))
      t.color=new T.Color().setRGB(...[[1.03,1.05,.93],[.73,.98,1.13],[1.19,1.16,.79],[.84,1,1.02],[1.08,1,.82]][i]).multiplyScalar(.76+.48*rng())
      return t
    })
    groups.push({near,leaf,far,items,shrub})
  })
  // Keep ground cover in 64 m bins so the camera need not scan every tuft.
  for(const [key,reed] of [['reeds',true],['grass',false]]){
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    const mesh=batch(key,tuft(reed,rng),m,data[key].length),bins=new Map()
    for(const [x,y,z,a] of data[key]){
      const k=Math.floor(x/64)+','+Math.floor(y/64)
      if(!bins.has(k))bins.set(k,{x:Math.floor(x/64)*64+32,z:-Math.floor(y/64)*64-32,items:[]})
      const tint=new T.Color([0x899455,0x70833a,0x5c783b,0x859647,0xad9c52][Math.floor(rng()*5)])
      bins.get(k).items.push(item([x,y,z,0,a],.67+rng()*.72,.75+rng()*.55,tint))
    }
    low.push({mesh,bins,reed})
  }
  const last=new T.Vector3(1e6,0,0)
  function put(mesh,t,color){
    if(color)mesh.setColorAt(mesh.count,color)
    mesh.setMatrixAt(mesh.count++,t.matrix)
  }
  const update=()=>{
    if(last.distanceToSquared(camera.position)<9)return
    last.copy(camera.position)
    const detail=(matchMedia('(pointer:coarse)').matches||innerWidth<800) ? .62 : 1
    for(const {near,leaf,far,items,shrub} of groups){
      near.count=leaf.count=far.count=0
      const range=(shrub?90:205)*detail
      for(const t of items){
        if(last.distanceToSquared(t.center)<range*range){put(near,t);put(leaf,t,t.color)}
        else put(far,t,t.tint)
      }
    }
    for(const {mesh,bins,reed} of low){
      mesh.count=0
      const range=(reed?130:85)*detail
      for(const bin of bins.values())if(Math.hypot(last.x-bin.x,last.z-bin.z)<range+46){
        for(const t of bin.items)if(last.distanceToSquared(t.center)<range*range)put(mesh,t,t.tint)
      }
    }
    for(const o of out.children){
      o.visible=o.count>0;o.instanceMatrix.needsUpdate=true
      if(o.instanceColor)o.instanceColor.needsUpdate=true
    }
  }
  out.userData={trees:data.trees.length,shrubs:data.shrubs.length,grass:data.grass.length,reeds:data.reeds.length}
  update();return {out,update}
}
