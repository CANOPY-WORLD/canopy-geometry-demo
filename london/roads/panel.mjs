import {label,level,layer} from './grade.mjs';
const $=id=>document.getElementById(id);
const pressed=(el,flag)=>el.setAttribute('aria-pressed',String(flag));
const compass=(a,b)=>['N','NE','E','SE','S','SW','W','NW'][
  Math.round(Math.atan2(b.x-a.x,b.y-a.y)*4/Math.PI+8)%8];
const speed=v=>!v?'Not mapped':/^\d+$/.test(v)?v+' km/h':v;
const directional=(t,key,format=v=>v)=>{
  const a=t[key+':forward'],b=t[key+':backward'];
  if(a||b)return (a?format(a):'Unknown')+' / '+(b?format(b):'Unknown')+' (fwd / back)';
  return t[key]?format(t[key]):'Not mapped';
};
export const nameOf=link=>link.t.name||link.t.ref||'Unnamed '+link.t.highway.replaceAll('_',' ');
export const distanceText=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(2)+' km';
export function attributes(link){
  const {t,way:{policy:p}}=link;
  const bearing=compass(link.start,link.end);
  const reverse=compass(link.end,link.start);
  const forward=p.direction===1;
  const back=p.direction===2;
  const inferred=p.inferred?' · inferred':'';
  const direction=forward||back?'One way · '+(back?reverse:bearing)+inferred:
    p.direction===3?'Two way'+inferred:'Not established';
  const car=link.arcs.length===0?'Restricted':link.arcs.length===1?'Open · '+compass(link.arcs[0].start,link.arcs[0].end):'Open';
  const access=p.access===null?car+' · inferred':car+' · '+p.access;
  return {name:nameOf(link),direction,access,speed:directional(t,'maxspeed',speed),lanes:directional(t,'lanes'),
    grade:level(link)===0&&t.tunnel==='building_passage'?'Building passage':label(level(link))};
}
const svg=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
const pin=svg('M12 22c3-4 8-8 8-13a8 8 0 1 0-16 0c0 5 5 9 8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z');
const swap=svg('M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4');
const cross=svg('M6 6l12 12M6 18 18 6');
const arrow=svg('M5 19v-7a4 4 0 0 1 4-4h10m-5-5 5 5-5 5');
const down=svg('m6 9 6 6 6-6');

