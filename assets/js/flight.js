/* A route in local metres, heading and pitch in radians. Each segment
   shares the exact endpoint pose and velocity of the adjoining one. */
(function (L) {
  const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function pose(view,u,angle){
    const [x,y,z]=view.tgt, [a,b,c]=view.cam;
    const r=Math.hypot(x-a,y-b)*(1-.13*u);
    const h=Math.atan2(x-a,y-b)+angle*u;
    const dz=(c-z)*(1-.12*u);
    return [x-r*Math.sin(h),y-r*Math.cos(h),z+dz,h,-Math.atan2(dz,r)];
  }
  const velocity=(fn,u,dt=.0001)=>fn(u+dt).map((v,i)=>(v-fn(u-dt)[i])/(2*dt));
  const zero=[0,0,0,0,0];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  function bridge(a,b,va,vb,seconds,rise){
    const gap=b.map((v,i)=>i===3?delta(a[i],v):v-a[i]);
    return s=>{
      const u=s/seconds,k=u*u*(3-2*u);
      const v=a.map((p,i)=>p+gap[i]*k+seconds*u*(1-u)*((1-u)*va[i]-u*vb[i]));
      const lift=16*u*u*(1-u)*(1-u);
      v[2]+=rise*lift;
      v[4]+=(-.89-v[4])*lift*Math.min(rise/145,1);
      return v;
    };
  }
  function route(start,views,gentle){
    const legs=[];
    let p=start,vel=zero,time=0;
    function add(idx,phase,duration,point,exit){
      legs.push({idx,phase,from:time,duration,point});
      time+=duration;p=point(duration);vel=exit;
    }
    function fly(idx,phase,q,next){
      const d=distance(p,q),turn=Math.abs(delta(p[3],q[3]));
      const seconds=Math.max(2.6,turn*1.88,2.35+Math.sqrt(d)*.104);
      const rise=Math.min(380,Math.max(0,d*.43));
      add(idx,phase,seconds,bridge(p,q,vel,next,seconds,rise),next);
    }
    views.forEach((view,i)=>{
      const sec=i===0?3.6:4.8;
      const angle=(gentle?.21:.51)*(i===0?.68:1);
      const origin=i===0?0:-.5;
      const pan=s=>pose(view,origin+s/sec,angle);
      if(i>0||distance(p,pan(0))>.2||Math.abs(delta(p[3],pan(0)[3]))>.01||Math.abs(p[4]-pan(0)[4])>.01)
        fly(i,'fly',pan(0),velocity(pan,0));
      add(i,'pass',sec,pan,velocity(pan,sec));
    });
    fly(0,'return',pose(views[0],0,0),zero);
    function sample(t){
      const leg=legs.find(x=>t<x.from+x.duration)||legs[legs.length-1];
      const dt=Math.min(leg.duration,Math.max(0,t-leg.from));
      return {idx:leg.idx,phase:leg.phase,fraction:dt/leg.duration,point:leg.point(dt)};
    }
    function derivative(t){
      const a=Math.max(0,t-.0001),b=Math.min(time,t+.0001);
      const p=sample(a).point,q=sample(b).point;
      return q.map((v,i)=>(i===3?delta(p[i],v):v-p[i])/(b-a));
    }
    return {seconds:time,sample,legs,velocity:derivative};
  }
  L.flight={route,bridge,distance,delta};
})(window.LUOJIA);
