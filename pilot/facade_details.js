import * as T from 'three'

// Local wall dimensions are in metres, +Z outward. These are presentation fittings,
// anchored to the openings in whole-house.glb and excluded from engineering picks.
function fanGrille(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.translate(64,64)
  function circle(r){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2)}
  ctx.fillStyle='#343c41';circle(64);ctx.fill()
  for(let i=0;i<5;i++){
    ctx.rotate(Math.PI*.4);ctx.beginPath();ctx.moveTo(0,0)
    ctx.bezierCurveTo(34,4,71,16,51,-19);ctx.quadraticCurveTo(19,-31,0,0)
    ctx.fillStyle='#626a6c';ctx.fill()
  }
  ctx.strokeStyle='#bec3bf';ctx.lineWidth=1.4
  for(let r=11;r<=63;r+=5){circle(r);ctx.stroke()}
  for(let i=0;i<6;i++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,64);ctx.stroke()}
  ctx.fillStyle='#c8c9c3';circle(11);ctx.fill()
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace
  return t
}

export function architecturalDetails(root){
  const cells=[]
  const stats={facades:0,windows:0,entries:0,acUnits:0,railings:0}
  const color=new T.Color(),v=new T.Vector3(),matrix=new T.Matrix4()
  function add(mesh,theme){
    const {w,d,height:h,kind}=mesh.userData
    const {faces,frame,paint,base,style,parapet,random:rng}=theme
    const shed=kind==='shed',terrace=kind==='flat'
    const floors=shed?1:Math.max(1,Math.min(4,Math.round(h/3.25)))
    const step=h/floors
    const pitch=terrace?0:(parapet-h-(shed?.182:.242))/(d*.5)
    const trim=shed?0x495d6b:[0xb7b1a5,0xe9e2d4,0xc8cbca,0x8b978f,0xe6d1b4,0xc1b4a4,0xf4f3ed][style]
    const sill=style===2||style===5?base:trim
    const pipe=shed?0x70818a:0xc9cbc2
    const cell={center:new T.Vector3().setFromMatrixPosition(mesh.matrixWorld),bands:[[],[],[],[]]}
    cell.center.y+=h*.5;cells.push(cell);stats.facades++
    for(const f of faces){
      const {span,dist,openings}=f,half=span/2,side=!!(f.k%2)
      const basis=mesh.matrixWorld.clone().multiply(new T.Matrix4().makeRotationY(f.angle))
      function part(x,y,z,sx,sy,sz,tone,band=1,rot=0){
        matrix.makeRotationZ(rot).scale(v.set(sx,sy,sz)).setPosition(x,y,dist+z).premultiply(basis)
        color.setHex(tone)
        cell.bands[band].push(...matrix.elements,color.r,color.g,color.b)
      }
      // Split low stonework at the actual doors, preserving the step and both leaves.
      const level=Math.min(.53,step*.205)
      let left=-half
      for(const stop of [...openings.filter(o=>o.door).sort((a,b)=>a.u-b.u),{a:half+.16}]){
        const right=stop.a-.16
        if(right>left){
          part((left+right)/2,(level-.23)/2,.019,right-left,level+.23,.055,base,0)
          part((left+right)/2,level,.042,right-left,.053,.102,trim)
        }
        left=stop.b+.16
      }
      for(let i=1;i<floors;i++){
        const level=i*step
        part(0,level-.08,.027,span+.084,style===3?.165:.112,.076,trim,0)
        part(0,level-.016,.056,span+.127,.042,.092,paint)
      }
      if(style===1||style===2||style===4||shed){
        for(const sign of [-1,1]){
          part(sign*(half-.054),(h+level)/2,.019,.112,h-level,.059,trim,0)
        }
      }
      if(terrace){
        part(0,parapet+.015,-.061,span+.1,.073,.224,trim,0)
        part(0,h+.03,.038,span+.096,.104,.115,paint,0)
      }else if(side){
        // Both verges follow the measured rise, including the 340 mm eave overhang.
        const run=half+.34
        for(const sign of [-1,1]){
          part(sign*run/2,h+pitch*(half-run/2)+.01,.216,run*Math.hypot(1,pitch),.123,.06,trim,0,-sign*Math.atan(pitch))
        }
        if(pitch*half>.72&&span>3.4){
          const y=h+pitch*half*.39,b=Math.min(1.04,span*.116)
          part(0,y,.023,b+.12,.48,.072,trim,0)
          part(0,y,.066,b,.38,.03,0x333c40,0)
          for(let i=-2;i<=2;i++)part(0,y+i*.072,.091,b,.029,.055,0x9ba4a1)
        }
      }else{
        part(0,h-.34*pitch+.012,.361,span+.46,.137,.103,trim,0)
        part(0,h-.34*pitch+.058,.419,span+.46,.037,.033,frame)
        part(0,h-.12,.025,span+.13,.105,.085,paint,0)
      }
      if(!side&&span>3.5){
        const pipeX=half-.185
        part(pipeX,h/2,.081,.114,h-.22,.114,pipe,2)
        if(!terrace)part(pipeX,h-.18,.214,.116,.111,.36,pipe)
        for(let y=.3;y<h-.13;y+=1.93)part(pipeX,y,.077,.147,.052,.147,frame)
      }
      if(shed&&side&&span>5.2){
        const n=Math.ceil(span/4.25)
        for(let j=1;j<n;j++)part(-half+span*j/n,h/2,.042,.115,h,.102,trim,0)
      }
      let ac=false
      const doors=openings.filter(a=>a.door)
      for(const o of openings){
        const {u:x,sill:lo,top:hi,w:width}=o
        if(o.door){
          stats.entries++
          if(shed)continue
          // Timber door, glazed transom, lintel and a pair of pull handles.
          for(const sign of [-1,1]){
            part(x+sign*(width*.5+.193),(hi+.425)/2,.038,.128,hi+.185,.115,base,0)
            part(x+sign*.096,1.12,-.037,.033,.39,.071,0xc89c57)
          }
          part(x,hi+.259,.655,width+.484,.088,.105,frame,0)
          part(x,hi+.315,.347,width+.5,.039,.735,trim)
          continue
        }
        stats.windows++
        if(o.high||shed)continue
        const mid=(hi+lo)/2,storey=Math.floor(mid/step)
        const juliet=!side&&storey===1&&Math.abs(x)<span*.224&&[0,2,5].includes(style)&&width>1.07
        const brow=!side&&storey===0&&(style===1||style===3||style===6)&&span>5.5
        part(x,lo-.115,.077,width+.327,.089,.195,sill,0)
        part(x,hi+.112,.025,width+.31,.091,.085,trim,0)
        for(const sign of [-1,1]){
          part(x+sign*(width/2+.097),mid,.015,.084,hi-lo+.166,.056,trim)
        }
        part(x,mid,-.057,.055,hi-lo,.061,frame)
        part(x,hi-Math.min(.35,(hi-lo+.156)*.24)-.022,-.059,width,.055,.06,frame)
        if(brow){
          part(x,hi+.154,.181,width+.424,.073,.396,frame,0)
          part(x,hi+.132,.377,width+.442,.087,.036,trim)
        }
        if(juliet){
          stats.railings++
          const b=width+.31
          part(x,lo-.117,.213,b+.1,.105,.448,trim,0)
          for(const y of [lo+.048,lo+.573]){
            part(x,y,.386,b,.043,.041,frame,0)
            for(const sign of [-1,1])part(x+sign*b/2,y,.195,.039,.044,.387,frame)
          }
          const n=Math.ceil(b/.16)
          for(let i=0;i<=n;i++)part(x+b*(i/n-.5),lo+.265,.386,.023,.63,.024,frame)
        }
        // Keep the outdoor unit on a clear section of wall and away from door hoods.
        if(!ac&&!side&&h>4.6&&storey===1&&x<0&&o.b+1.23<half-.3&&
           !openings.some(b=>b!==o&&Math.abs(b.top-hi)<.9&&b.b>o.b&&b.a<o.b+1.37)&&
           !doors.some(b=>Math.abs(b.u-o.b-.72)<1.55)&&rng()<.72){
          stats.acUnits++;ac=true
          const a=o.b+.733,y=lo+.135
          part(a,y,.242,.817,.552,.334,0xdedfd4,0)
          part(a-.108,y,.411,.459,.459,1,0xffffff,3)
          part(a+.265,y+.12,.411,.146,.05,.02,0x617881)
          for(const sign of [-1,1]){
            part(a+.27*sign,y-.304,.216,.047,.064,.434,0x545e63)
            part(a+.27*sign,y-.166,.054,.047,.38,.062,0x545e63)
          }
          part(a+.459,y-.19,.066,.043,.533,.044,0xb9c0b7,2)
          part(a+.384,y,.098,.169,.04,.075,0x99a49f)
        }
      }
    }
    cell.bands=cell.bands.map(b=>new Float32Array(b))
  }

  function build(){
    // Pack by distance. Camera motion within a band does not trigger new GPU uploads.
    const ranges=[310,123,165,90]
    const solid=new T.MeshStandardMaterial({roughness:.74,metalness:.057})
    const metal=new T.MeshStandardMaterial({roughness:.55,metalness:.21})
    const fan=new T.MeshStandardMaterial({map:fanGrille(),roughness:.58})
    const boxes=new T.BoxGeometry()
    const batches=[boxes,boxes,new T.CylinderGeometry(.5,.5,1,9),new T.CircleGeometry(.5,28)].map((g,i)=>{
      const capacity=cells.reduce((n,c)=>n+c.bands[i].length/19,0)
      const mesh=new T.InstancedMesh(g,[solid,solid,metal,fan][i],Math.max(1,capacity))
      mesh.name=['建筑檐线与勒脚','门窗细部与栏杆','建筑雨水管','空调格栅'][i]
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,color);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled=false;mesh.castShadow=i<2;mesh.receiveShadow=true
      mesh.count=0;mesh.visible=false;root.add(mesh)
      return mesh
    })
    const last=new T.Vector3(Infinity,0,0)
    function update(camera){
      if(last.distanceToSquared(camera.position)<6.25)return
      last.copy(camera.position)
      for(const c of cells)c.dist=c.center.distanceTo(last)
      batches.forEach((mesh,i)=>{
        const range=ranges[i]
        let changed=false
        for(const c of cells){
          const b=c.bands[i],near=c.dist<range+(b.active?9:0)
          if(b.active!==near){b.active=near;changed=true}
        }
        if(!changed)return
        let n=0
        for(const c of cells){
          const b=c.bands[i]
          if(!b.active)continue
          for(let j=0;j<b.length;j+=19){
            matrix.fromArray(b,j);mesh.setMatrixAt(n,matrix)
            color.fromArray(b,j+16);mesh.setColorAt(n++,color)
          }
        }
        mesh.count=n;mesh.visible=n>0
        if(n)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      })
    }
    return {stats,update}
  }
  return {add,build}
}