export function makePanel(){
  const panel=document.createElement('section');
  panel.id='roadPanel';panel.hidden=true;
  panel.setAttribute('aria-label','Greater London roads');
  const toggle=document.createElement('button');
  toggle.id='roadToggle';
  toggle.setAttribute('aria-controls',panel.id);
  toggle.setAttribute('aria-expanded','false');
  toggle.innerHTML=arrow+'Roads';
  document.querySelector('#mapContext > div').append(toggle);
  $('mapContext').append(panel);
  panel.innerHTML=[
    '<header><div><small>GREATER LONDON</small><h2>Roads &amp; routing</h2></div>',
    '<button id="roadHome" title="Recenter on Tower Bridge" aria-label="Recenter on Tower Bridge">'+pin+'</button>',
    '<button id="roadFold" title="Minimise" aria-expanded="true" aria-label="Minimise road tools">'+down+'</button>',
    '<button id="roadClose" title="Close" aria-label="Close road tools">'+cross+'</button></header>',
    '<div class="modeChoices" role="group" aria-label="Road layer">',
    '<button data-road-mode="original">Original</button><button data-road-mode="vector">Vector</button>',
    '<button data-road-mode="network">Network</button></div>',
    '<div id="roadSummary" role="status" hidden></div>',
    '<div id="roadMessage" role="status" hidden></div>',
    '<button id="roadRetry" hidden>Retry roads</button>',
    '<div id="roadBody">',
    '<div id="roadLegend" hidden><span>Two way</span><span>One way</span><span>Restricted</span><span>Tunnel</span></div>',
    '<div class="roadTabs"><button id="roadInspect">Inspect</button><button id="roadDrive">'+arrow+'Drive</button></div>',
    '<section id="roadReadout"><p id="roadHint">Select a road to see its details.</p>',
    '<div id="roadInfo" hidden><div class="roadName"><strong id="linkName"></strong><span id="linkClass"></span></div>',
    '<dl><dt>Direction</dt><dd id="linkDirection"></dd><dt>Lanes</dt><dd id="linkLanes"></dd>',
    '<dt>Speed limit</dt><dd id="linkSpeed"></dd><dt>Car access</dt><dd id="linkAccess"></dd></dl>',
    '<div class="linkSource"><span id="linkLevel"></span><span id="sourceWay"></span></div>',
    '<code id="edgeID"></code><button id="otherRoad" hidden></button></div></section>',
    '<section id="trip" hidden><div class="endpoints">',
    '<button id="tripFrom"><b>A</b><span>Pick a start</span></button>',
    '<button id="tripTo"><b>B</b><span>Pick a destination</span></button>',
    '<button id="tripSwap" aria-label="Swap start and destination" title="Reverse trip">'+swap+'</button></div>',
    '<p id="tripInstruction" role="status"></p>',
    '<button id="tripLevel" hidden></button>',
    '<div id="tripResult" hidden><strong id="tripLength"></strong><span id="tripDetail"></span></div>',
    '<div class="tripActions"><button id="tripFrame">Fit route</button><button id="tripClear">Reset</button></div></section>',
    '<section class="tripExamples"><span>Try a drive</span><div>',
    '<button data-trip="0" title="Tower Bridge across two tiles">Cross tiles</button>',
    '<button data-trip="1" title="Boss Street one-way detour">One way</button>',
    '<button data-trip="2" title="Tooley Street under London Bridge">Underpass</button>',
    '<button data-trip="3" title="A trip across Greater London">Heathrow → Romford</button></div></section>',
    '<button id="roadClosure" role="switch" aria-checked="false"><span>Simulated closure<small>Tower Bridge · both ways · 13–15 GMT</small></span><i></i></button>',
    '<div class="roadFine">Car routes · 12 Dec 2026, 14:00 GMT<br>Estimated widths &amp; heights · no live traffic<br>',
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL 1.0 ↗</a></div>',
    '</div>'
  ].join('');
  const text=(id,s)=>{const el=$(id);if(el.textContent!==s)el.textContent=s;};
  function status(message,retry=false){
    text('roadMessage',message);
    $('roadMessage').hidden=!message;
    $('roadRetry').hidden=!retry;
  }
  function fold(flag){
    panel.scrollTop=0;
    panel.classList.toggle('small',flag);
    $('roadSummary').hidden=!flag;
    // A second drivable level must remain accessible while picking on a phone.
    $(flag?'roadSummary':'tripInstruction').after($('tripLevel'));
    $('roadFold').setAttribute('aria-expanded',String(!flag));
    $('roadFold').setAttribute('aria-label',flag?'Expand road tools':'Minimise road tools');
    $('roadFold').title=flag?'Expand':'Minimise';
  }
  function inspect(s){
    $('roadInfo').hidden=!s.selected;
    text('roadHint',s.notice||'Select a road to see its details.');
    if(!s.selected)return;
    const l=s.selected.link,a=attributes(l);
    text('linkName',a.name);
    text('linkClass',l.t.ref||l.t.highway.replaceAll('_',' '));
    text('linkDirection',a.direction);
    text('linkLanes',a.lanes);
    text('linkSpeed',a.speed);
    text('linkAccess',l.arcs.some(a=>s.closed.has(a.id))?'Closed · simulated':a.access);
    text('linkLevel',s.other&&layer(level(s.other.link))>0&&level(l)===0?'Below bridge':a.grade);
    text('sourceWay','OSM way '+l.way.id);
    text('edgeID',l.id);
    $('edgeID').title='Segment ID · OSM way, start node, end node';
    $('otherRoad').hidden=!s.other;
    if(s.other)text('otherRoad','Other level · '+nameOf(s.other.link));
  }
  function drive(s){
    for(const [name,key] of [['tripFrom','from'],['tripTo','to']]){
      const node=$(name),p=s[key];
      node.lastElementChild.textContent=p?nameOf(p.link):key==='from'?'Pick a start':'Pick a destination';
      node.title=p?'Reselect · snapped '+p.offset.toFixed(1)+' m · '+p.link.id:'Pick on the map';
      pressed(node,key===s.picking);
    }
    const r=s.result;

    if(s.alternate){
      const point=s.alternate.key==='from'?'A':'B';
      const {link}=s.alternate.hit;
      text('tripLevel',point+' · Switch to '+nameOf(link)+' ('+label(level(link)).toLowerCase()+')');
    }
    $('tripSwap').disabled=!s.from||!s.to;
    $('tripClear').disabled=!s.from&&!s.to;
    $('tripFrame').disabled=!r?.parts;
    $('tripResult').hidden=!r?.parts;
    if(!r?.parts){
      text('tripLength','');text('tripDetail','');
      $('tripLength').removeAttribute('title');
    }else{
      const diff=r.metres-(s.baseline?.metres??r.metres);
      text('tripLength',distanceText(r.metres));
      text('tripDetail',diff>.5?'Detour · +'+distanceText(diff):s.scenario||'Shortest driving distance');
      $('tripLength').title=r.metres.toFixed(1)+' metres';
    }
    const pick=s.picking==='from'?'a starting point':'a destination';
    const hint=s.picking?'Select '+pick+' on the map.':'Choose A or B to move either point.';
    const prefix=s.demo===2?'Dashes show the road beneath the bridge. ':s.demo===1?'The direct street runs the opposite way. ':'';
    text('tripInstruction',s.busy?'Finding a route…':s.notice||prefix+hint);
    $('tripInstruction').classList.toggle('issue',!!s.notice);
  }
  function render(s){
    for(const el of panel.querySelectorAll('[data-road-mode]'))pressed(el,el.dataset.roadMode===s.mode);
    for(const el of panel.querySelectorAll('[data-trip]'))pressed(el,+el.dataset.trip===s.demo);
    pressed($('roadInspect'),!s.drive);
    pressed($('roadDrive'),s.drive);
    $('roadLegend').hidden=s.mode!=='network';
    $('roadReadout').hidden=s.drive;
    $('trip').hidden=!s.drive;
    $('roadClosure').setAttribute('aria-checked',String(!!s.closed.size));
    $('roadBody').hidden=!s.g||s.mode==='original';
    $('tripLevel').hidden=!s.drive||!s.alternate||s.mode==='original';
    if(s.drive)drive(s);else inspect(s);
    const tip=s.busy?'Finding a route…':s.drive?s.result?.parts?distanceText(s.result.metres)+' · '+(s.closed.size?'Simulated closure':s.scenario||'Driving'):s.picking==='from'?'Choose a start':'Choose a destination':
      s.selected?nameOf(s.selected.link):'Select a road';
    text('roadSummary',s.mode==='original'?'Original basemap':s.notice||tip);
  }
  return {toggle,panel,render,status,fold};
}
