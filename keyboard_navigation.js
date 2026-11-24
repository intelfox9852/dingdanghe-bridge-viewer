import * as T from 'three';

// Move the camera and orbit target together, preserving the mouse controls.
export function setupKeyboardNavigation({camera,controls,isBlocked=()=>false}){
 const keys=new Set(),codes=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight']);
 const forward=new T.Vector3(),right=new T.Vector3(),move=new T.Vector3();
 let last=performance.now();
 const editing=()=>{const el=document.activeElement;return !!el&&(el.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(el.tagName))};
 const clear=()=>keys.clear();
 const down=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||editing()||isBlocked())return clear();
  if(!codes.has(e.code))return;
  keys.add(e.code);
  if(!e.code.startsWith('Shift'))e.preventDefault();
 };
 const up=e=>{keys.delete(e.code);if(e.ctrlKey||e.altKey||e.metaKey)clear()};
 const focus=()=>{if(editing())clear()};
 const visibility=()=>{if(document.hidden)clear()};
 addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',clear);
 addEventListener('focusin',focus);document.addEventListener('visibilitychange',visibility);
 return {
  update(){
   const now=performance.now(),dt=Math.min(Math.max((now-last)/1000,0),.05);last=now;
   if(editing()||isBlocked()||!controls.enabled){clear();return}
   if(!keys.size)return;
   camera.getWorldDirection(forward);right.setFromMatrixColumn(camera.matrixWorld,0).normalize();
   move.set(0,0,0);
   if(keys.has('KeyW'))move.add(forward);if(keys.has('KeyS'))move.sub(forward);
   if(keys.has('KeyD'))move.add(right);if(keys.has('KeyA'))move.sub(right);
   if(keys.has('KeyE'))move.y+=1;if(keys.has('KeyQ'))move.y-=1;
   if(!move.lengthSq())return;
   const speed=T.MathUtils.clamp(camera.position.distanceTo(controls.target)*.2,1,100);
   move.normalize().multiplyScalar(speed*dt*((keys.has('ShiftLeft')||keys.has('ShiftRight'))?3:1));
   camera.position.add(move);controls.target.add(move);
  },
  dispose(){clear();removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',clear);removeEventListener('focusin',focus);document.removeEventListener('visibilitychange',visibility)}
 };
}
