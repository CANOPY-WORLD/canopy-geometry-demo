import {level,plane,altitude} from './grade.mjs';
import {covers} from './catalog.mjs';
import {slice} from './network.mjs';

export function overlay({T,camera,config,elevation,canvas}){
  const out=document.getElementById('roadOverlay'),ctx=out.getContext('2d');
  const vector=new T.Vector3();
  let w,h;
  const project=(g,p)=>{
    const z=altitude(g,p.x,p.y,plane(p.x,p.y,elevation),config.scale,elevation);
    vector.set(p.x,p.y,z+.16).project(camera);
    return [(vector.x+1)*w*.5,(1-vector.y)*h*.5];
  };
  function line(path,colour,width,dash=[]){
    if(path.length<2)return;
    ctx.beginPath();
    ctx.moveTo(...path[0]);
    for(let i=1;i<path.length;i++)ctx.lineTo(...path[i]);
    ctx.lineWidth=width;
    ctx.strokeStyle=colour;
    ctx.setLineDash(dash);
    ctx.stroke();
  }
  function dot([x,y],colour,r,border){
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fillStyle=colour;
    ctx.fill();
    if(border){ctx.strokeStyle=border;ctx.lineWidth=1.25;ctx.setLineDash([]);ctx.stroke();}
  }
  // Place arrows by pixel distance along the polyline, including bends.
  function arrows(points,direction,colour,size,spacing){
    let total=0;
    const lengths=[];
    for(let i=1;i<points.length;i++){
      const d=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
      total+=d;lengths.push(d);
    }
    if(total<size*4)return;
    const count=Math.ceil(total/spacing);
    let next=total/(2*count);
    for(let j=0;j<lengths.length;j++){
      const a=points[j],b=points[j+1],d=lengths[j];
      if(!d)continue;
      const dx=(b[0]-a[0])/d,dy=(b[1]-a[1])/d;
      while(next<d){
        const x=a[0]+dx*next,y=a[1]+dy*next;
        const u=dx*direction*size,v=dy*direction*size;
        line([[x-u*.74-v*.74,y-v*.74+u*.74],[x+u*.6,y+v*.6],
          [x-u*.74+v*.74,y-v*.74-u*.74]],colour,Math.max(1.7,size*.38));
        next+=total/count;
      }
      next-=d;
    }
  }
  function pin(hit,name,colour){
    const [x,y]=project(level(hit.link),hit);
    dot([x,y],colour,4,'#fff');
    ctx.save();
    ctx.translate(x,y-20);
    ctx.shadowColor='#0c223d66';
    ctx.shadowBlur=6;ctx.shadowOffsetY=2;
    dot([0,0],colour,13,'white');
    ctx.shadowBlur=ctx.shadowOffsetY=0;
    ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='700 14px system-ui';ctx.fillText(name,0,0);
    ctx.restore();
  }
  function network(g,view){
    const xs=view.corners.map(c=>c[0]),ys=view.corners.map(c=>c[1]);
    const u=Math.min(...xs)-42,v=Math.min(...ys)-42,a=Math.max(...xs)+42,b=Math.max(...ys)+42;
    const lines=[],joints=new Map(),near=view.span<1800;
    for(const link of g.links){
      if(!link)continue;
      const [x0,y0,x1,y1]=link.bounds;
      if(x1<u||x0>a||y1<v||y0>b)continue;
      const grade=level(link);
      const points=link.path.map(p=>project(grade,p));
      const ok=!!link.arcs.length;
      const colour=!ok?'#7d3f5499':grade===5?'#56439e':grade?'#174988':'#006b61';
      const dash=!ok?[2,5]:grade===5?[7,4]:[];
      lines.push({points,link,grade,colour,dash});
      if(near&&ok)for(const n of [link.start,link.end])
        if(n.degree>=3&&n.through)joints.set(n.id,project(grade,n));
    }
    lines.sort((a,b)=>(a.grade===5?-1:a.grade)-(b.grade===5?-1:b.grade));
    for(const {link,points,grade,colour,dash} of lines){
      if(link.arcs.length)line(points,'#fffff5d4',near?5:3.5,dash);
      line(points,colour,near?2.3:1.6,dash);
      if(link.arcs.length===1&&near)arrows(points,link.arcs[0].dir,colour,5,65);
    }
    for(const point of joints.values())dot(point,'white',2.35,'#145c55');
  }
  function sections(link,a,b){
    const g=level(link),spans=covers[link.id]||[];
    const middle=spans.flat().filter(f=>Math.min(a,b)<f&&f<Math.max(a,b));
    const stops=[a,...(a<=b?middle:middle.reverse()),b];
    return stops.slice(1).map((to,j)=>{
      const from=stops[j],m=(from+to)/2;
      const under=g===5||spans.some(([p,q])=>p<=m&&m<=q);
      return {under,points:slice(link,from,to).map(p=>project(g,p))};
    });
  }
  function highlight(parts,colour,direction){
    const list=[];
    for(const {link,a,b} of parts)for(const piece of sections(link,a,b)){
      const last=list.at(-1);
      if(last&&last.under===piece.under)last.points.push(...piece.points);
      else list.push(piece);
    }
    for(const {points,under} of list){
      const dash=under?[5,5]:[];
      if(under)line(points,'#fffef999',3.6);
      else line(points,'#10274155',10);
      line(points,'#fffef8',under?6.6:8.3,dash);
      line(points,colour,under?4.1:5.6,dash);
      if(direction&&!under)arrows(points,direction,'white',3.5,78);
    }
  }
  function update(view,state){
    const {g,mode,closed,selected,from,to,result,baseline}=state;
    out.hidden=!g||view.regional||mode==='original'||(!selected&&!from&&!to&&mode!=='network'&&!closed.size);
    if(out.hidden)return;
    w=canvas.clientWidth;h=canvas.clientHeight;
    const ratio=Math.min(window.devicePixelRatio,2);
    if(out.width!==Math.round(w*ratio)||out.height!==Math.round(h*ratio)){
      out.width=Math.round(w*ratio);out.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.lineCap=ctx.lineJoin='round';
    ctx.save();
    const [x0,y0,x1,y1]=g.bounds;
    const boundary=[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]].map(([x,y])=>project(0,{x,y}));
    ctx.beginPath();
    for(const p of boundary)ctx.lineTo(...p);
    ctx.closePath();ctx.clip();
    if(mode==='network')network(g,view);
    const trace=r=>{
      const points=[];
      for(const part of r.parts){
        const l=part.arc.link;
        for(const p of slice(l,part.a,part.b))points.push(project(level(l),p));
      }
      return points;
    };
    if(baseline?.parts&&result?.parts&&baseline.metres+.5<result.metres)
      line(trace(baseline),'#693e2dd9',3.5,[5,7]);
    if(selected){
      const l=selected.link,points=l.path.map(p=>project(level(l),p));
      const colour='#0858bc';
      highlight([{link:l,a:0,b:1}],colour,l.arcs.length===1?l.arcs[0].dir:0);
      for(const p of [points[0],points.at(-1)])dot(p,'white',3.5,colour);
      dot(project(level(l),selected),colour,5.6,'white');
    }
    if(result?.parts){
      highlight(result.parts.map(p=>({link:p.arc.link,a:p.a,b:p.b})),'#095cd7',1);
    }
    if(closed.size)for(const link of g.links){
      if(!link?.arcs.some(a=>closed.has(a.id)))continue;
      const points=link.path.map(p=>project(level(link),p));
      line(points,'#fffcf0',8);
      line(points,'#bc4425',5,[5,4]);
    }
    ctx.restore();
    if(from)pin(from,'A','#0c6552');
    if(to)pin(to,'B','#123e80');
  }
  return update;
}
