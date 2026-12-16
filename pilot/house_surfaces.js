import * as T from 'three'
import {attribute,texture,uv,normalMap,vec2,vec3,normalWorldGeometry,cameraPosition,positionWorld,normalize,reflect,mix} from 'three/tsl'

// Periodic surfaces in metres. One channel stores diffuse modulation, GB the tangent slopes.
function seed(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
const sat=x=>Math.min(1,Math.max(0,x))
const frac=x=>x-Math.floor(x)
function dataMap(data,n,srgb=false){
  const m=new T.DataTexture(data,n,n,T.RGBAFormat)
  if(srgb)m.colorSpace=T.SRGBColorSpace
  m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=4
  m.generateMipmaps=true;m.minFilter=T.LinearMipmapLinearFilter;m.magFilter=T.LinearFilter
  m.needsUpdate=true;return m
}
function surface(type){
  const n=type===1||type===2?512:256,rng=seed(158302+type)
  const out=new Uint8Array(n*n*4),heights=new Float32Array(n*n)
  const offsets=Array.from({length:512},()=>rng()-.5)
  const noise=Array.from({length:5},(_,i)=>{
    const k=4<<i,grid=Float32Array.from({length:k*k},()=>rng()-.5)
    return (x,y)=>{
      const a=x*k,b=y*k,u=a%1,v=b%1,x0=a|0,y0=b|0,x1=(x0+1)%k,y1=(y0+1)%k
      return (grid[y0*k+x0]*(1-u)+grid[y0*k+x1]*u)*(1-v)+(grid[y1*k+x0]*(1-u)+grid[y1*k+x1]*u)*v
    }
  })
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=y*n+x,grain=(rng()+rng()-1)
    const mottled=noise[0](u,v)*.12+noise[1](u,v)*.09+noise[2](u,v)*.05+noise[3](u,v)*.06+noise[4](u,v)*.05
    let tone=1+mottled+.052*grain,height=.024*grain
    if(type===1){
      // Overlapping clay pantiles. Deep channel, rolled side lock and a lower drip edge.
      const a=frac(16*u),b=frac(8*v),flute=Math.exp(-((a-.22)**2)/.017)
      const course=Math.floor(v*8)*16+Math.floor(u*16),wear=offsets[course]
      const joint=sat((b-.89)*11)+sat(1-b*16)
      const lip=sat((b-.034)*64)*sat((.105-b)*18)
      tone+=.21*wear-.39*joint+.12*flute-.12*Math.sin(a*Math.PI*2)+.13*lip
      height+=flute*2.25+Math.sin(2*Math.PI*(a-.02))*.47-.98*joint+.57*lip
    }else if(type===2||type===4){
      // Small glazed facing tiles upstairs, staggered stone courses at the plinth.
      const stone=type===4,cx=stone?6:12,cy=stone?12:18
      const a=u*cx+(stone?(Math.floor(v*cy)%2)*.5:0),b=v*cy
      const gap=Math.max(sat(1-Math.min(frac(a),1-frac(a))*38),sat(1-Math.min(frac(b),1-frac(b))*24))
      const shade=offsets[Math.floor(b)*cx+Math.floor(a)%cx]
      tone+=(stone?.21:.069)*shade-gap*(stone?.35:.24);height-=.26*gap
      if(stone){height+=grain*.081;tone+=mottled*.71}
    }else if(type===3){
      const a=frac(16*u),seam=sat((.125-Math.abs(a-.5))/.047)
      height+=seam*.64
      tone+=.13*seam-.12*sat(1-Math.abs(a-.67)*15)+offsets[Math.floor(16*u)]*.072
    }else{
      tone+=grain*.05; height+=grain*.036
    }
    heights[i]=height
    out[4*i]=Math.round(sat(tone*.71)*255)
    out[4*i+3]=255
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,dx=heights[y*n+(x+n-1)%n]-heights[y*n+(x+1)%n],dy=heights[(i+n*n-n)%(n*n)]-heights[(i+n)%(n*n)]
    const d=124/Math.sqrt(1+dx*dx+dy*dy)
    out[4*i+1]=128+d*dx;out[4*i+2]=128+d*dy
  }
  return dataMap(out,n)
}

// Windows keep their original recessed jambs. The drapes, shades, dark rooms and
// transoms occupy separate cells in one shared texture, with a bleed margin.
function interiors(){
  const n=512,rgba=new Uint8Array(n*n*4),rnd=seed(121)
  for(let j=0;j<16;j++){
    const left=rnd()*.32+.045,right=1-rnd()*.36-.035,lift=.16+rnd()*.65
    const tint=[[209,196,168],[181,183,177],[194,159,127],[153,174,174],[183,180,160]][j%5]
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const u=sat((x-5)/118),v=sat((y-5)/118),p=4*((128*(j>>2)+y)*n+128*(j%4)+x)
      const edge=.49+.51*sat(Math.min(u,1-u,v,1-v)*9)
      const blind=j%5===1,drawn=j%7===2
      const curtain=drawn||u<left-.05*Math.sin(v*3.14)||u>right+.059*Math.sin(v*3.14)
      const slat=blind&&v>lift
      const folds=.51+.18*Math.sin(u*72+j)+.085*Math.sin(u*119+v*2)
      const dark=(j===0||j===10||j===15)
      const fabric=!dark&&(slat||(!blind&&curtain))
      const shade=slat?.52+.16*Math.sin(v*158):folds
      for(let ch=0;ch<3;ch++){
        const room=(ch*3+19+v*18)*(j===15?.5:1)
        rgba[p+ch]=Math.round((fabric?tint[ch]*shade:room)*edge)
      }
      rgba[p+3]=255
    }
  }
  return dataMap(rgba,n,true)
}

