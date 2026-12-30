import { detailContainer, labelCargo, carrierName } from '../services/containerFinish';
import * as THREE from 'three';
import type { AppStore } from '../app/store';
import { addingPicks, canStack, cargoAfterLoading, dischargeContainer, isContainerAccessible, loadAt, pickableCargo, setNewWeight, setNotice, type StowageState } from '../features/stowage/stowageSlice';
import { BAY_CENTERS, nextContainerId, randomCargoWeight, cargoZ, CONT_40, PORTS, ROWS, ROW_PITCH, containerCenterHeight, rowCenterX, topContainer, type CargoContainer } from '../services/stowage';
import { positionCode, positionCodeSpaced } from '../services/autoStow';
import { choosePort } from '../services/portOrder';
import type { ViewerOptions } from './types';

// Intersect the tops of the stacks in ship coordinates, including trim and heel.
export function pickStack(ray: THREE.Ray, state: StowageState, deckYAt: ViewerOptions['deckYAt']) {
  if (ray.direction.y >= -0.0001 || (state.lift && state.mode !== 'add' && !addingPicks(state.lift)) || state.observing || state.mode === 'move') return null;
  if (state.lift) state = {...state, containers: state.mode === 'add' ? cargoAfterLoading(state) : pickableCargo(state)};
  const adding = state.mode === 'add';
  let result: {cargo: CargoContainer; blocked: boolean} | null = null;
  let nearest = Infinity;
  const box = new THREE.Box3();
  const hit = new THREE.Vector3();
  for (const [bay,center] of BAY_CENTERS.entries()) for (const half of ['bow','stern'] as const) {
    const z = center + (half === 'bow' ? 1 : -1) * CONT_40.l / 4;
    const deckY = deckYAt(z) + 1.65;
    for (let row=0; row<ROWS; row++) {
      const x = rowCenterX(row);
      const deck = topContainer(state.containers,bay,row,'deck',half);
      const hold = topContainer(state.containers,bay,row,'hold',half);
      const zone = adding
        ? state.placement === 'auto'
          ? !deck && canStack(state,bay,row,'hold',half) ? 'hold' : 'deck'
          : state.placement
        : deck ? 'deck' : 'hold';
      const top = zone==='deck' ? deck : hold;
      if (!adding && !top) continue;
      const blocked = adding && (!canStack(state,bay,row,zone,half) || (zone==='hold' && !!deck));
      const cargo: CargoContainer = adding ? {
        bay,row,zone,half,tier:top ? top.tier+1 : 0, id:0, shade:0,
        weight:state.newWeight, feet:state.feet, port:'danang',
      } : top!;
      // Use the hatch opening for deep holds, so the hull does not hide the pick surface.
      const high = top ? containerCenterHeight(top,deckYAt)+CONT_40.h/2 : deckY;
      const surface = Math.max(deckY, high);
      box.min.set(x-ROW_PITCH/2, high>deckY ? deckY : deckY-0.15, z-CONT_40.l/4);
      box.max.set(x+ROW_PITCH/2, surface,z+CONT_40.l/4);
      if (!ray.intersectBox(box,hit)) continue;
      const distance = hit.distanceToSquared(ray.origin);
      if (distance < nearest) {
        nearest = distance;
        result = {cargo,blocked};
      }
    }
  }
  // Chọn cảng dỡ sau cùng, chỉ cho ô đang trỏ, vì phải duyệt cả danh sách hàng.
  if (adding && result) result.cargo.port = choosePort(state.containers,result.cargo,state.selectedPort);
  return result;
}

