// Local metres, +X east, +Y north. Collision is independent of the streamed tile cut.
(function (L) {
  'use strict';
  const stride=10, cell=120, cols=512, bias=256;
  const bin=(a,b)=>(a+bias)+(b+bias)*cols;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  async function loadMesh(build,layers) {
    const r=await fetch('assets/walk.bin?v='+encodeURIComponent(build));
    if(!r.ok)throw Error('walk.bin '+r.status);
    const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(!raw.byteLength || raw.byteLength%20)throw Error('Invalid contact mesh');
    const v=new Int16Array(raw);
    // Compact two-pass grid. A wall is also indexed in cells within the body radius.
    const start=new Uint32Array(cols*cols+1);
    const yieldFrame=()=>new Promise(done=>requestAnimationFrame(done));
    let indices;
    for(let pass=0;pass<2;pass++){
      for(let i=0;i<v.length;i+=stride){
        const x=v[i+1],y=v[i+2],r=v[i]===4?4:0;
        const x0=Math.floor((x+Math.min(0,v[i+4],v[i+7])-r)/cell);
        const x1=Math.floor((x+Math.max(0,v[i+4],v[i+7])+r)/cell);
        const y0=Math.floor((y+Math.min(0,v[i+5],v[i+8])-r)/cell);
        const y1=Math.floor((y+Math.max(0,v[i+5],v[i+8])+r)/cell);
        for(let j=y0;j<=y1;j++)for(let k=bin(x0,j);k<=bin(x1,j);k++){
          if(!pass)start[k]++;
          else indices[--start[k]]=i;
        }
        if(i%600000===0)await yieldFrame();
      }
      if(!pass){
        for(let j=1;j<start.length;j++)start[j]+=start[j-1];
        indices=new Uint32Array(start[start.length-1]);
      }
    }
    // Separate stacked decks. Step onto nearby surfaces, keep high roofs
    // overhead, and reject unsupported ground, water, walls and abrupt drops.
    return function sample(x,y,feet=NaN,head=1.74) {
      const px=x*10,py=y*10;
      const k=bin(Math.floor(px/cell),Math.floor(py/cell));
      const spawn=!Number.isFinite(feet);
      let base=-Infinity,ground=-Infinity,deck=-Infinity,ceiling=Infinity,roof=false;
      for(let j=start[k];j<start[k+1];j++){
        const i=indices[j],kind=v[i],dx=px-v[i+1],dy=py-v[i+2];
        const ax=v[i+4],ay=v[i+5],bx=v[i+7],by=v[i+8];
        const z=v[i+3],za=v[i+6],zb=v[i+9];
        if((kind===2&&!layers.traffic)||(kind===3&&!layers.heroes&&!layers.ctx))continue;
        if(kind===4){
          if(spawn||z+Math.max(0,za,zb)<(feet+.5)*100||z+Math.min(0,za,zb)>(feet+head)*100)continue;
          const da=ax*ax+ay*ay,db=bx*bx+by*by;
          const u=da>db?ax:bx,w=da>db?ay:by;
          const a=clamp((dx*u+dy*w)/Math.max(1,da,db),0,1);
          if((dx-u*a)**2+(dy-w*a)**2<3.1**2)return null;
          continue;
        }
        const det=ax*by-ay*bx;
        if(!det)continue;
        const s=(dx*by-dy*bx)/det,t=(dy*ax-dx*ay)/det;
        if(s<-.00001||t<-.00001||s+t>1.00001)continue;
        const h=(z+s*za+t*zb)/100;
        if(kind===0)base=Math.max(base,h);
        if(kind===3&&spawn){roof=true;continue}
        if(kind!==3)ground=Math.max(ground,h);
        if(!spawn){
          if(h<=feet+.54)deck=Math.max(deck,h);
          else ceiling=Math.min(ceiling,h);
        }
      }
      if(spawn)return roof||!Number.isFinite(ground)?null:{z:ground};
      if(!Number.isFinite(deck)||feet-deck>1.36||ceiling<deck+head+.05)return null;
      if(base>deck+.55 && base<feet+head+.15)return null;
      return {z:deck,ceiling};
    };
  }
  function landing(sample,cam) {
    const [x,y,z,yaw,pitch]=cam,dx=Math.sin(yaw),dy=Math.cos(yaw);
    let range=clamp((z-37)/Math.max(.25,-Math.tan(pitch)),8,5200);
    for(let i=0;i<3;i++){
      const g=sample(x+dx*range,y+dy*range);
      if(g)range=clamp((z-g.z)/Math.max(.25,-Math.tan(pitch)),8,5200);
    }
    // Avoid interior light wells on the terraced hillside and under the gates.
    const tx=x+dx*range,ty=y+dy*range;
    const porches=[
      [0,-32,.03,.14,69],
      [-549,-776,.90,.09,46],
      [430,-436,Math.PI,.13,55]
    ];
    const gate=porches[1];
    const nearby=porches.filter(([u,v,a,b,r])=>Math.hypot(tx-u,ty-v)<r);
    for(const [cx,cy,angle,look,radius] of [...nearby,[tx,ty,yaw,0,0],gate]){
      for(let r=radius?0:7;r<(radius?6:134);r+=2)for(const sign of [0,-.49,.49,-1.1,1.1,Math.PI]){
        const a=angle+sign,bx=cx-Math.sin(a)*r,by=cy-Math.cos(a)*r;
        const g=sample(bx,by);
        if(!g||!sample(bx,by,g.z))continue;
        const safe=[[0,1],[1,0],[0,-1],[-1,0]].every(([u,v])=>{
          const h=sample(bx+u,by+v,g.z);
          return h&&Math.abs(h.z-g.z)<.43;
        });
        if(!safe)continue;
        if(!radius&&![2,4,6].every(d=>sample(bx+d*Math.sin(a),by+d*Math.cos(a),g.z)))continue;
        return {x:bx,y:by,z:g.z,yaw:a,pitch:look};
      }
    }
    throw Error('No safe entry');
  }
  L.createWalk=function({app,state,liveCamera,move,prepare,toast}) {
    const panel=document.getElementById('walkHUD'),status=document.getElementById('walkStatus');
    const exit=document.getElementById('walkExit'),keys=new Set(),pad=new Map();
    const valid=new Set(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','KeyC','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
    let mesh,player,back,request=0,loading=false,drag,frame,last,dirty=false,origin;
    const active=()=>!!player||loading;
    function clear(){keys.clear();pad.clear();drag=null}
    function stance(){return keys.has('KeyC')||[...pad.values()].includes('KeyC')}
    function jump(){
      if(player&&player.grounded&&!stance()){
        player.grounded=false;player.vz=4.32;
      }
    }
    function draw(){
      const p=player;
      move(p.x,p.y,p.z+p.eye,p.yaw,p.pitch);
      const text=!p.grounded?'腾空':p.eye<1.32?'蹲下':keys.has('ShiftLeft')||keys.has('ShiftRight')?'快行':'步行';
      if(status.textContent!==text)status.textContent=text;
      dirty=false;
    }
    function tick(now){
      const p=player;
      if(!p)return;
      const dt=clamp((now-last)/1000,0,.075);
      last=now;
      const pressed=k=>Number(keys.has(k)||[...pad.values()].includes(k));
      const sideways=pressed('KeyD')-pressed('KeyA'),forward=pressed('KeyW')-pressed('KeyS');
      const turn=pressed('ArrowRight')-pressed('ArrowLeft'),tilt=pressed('ArrowUp')-pressed('ArrowDown');
      const low=stance(),eye=low?1.02:1.67;
      if(tilt||turn){
        p.yaw+=dt*turn*1.8;p.pitch=clamp(p.pitch+dt*tilt*1.2,-1.33,1.32);dirty=true;
      }
      const dist=dt*(low?1.43:pressed('ShiftLeft')||pressed('ShiftRight')?5.2:2.8)/Math.max(1,Math.hypot(forward,sideways));
      const dx=dist*(forward*Math.sin(p.yaw)+sideways*Math.cos(p.yaw));
      const dy=dist*(forward*Math.cos(p.yaw)-sideways*Math.sin(p.yaw));
      if(dx||dy||!p.grounded||p.eye!==eye){
        const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.12),Math.ceil(dt*90));
        for(let step=0;step<steps;step++){
          const h=dt/steps;
          const newEye=p.eye+clamp(eye-p.eye,-h*4.2,h*4.2);
          const canStand=mesh(p.x,p.y,p.floor,newEye+.11);
          if(canStand&&p.z+newEye+.1<canStand.ceiling)p.eye=newEye;
          const tryMove=(x,y)=>{
            const contact=mesh(x,y,p.floor,p.eye+.11);
            if(!contact||contact.ceiling<p.z+p.eye+.12||contact.z<p.z-1.45)return false;
            p.x=x;p.y=y;p.floor=contact.z;p.ceiling=contact.ceiling;return true;
          };
          if(!tryMove(p.x+dx/steps,p.y+dy/steps)){
            if(dx)tryMove(p.x+dx/steps,p.y);
            if(dy)tryMove(p.x,p.y+dy/steps);
          }
          if(p.grounded&&p.floor>=p.z-.28)p.z=p.floor;
          else{
            p.vz-=9.81*h;p.z+=p.vz*h;
            if(p.z>p.ceiling-p.eye-.12){p.z=p.ceiling-p.eye-.12;p.vz=0}
            p.grounded=p.z<=p.floor;
            if(p.grounded){p.z=p.floor;p.vz=0}
          }
        }
        dirty=true;
      }
      if(dirty)draw();
      frame=requestAnimationFrame(tick);
    }
    function leave(){
      if(!active())return;
      request++;loading=false;
      cancelAnimationFrame(frame);clear();player=null;
      panel.hidden=true;app.classList.remove('walking');
      if(back){
        const {viewer}=state;
        viewer.scene.screenSpaceCameraController.enableInputs=back.controls;
        Object.assign(viewer.camera.frustum,{near:back.near,fov:back.fov});
        move(...back.pose,back.roll);
        back=null;
      }
      origin?.focus({preventScroll:true});
    }
    async function enter(button){
      if(active()||!state.entered||!state.viewer)return;
      if(!state.layers.env){toast('请先在图层中打开地面与水系');return}
      origin=button;prepare();
      const {viewer}=state,c=viewer.camera,cc=viewer.scene.screenSpaceCameraController;
      const n=++request;
      back={controls:cc.enableInputs,near:c.frustum.near,fov:c.frustum.fov,pose:liveCamera(),roll:c.roll};
      cc.enableInputs=false;
      panel.hidden=false;app.classList.add('walking');loading=true;status.textContent='定位中…';
      document.activeElement?.blur();
      try{
        const sample=mesh||await loadMesh(state.meta.buildId,state.layers);
        if(n!==request)return;
        mesh=sample;
        const pt=landing(mesh,back.pose);
        if(Math.hypot(pt.x-back.pose[0],pt.y-back.pose[1])>1800 && pt.x===-549)
          toast('附近没有可步行地面，已从校门广场出发');
        player={...pt,floor:pt.z,ceiling:Infinity,vz:0,grounded:true,eye:1.67};
        c.frustum.near=.065;c.frustum.fov=1.27;
        loading=false;draw();last=performance.now();frame=requestAnimationFrame(tick);
      }catch(e){
        if(n!==request)return;
        console.warn('Ground navigation',e);leave();toast('无法加载步行地面，已返回浏览模式');
      }
    }
    for(const button of document.querySelectorAll('[data-walk]'))button.addEventListener('click',()=>enter(button));
    exit.addEventListener('click',leave);
    function key(e){
      if(!active())return;
      if(e.code==='Escape'){e.preventDefault();leave();e.stopImmediatePropagation();return}
      if(e.type==='keyup')keys.delete(e.code);
      if(!valid.has(e.code)||e.ctrlKey||e.metaKey||e.altKey)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.type==='keyup')return
      if(player&&!e.repeat){keys.add(e.code);if(e.code==='Space')jump()}
    }
    window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
    window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    const look=document.getElementById('walkLook');
    look.addEventListener('pointerdown',e=>{
      if(!player||drag)return;
      look.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    look.addEventListener('pointermove',e=>{
      if(!player||drag?.id!==e.pointerId)return;
      const sensitivity=e.pointerType==='touch' ? .0062 : .0043;
      player.yaw+=(e.clientX-drag.x)*sensitivity;
      player.pitch=clamp(player.pitch-(e.clientY-drag.y)*sensitivity,-1.33,1.32);
      drag.x=e.clientX;drag.y=e.clientY;dirty=true;
    });
    look.addEventListener('lostpointercapture',()=>drag=null);
    for(const b of panel.querySelectorAll('[data-move]')){
      b.addEventListener('pointerdown',e=>{
        if(!player)return;
        e.preventDefault();b.setPointerCapture(e.pointerId);
        pad.set(e.pointerId,b.dataset.move);
        if(b.dataset.move==='Space')jump();
      });
      b.addEventListener('lostpointercapture',e=>pad.delete(e.pointerId));
    }
    return {active,leave,enter,snapshot:()=>player?{...player}:null};
  };
})(window.LUOJIA);