export function houseMaterial(){
  const m=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide})
  const f=attribute('finish','vec4'),type=f.z.round()
  const plaster=texture(surface(0),uv()),tile=texture(surface(1),uv()),ceramic=texture(surface(2),uv())
  const steel=texture(surface(3),uv()),stone=texture(surface(4),uv())
  // Sample with continuous UV derivatives, including across the ends of the roof.
  const tex=mix(mix(mix(mix(plaster,tile,type.equal(1).select(1,0)),ceramic,type.equal(2).select(1,0)),steel,type.equal(3).select(1,0)),stone,type.equal(4).select(1,0))
  const windowMask=type.greaterThan(4.5).select(1,0)
  const view=normalize(positionWorld.sub(cameraPosition))
  const reflection=reflect(view,normalWorldGeometry)
  const h=reflection.y.add(.12).smoothstep(-.24,.46)
  const sky=mix(vec3(.019,.034,.033),vec3(.144,.215,.277),h)
  const shift=vec2(reflection.x.add(reflection.z),reflection.y).mul(.012)
  const room=texture(interiors(),uv().add(shift)).rgb
  const glass=room.mul(1.37).add(sky.mul(f.w).mul(1.38)).add(vec3(.021,.036,.051))
  m.colorNode=mix(vec3(tex.r.mul(1.408).mul(f.w)),glass,windowMask)
  const xy=tex.gb.sub(.502).mul(2)
  m.normalNode=normalMap(mix(vec3(tex.gb,xy.dot(xy).oneMinus().max(.01).sqrt().mul(.5).add(.5)),vec3(.5,.5,1),windowMask),vec2(.82,.82))
  m.roughnessNode=f.x;m.metalnessNode=f.y
  return m
}

// Recover the actual window spans from the recessed transom geometry in whole-house.glb.
// This preserves the existing irregular end walls, bay widths and entrance positions.
const panes=new Set([0x617981,0x263848,0x324756,0x364553,0x425360,0x21313f,0x2c3e4b,0x2f3c48,0x394853,0x546972,0x35485c])
const trim=new Set([0xa7b4b6,0xb8b9af,0x859493])
const cladding=[0xe5ded0,0xd1c6b0,0xedece2,0xcecfca,0xd7bc9f,0xe2d6c0,0xd6dfe0]
const jamb=[0x62675f,0x463f37,0x394855,0xede7d6,0x665147,0x526364,0x5f696d]
const baseTones=[0x766654,0x8f7860,0x656d74,0x727c77,0x915840,0x926d55,0x68767e]
const srgb=new Uint8Array(65536)
for(let i=0;i<65536;i++)srgb[i]=Math.round(255*(i/65535<.0031308?12.92*i/65535:1.055*(i/65535)**(1/2.4)-.055))
function recoverWalls(o,style){
  const {w,d,height,kind}=o.userData
  const {position:p,color:c}=o.geometry.attributes
  const faces=[0,1,2,3].map(k=>({k,angle:k*Math.PI/2,dist:(k%2?w:d)/2,span:k%2?d:w,rows:[],openings:[]}))
  const walls=new Uint8Array(p.count),offset=new Float32Array(p.count),coord=new Float32Array(p.count),color=new Uint32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
    const k=Math.abs(Math.abs(x)-w/2)<Math.abs(Math.abs(z)-d/2)?(x>0?1:3):(z>0?0:2)
    const f=faces[k],u=(k%2?-z:x)*(k<2?1:-1)
    walls[i]=k;coord[i]=u;offset[i]=Math.abs(k%2?x:z)-f.dist
    const hex=color[i]=(srgb[Math.round(c.getX(i)*65535)]<<16)+(srgb[Math.round(c.getY(i)*65535)]<<8)+srgb[Math.round(c.getZ(i)*65535)]
    if(hex===0x617981||hex===0x546972||hex===0x35485c){
      let row=f.rows.find(r=>r.hex===hex&&Math.abs(r.y-y)<.002)
      if(!row){row={hex,y,points:[]};f.rows.push(row)}
      row.points.push(u)
    }
  }
  for(const f of faces){
    const rows=f.rows.sort((a,b)=>a.y-b.y)
    for(const {hex,y,points} of rows){
      if(rows.some(r=>r.hex===hex&&r.y>y&&r.y-y<1.07))continue
      points.sort((a,b)=>a-b)
      const isDoor=hex===0x546972,high=hex===0x35485c
      for(let j=0;j<points.length-1;j+=2){
        const a=points[j],b=points[j+1]
        if(b-a<.08)continue
        const y0=high?y-.94:isDoor?.15:y-.4
        const win={u:(a+b)/2,a,b,w:b-a,top:y,sill:y0,door:isDoor,high,room:Math.floor(style.random()*15)}
        f.openings.push(win)
      }
    }
  }
  const windows=[]
  for(let i=0;i<p.count;i++){
    if(!panes.has(color[i]))continue
    const x=coord[i],y=p.getY(i)
    const win=faces[walls[i]].openings.find(win=>x>=win.a-.01&&x<=win.b+.01&&y>win.top-2.05&&y<win.top+.01)
    if(win){
      win.sill=Math.min(win.sill,y)
      windows[i]=win
    }
  }
  return {faces,walls,coord,offset,color,windows}
}

