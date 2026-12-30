// Local metres, +Z towards the door. Finish is independent of the pickable
// building so swapping the BK-11 GLB cannot remove it or register a new target.
export function shelterFinish(T,shed,detail){
  const pos=[],rgb=[],uv=[];
  let seed=shed?821:349;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  let roofing=false;
  const dye=new T.Color();
  const vertex=([x,y,z],light)=>{
    pos.push(x,y,z);
    // Baked ambient occlusion in linear space. Leave sun-facing mid-wall
    // warm, with a broad transition into the deep roof overhang.
    if(!roofing){
      const smooth=t=>t*t*(3-2*t);
      const foot=Math.min(1,y/.32);
      const eave=Math.min(1,Math.max(0,(y-1.28)/.97));
      light*=(.29+.71*smooth(foot))*(1-.82*smooth(eave));
    }
    rgb.push(dye.r*light,dye.g*light,dye.b*light);
    uv.push(.72*(x+z),.72*y);
  };
  function face(c,a,b,d,e,light=1){
    dye.setHex(c);
    for(const p of [a,b,d,a,d,e])vertex(p,light);
  }
  const cane=0xaa7742,bark=0x784522,rope=0xdeba79;
  function wall(origin,normal,start,end,top,inside=false){
    const [nx,nz]=normal;
    const at=(u,h,v)=>[origin[0]+nz*u+nx*v,h,origin[1]-nx*u+nz*v];
    function pole(u,y,v,length,r,c,horizontal=false,n=detail?6:4){
      const point=(i,t)=>{
        const angle=2*Math.PI*i/n;
        const d=r*Math.cos(angle);
        return at(u+(horizontal?t:d),y+(horizontal?d:t),v+r*Math.sin(angle));
      };
      for(let i=0;i<n;i++)face(c,point(i,0),point(i+1,0),point(i+1,length),point(i,length));
    }
    const span=end-start,depth=shed ? .067 : .10;
    const bays=Math.round(span/.56),width=span/bays;
    const base=shed ? .10 : .012;
    // The clay skin is broken into softly bowed bays, with shallow recesses
    // beside the uprights and deeper ochre patches at the foot.
    const heights=[base,.22,.55,1.25,1.71,2.04,top];
    for(let j=0;j<bays;j++){
      const left=start+j*width;
      const bulge=.012+noise()*.023;
      const panel=(i,h)=>at(left+width*i/2,h,depth+(i===1?bulge+.004*Math.sin(h*6+j):0));
      for(let k=1;k<heights.length;k++){
        const y=heights[k-1],h=heights[k];
        for(let i=0;i<2;i++)face(shed?0x936539:0xd2a36b,
          panel(i,y),panel(i+1,y),panel(i+1,h),panel(i,h),(.94+noise()*.1)*(inside ? .62 : 1));
      }
    }
    // Expose the woven split bamboo in alternating courses. Each strip
    // actually passes in front of one stake and behind the next.
    const courses=shed?25:5;
    if(!inside){
      const count=bays*(detail?3:1);
      for(let j=1;j<count;j++)pole(start+j*span/count,.29,depth+.066,
        shed?1.89:.49,.013,bark,false,5);
      for(let row=0;row<courses;row++){
        const y=.30+row*(shed ? .075 : .088);
        const edge=(i,rise)=>at(start+i*span/count,y+.009*Math.sin(i*1.9+row*.48)+rise,
          depth+.066+((i+row)%2?-.024:.024));
        for(let i=0;i<count;i++)face([0xc99450,0xb67f43,0xd4a35d,0xc28e50][row%4],
          edge(i,0),edge(i+1,0),edge(i+1,.066),edge(i,.066),.89+noise()*.19);
      }
    }
    const rails=shed?[.23,1.17,2.23]:[.25,.77,1.86,2.34];
    for(const y of rails)pole(start,y,depth+.099,span,.043,cane,true);
    for(let j=0;j<=bays;j++){
      const u=start+width*j;
      pole(u,base,depth+.044,top-base,j===0||j===bays ? .069 : .052,bark);
      if(detail&&!inside&&j%2===1){
        for(const y of rails){
          for(const dy of [-.018,.018])pole(u-.055,y+dy,depth+.143,.11,.011,rope,true,5);
        }
      }
    }
  }
  wall([0,-1.85],[0,1],-2.4,2.4,shed?2.42:2.58,!shed);
  wall([0,-1.85],[0,-1],-2.4,2.4,shed?2.42:2.58);
  if(!shed){
    wall([0,1.85],[0,1],-2.42,-.86,2.58);
    wall([0,1.85],[0,1],.86,2.42,2.58);
    wall([-2.45,0],[-1,0],-1.82,1.82,2.58);
    // Keep the high and low models' side window clear.
    for(const side of [-1,1]){
      wall([2.45,side*1.19],[1,0],-.63,.63,2.58);
    }
  }
  // Heavier paired posts, stone sockets and bound lintel. Nothing projects
  // inside the 1.32 m clear width or below the 2.08 m lintel.
  const jamb=shed?2.45:.795;
  for(const side of [-1,1]){
    const x=side*jamb;
    const ring=(i,y,r)=>[x+r*Math.cos(i*Math.PI/5),y,1.929+r*Math.sin(i*Math.PI/5)];
    function shaft(y,h,r,c){
      for(let i=0;i<10;i++)face(c,ring(i,y,r),ring(i+1,y,r),ring(i+1,h,r),ring(i,h,r));
    }
    shaft(0,2.59,.116,0x825031);
    shaft(0,.19,.135,0x826b55);
    for(const h of [.22,1.86,2.24])for(let i=0;i<3;i++)shaft(h+i*.025,h+i*.025+.019,.129,rope);
  }
  if(!shed){
    const beam=(x,y,z)=>[x,y,1.85+z];
    for(const [y,z,h,d] of [[2.08,-.1,2.08,.20],[2.08,.20,2.26,.20],[2.26,.20,2.3,.13],[2.3,.13,2.59,.13]])
      face(y>=2.3?0xad7643:bark,beam(-.95,y,z),beam(.95,y,z),beam(.95,h,d),beam(-.95,h,d));
  }
  // Closed bundles at the drip edge. Each has a sloping top, a deep cut
  // end and a dark underside. A second staggered course breaks the seam.
  roofing=true;
  for(const s of [-1,1]){
    const count=detail?42:23;
    for(let i=0;i<count;i++){
      const left=6.38*i/count-3.19,right=left+6.38/count+.013;
      const clear=Math.abs((left+right)/2)<1.5;
      const z=2.68+.16*noise(),end=clear?2.19+.1*noise():2.055+.19*noise();
      const tint=[0xc89145,0xc28d4c,0xdba958,0xbb8041,0xd1a055][i%5];
      const uneven=.075*noise(),lift=.072*noise();
      const section=(x,k)=>[
        [x,2.83+lift,2.12*s],
        [x,end+.17+uneven*k,(z+.023*k)*s],
        [x,end-.025*k,(z-.055)*s],
        [x,2.56,2.04*s]
      ];
      const a=section(left,0),b=section(right,1);
      for(let j=0;j<4;j++){
        const next=(j+1)%4;
        face(tint,a[j],b[j],b[next],a[next],[1,.73,.36,.47][j]);
      }
      face(tint,...a,.69);face(tint,...b,.69);
      // Loose straw tips vary in both length and direction. No straight
      // alpha-cut silhouette, even from below the eaves.
      for(let j=0;j<(detail?6:3);j++){
        const x=left+(right-left)*noise(),drift=(noise()-.5)*.09;
        const tip=Math.max(clear?2.09:1.87,end-.032-noise()*.19);
        const cap=(z+.04)*s,foot=(z+.075*noise())*s;
        face(j%2?0xe2b568:tint,[x-.021,end+.22,cap],[x+.021,end+.22,cap],
          [x+drift+.005,tip,foot],[x+drift-.005,tip+.016,foot],.81+noise()*.29);
      }
      if(detail){
        const cut=2.64+noise()*.15;
        face(tint,[left,3.35,1.58*s],[right,3.35,1.58*s],
          [right,cut,2.34*s],[left,cut+.054,2.32*s],.89+noise()*.22);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [key,a,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(a,n));
  geometry.computeVertexNormals();
  return geometry;
}

// Tileable clay and straw dust. Interpolate independent random lattices
// instead of repeating the strong longitudinal grain of a wooden beam.
export function plasterGrain(){
  const tile=new Uint8ClampedArray(256*256),field=new Float32Array(tile.length);
  let state=879;
  const sample=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)-.5;
  for(const [n,weight] of [[5,30],[14,28],[48,23],[96,16]]){
    const grid=Float32Array.from({length:n*n},sample);
    const at=(u,v)=>grid[(v%n)*n+u%n];
    for(let y=0,k=0;y<256;y++){
      const v=y*n/256,j=Math.floor(v),b=v-j;
      for(let x=0;x<256;x++,k++){
        const u=x*n/256,i=Math.floor(u),a=u-i;
        field[k]+=weight*((at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)
          +(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b);
      }
    }
  }
  for(let i=0;i<tile.length;i++)tile[i]=227+field[i]+sample()*37;
  return tile;
}