export function attachCargoPicker(canvas:HTMLCanvasElement, camera:THREE.Camera, store:AppStore,
  options:()=>ViewerOptions, redraw:()=>void) {
  const tip = document.createElement('div');
  tip.className='pointer-events-none absolute z-10 rounded-lg bg-slate-950/95 px-3 py-2 text-xs leading-5 text-white shadow-xl ring-1 ring-white/20';
  tip.style.maxWidth='min(270px, 90%)';
  tip.hidden=true;
  canvas.parentElement!.append(tip);
  const title=document.createElement('strong');
  title.className='block text-sm text-cyan-300';
  const info=document.createElement('div');
  tip.append(title,info);
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(CONT_40.w,CONT_40.h,CONT_40.l),
    detailContainer(new THREE.MeshBasicMaterial({transparent:true,opacity:0.48,depthTest:false,depthWrite:false})));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(ghost.geometry),
    new THREE.LineBasicMaterial({color:0xffffff,transparent:true,depthTest:false,depthWrite:false}));
  ghost.renderOrder=100;
  edges.renderOrder=101;
  ghost.add(edges);
  const caster = new THREE.Raycaster();
  let start: {x:number;y:number;id:number;drag:boolean}|null=null;
  let weight=0;
  function clear(){
    if (ghost.parent) {ghost.removeFromParent();redraw();}
    tip.hidden=true;
    canvas.style.cursor='';
  }
  /** Tia từ mắt nhìn qua con trỏ, theo hệ tọa độ của tàu; null khi con trỏ ở ngoài khung hình. */
  function rayAt(e:PointerEvent){
    const {ship}=options();
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX-rect.left, y=e.clientY-rect.top;
    if(!ship || x<0 || y<0 || x>=rect.width || y>=rect.height) return null;
    camera.updateMatrixWorld();
    ship.updateWorldMatrix(true,false);
    caster.setFromCamera(new THREE.Vector2(2*x/rect.width-1,1-2*y/rect.height),camera);
    return {ray:caster.ray.applyMatrix4(ship.matrixWorld.clone().invert()),ship,rect,x,y};
  }
  function preview(e:PointerEvent){
    const state=store.getState().stowage;
    const {deckYAt}=options();
    const at=rayAt(e);
    const pick=at && pickStack(at.ray,state,deckYAt);
    if(!at || !pick){clear();return null;}
    const {ship,rect,x,y}=at;
    const {cargo:c,blocked}=pick;
    const port=PORTS.find(p=>p.id===c.port)!;
    const adding=state.mode==='add';
    if(!weight) weight=randomCargoWeight();
    const tonnes=adding && state.randomWeight ? weight : c.weight;
    if(ghost.parent!==ship) ship.add(ghost);
    ghost.position.set(rowCenterX(c.row),containerCenterHeight(c,deckYAt),cargoZ(c));
    ghost.scale.z=c.feet===20 ? 0.5 : 1;
    const cargoId = adding ? nextContainerId(cargoAfterLoading(state)) : c.id;
    labelCargo(ghost.material, cargoId);
    ghost.material.color.set(blocked?'#ef4444':adding?'#16e6ad':'#ffad33');
    const [bay,row,tier]=positionCodeSpaced(c).split(' ');
    title.textContent=carrierName(cargoId)+' · '+positionCode(c)+' · '+(c.zone==='hold'?'Trong hầm':'Trên boong');
    info.textContent='Bay '+bay+' · Row '+row+' · Tier '+tier+'\n'+(blocked?'Không thể xếp tại ô này':(adding?'Xếp':'Dỡ')+' container '+(c.feet??40)+' feet, '+tonnes.toFixed(1).replace('.',',')+' t, cảng dỡ '+port.name);
    info.style.whiteSpace='pre-line';
    tip.hidden=false;
    tip.style.left=Math.max(4,Math.min(x+16,rect.width-tip.offsetWidth-6))+'px';
    tip.style.top=Math.max(4,y+tip.offsetHeight+20>rect.height ? y-tip.offsetHeight-12 : y+16)+'px';
    canvas.style.cursor=blocked?'not-allowed':'pointer';
    redraw();
    return blocked ? null : c;
  }
  /** Bấm vào container mà chưa dỡ được thì nói lý do, như khi bấm trên sơ đồ bay. */
  function refusal(e:PointerEvent):string|null{
    const state=store.getState().stowage;
    if(state.mode!=='remove') return null;
    const busy=!!state.lift && !addingPicks(state.lift);
    const at=rayAt(e);
    const pick=at && pickStack(at.ray,busy ? {...state,lift:null} : state,options().deckYAt);
    if(!pick) return null;
    if(busy) return 'Chờ cẩu hoàn tất trước khi dỡ.';
    return isContainerAccessible({...state,containers:pickableCargo(state)},pick.cargo) ? null : 'Dỡ hàng phía trên hoặc trên nắp hầm trước.';
  }
  const down=(e:PointerEvent)=>{
    if(start) start.drag=true;
    else if(e.button===0 && e.isPrimary) start={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false};
  };
  const move=(e:PointerEvent)=>{
    if(start && Math.hypot(e.clientX-start.x,e.clientY-start.y)>4) start.drag=true;
    if(e.buttons || start) clear(); else preview(e);
  };
  const up=(e:PointerEvent)=>{
    const press=start;
    start=null;
    if(!press || press.drag || press.id!==e.pointerId || e.button!==0 || Math.hypot(e.clientX-press.x,e.clientY-press.y)>4) return;
    const reason=refusal(e);
    if(reason) store.dispatch(setNotice(reason));
    const c=preview(e);
    if(!c || reason) return;
    const state=store.getState().stowage;
    if(state.mode==='add'){
      if(state.randomWeight) store.dispatch(setNewWeight(weight));
      store.dispatch(loadAt({bay:c.bay,row:c.row,zone:c.zone,tier:c.tier,half:c.half}));
      weight=0;
    } else store.dispatch(dischargeContainer(c.id));
    clear();
  };
  const cancel=()=>{start=null;clear();};
  const listeners=new AbortController();
  const opts={signal:listeners.signal};
  canvas.addEventListener('pointerdown',down,opts);
  canvas.addEventListener('pointermove',move,opts);
  canvas.addEventListener('pointerup',up,opts);
  canvas.addEventListener('pointercancel',cancel,opts);
  canvas.addEventListener('pointerleave',clear,opts);
  canvas.addEventListener('wheel',clear,{...opts,capture:true});
  window.addEventListener('blur',cancel,opts);
  return ()=>{
    listeners.abort();
    clear();
    tip.remove();
    ghost.geometry.dispose();ghost.material.dispose();
    edges.geometry.dispose();edges.material.dispose();
  };
}