export function dressHouse(o,material){
  const {feature,w,d,height:h,kind}=o.userData,id=feature.slice(6)
  let number=1705
  for(const ch of id)number=(Math.imul(number,31)+ch.charCodeAt(0))>>>0
  const rng=seed(number*12371)
  const style=({B01:4,B02:1,B03:2,B04:3,B05:5})[id]??(number%cladding.length)
  const shed=kind==='shed',gable=kind==='gable'
  const theme={style,id,paint:shed?0xcccfc9:cladding[style],base:shed?0x717c82:baseTones[style],
    frame:shed?0x788b96:jamb[style],random:rng}
  const g=o.geometry,{position:p,color:c,normal:n,uv:coord0}=g.attributes
  const {faces,walls,coord,offset,color,windows}=recoverWalls(o,theme)
  const finish=new Float32Array(4*p.count),vcolor=new T.Color()
  let ridge=0,parapet=0
  const tileClad=[0,2,3,6].includes(style)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),u=coord[i],hex=color[i]
    const w0=windows[i],face=faces[walls[i]],upright=Math.abs(n.getY(i))<.12
    const outward=Math.abs(offset[i])<.002
    let kindId=0,s=u/3,t=y/3,rough=.86,metal=.01,shade=1,hue
    const solar=hex===0x223657||hex===0x283d60||hex===0x243c5a||hex===0x9097a4
    if(!solar)parapet=Math.max(parapet,y)
    if(w0){
      const q=w0.high?0:hex===0x617981||w0.door?15:w0.room
      s=(q%4+.04+.92*sat((u-w0.a)/w0.w))/4
      t=((q>>2)+.04+.92*sat((y-w0.sill)/(w0.top-w0.sill)))/4
      kindId=5;rough=.17;metal=.13;hue=0xffffff;shade=.48+(q%4)*.098+(w0.high?.19:0)
    }else if(solar){
      s=x/2;t=z/2;rough=.24;metal=.45
    }else if(gable&&coord0.getX(i)>.5&&Math.abs(n.getY(i))>.74&&y>h-.2){
      s=x/3.2;t=-Math.abs(z)/2.78;rough=.64;kindId=1
      if(Math.abs(z)<.18)ridge=Math.max(ridge,y)
    }else if(shed&&Math.abs(n.getY(i))>.5&&y>h-.1){
      s=x/3.2;t=z/3;rough=.31;metal=.42;kindId=3
    }else if(upright&&outward){
      const low=y<=.121&&[0x888781,0x807a70,0x7c8281].includes(hex)
      if(low){
        hue=theme.base;kindId=4;s=u/2.15;t=y/2.35
      }else if(c.getX(i)>.21&&c.getY(i)>.2&&c.getZ(i)>.15){
        hue=theme.paint
        const y0=Math.abs(y-h)<.19
        shade=(y0?.83:1)*(y<.19?.65:1)
        if(shed){kindId=3;metal=.17;rough=.54;s=u/3.45;t=y/4.1}
        else if(tileClad){kindId=2;rough=.54;s=u/3.12;t=y/2.34}
        if(hex===0x94999a)hue=0x80888a
      }
    }else if(trim.has(hex)){
      hue=theme.frame;metal=.32;rough=.41
    }else if(upright&&offset[i]<0&&offset[i]>-.13){
      shade=.67
    }else if(Math.abs(n.getY(i))>.9){
      s=x/3;t=z/3
      if(kind==='flat'&&Math.abs(y-h-.125)<.02){kindId=4;s=x/7;t=z/11}
    }
    if(hue!==undefined){
      vcolor.setHex(hue);c.setXYZ(i,vcolor.r,vcolor.g,vcolor.b)
    }
    coord0.setXY(i,s,t)
    finish.set([rough,metal,kindId,shade],4*i)
  }
  g.setAttribute('finish',new T.BufferAttribute(finish,4))
  c.needsUpdate=coord0.needsUpdate=true
  o.material=material;o.castShadow=o.receiveShadow=true
  return {...theme,faces,ridge,parapet}
}
