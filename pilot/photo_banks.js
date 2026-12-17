import * as T from 'three';
import {diffuseColor,mix,positionWorld,texture,vec2,vec3} from 'three/tsl';

// Photography already contains its original illumination. Receive only the
// bridge's directional shadow, leaving sunlit pixels and texture alpha intact.
class PhotoLighting extends T.LightingModel {
  direct({lightNode}){
    if(lightNode.shadowNode)this.shade=lightNode.shadowNode;
  }
  finish({context}){
    const rgb=diffuseColor.rgb;
    context.outgoingLight.rgb.assign(this.shade?rgb.mul(mix(vec3(1),this.shade,.54)):rgb);
  }
}

// The DDH channel is a single continuous span at every northing. Intersect
// the actual reference surface, including its two end caps, once per viewer.
// X and Z are model metres, not tile coordinates or camera-relative depths.
function bankTable(geometry){
  const {position:p}=geometry.attributes,idx=geometry.index;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const n=Math.ceil((max.z-min.z)/.15)+1,scale=(n-1)/(max.z-min.z);
  const left=new Float64Array(n).fill(Infinity),right=new Float64Array(n).fill(-Infinity);
  function trace(a,b){
    const j0=(p.getZ(a)-min.z)*scale,j1=(p.getZ(b)-min.z)*scale;
    if(j0===j1)return;
    const start=Math.ceil(Math.min(j0,j1)-1e-6),end=Math.floor(Math.max(j0,j1)+1e-6);
    const dx=(p.getX(b)-p.getX(a))/(j1-j0);
    for(let j=start;j<=end;j++){
      const x=p.getX(a)+(j-j0)*dx;
      if(x<left[j])left[j]=x;
      if(x>right[j])right[j]=x;
    }
  }
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
    trace(a,b);trace(b,c);trace(c,a);
  }
  // Pack each X into two linear channels so mobile GPUs need no float filtering.
  const width=max.x-min.x,pixels=new Uint8Array(4*n);
  for(let j=0;j<n;j++){
    if(!(left[j]<right[j]))throw Error('水面断面缺失 '+j);
    const a=Math.round((left[j]-min.x)/width*65535),b=Math.round((right[j]-min.x)/width*65535);
    pixels.set([a>>8,a&255,b>>8,b&255],4*j);
  }
  const lut=new T.DataTexture(pixels,n,1,T.RGBAFormat,T.UnsignedByteType);
  lut.minFilter=lut.magFilter=T.LinearFilter;
  lut.generateMipmaps=false;lut.needsUpdate=true;
  const station=positionWorld.z.sub(min.z).mul(scale).add(.5).div(n);
  const pair=texture(lut,vec2(station,.5)).level(0);
  const banks=pair.rb.mul(256).add(pair.ga).mul(width/257).add(min.x);
  const keep=positionWorld.x.lessThan(banks.x).or(positionWorld.x.greaterThan(banks.y));
  return {keep,lut,left,right,scale,z0:min.z,level:max.y};
}

// A clipped 3D tile is an open shell. Looking across the river can expose the
// sky between its underside and the reference plane. Extend only landward;
// the same bank test also excludes the channel from the outer survey seam.
function makeSeams(table,fill,outline){
  const {left,right,scale,z0,level,keep}=table;
  const vertices=[],uv=[],indices=[];
  function pair(x,y,z,X,Y,Z,connect){
    const i=vertices.length/3;
    vertices.push(x,y,z,X,Y,Z);
    uv.push(x/1700+.5,.5-z/600,X/1700+.5,.5-Z/600);
    if(connect)indices.push(i-2,i-1,i,i,i-1,i+1);
  }
  for(const sign of [-1,1]){
    const side=sign===-1?left:right;
    for(let j=0;j<side.length;j++){
      const x=side[j],z=z0+j/scale;
      pair(x,level,z,x+sign*10,level+.60,z,j>0);
    }
  }
  for(let j=0;j<=outline.length;j++){
    const [x,z,h,water]=outline[j%outline.length],y=water?level:h;
    pair(x,y,z,x*(1-10/850),y-1.5,z*(1-10/300),j>0);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const mat=new T.MeshBasicNodeMaterial({map:fill,side:T.DoubleSide});
  mat.maskNode=keep;
  const mesh=new T.Mesh(geo,mat);
  mesh.name='实景岸脚与测区边界衔接';
  return mesh;
}

// Attach before the first tiles.update, independently of L17 readiness.
// The ordinary survey rectangle remains enforced by the parent ClippingGroup.
export function clipPhotoBanks(layer,terrain,wholeSite=false){
  if(!layer.tiles)return;
  const table=bankTable(terrain.water.geometry),{keep,lut}=table;
  let seams,preview;
  layer.joinBanks=(fill,outline,visible)=>{
    if(!seams&&visible&&fill&&outline){
      seams=makeSeams(table,fill,outline);
      terrain.land.add(seams);
      if(wholeSite){
        // Keep a georeferenced land surface under the incoming fragments. Reuse
        // the survey mesh and existing imagery, and never bridge the river gap.
        const mat=new T.MeshBasicNodeMaterial({map:fill,side:T.DoubleSide});
        mat.maskNode=keep;
        preview=new T.Mesh(terrain.land.geometry,mat);
        preview.name='实景加载中的测绘地表';
        preview.position.y=-2;
        terrain.land.add(preview);
      }
    }
    if(seams)seams.visible=visible;
    if(preview){
      const {queued,downloading,parsing,refused}=layer.tiles.stats;
      preview.visible=visible&&!!(queued||downloading||parsing||refused||!layer.tiles.visibleTiles.size);
    }
  };
  function convert(m){
    if(m.maskNode===keep)return m;
    const dst=new T.MeshBasicNodeMaterial({
      map:m.map,color:m.color,side:m.side,transparent:m.transparent,
      opacity:m.opacity,alphaTest:m.alphaTest
    });
    dst.maskNode=keep;
    if(wholeSite)dst.setupLightingModel=()=>new PhotoLighting();
    m.dispose();
    return dst;
  }
  function apply({scene}){
    scene.traverse(o=>{
      if(!o.isMesh)return;
      o.receiveShadow=wholeSite;
      o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);
    });
  }
  layer.tiles.addEventListener('load-model',apply);
  layer.tiles.forEachLoadedModel(scene=>apply({scene}));
  const dispose=layer.dispose;
  layer.dispose=()=>{
    layer.tiles.removeEventListener('load-model',apply);
    if(seams){seams.removeFromParent();seams.geometry.dispose();seams.material.dispose()}
    if(preview){preview.removeFromParent();preview.material.dispose()}
    dispose();lut.dispose();
  };
}
