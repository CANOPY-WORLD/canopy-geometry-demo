// Procedural finishes for district house calls. All drawing is local and deterministic.
(() => {
  const palette = {
    london_stock: ['#c1a383','#b99978','#c6a67c','#d3b898'],
    red_brick: ['#ae6b55','#aa6851','#ae735f','#934f3c'],
    stucco: ['#e9e1d5','#e3dbc9','#ded5c9','#eae5da','#d9cdb6'],
    portland_stone: ['#d9cbb5','#d1c7b2','#e2d6c2'],
    modern_clad: ['#adb3b0','#a2a5a4','#838c91','#c5c5be','#b2b1a9'],
    metal_clad: ['#b5b9ba','#abb4b9','#84939a','#879294'],
    concrete: ['#bcb7ac','#b4afa3','#a09e99'],
    glass: ['#70909a','#8199a9','#789099','#738793'],
    ragstone: ['#b0a796','#918779','#ab9e8e'],
    timber: ['#89644e','#7d5e48'], shop: ['#48645a','#41484a','#734b48','#394858','#54403d','#414939'],
    flat: ['#8f8b85','#828079','#797974'],
    slate: ['#68707a','#515960','#63696e'],
    clay: ['#a96047','#a55d42','#a6694f']
  };
  function finish(key) {
    let [kind,style,n] = key.split(':');
    if (kind==='shop') { n=style; style='shop' }
    const variant = Number(n||0), roof=kind==='roof', brick=['red_brick','london_stock'].includes(style);
    const w=roof?256:512, h=256, c=document.createElement('canvas');
    c.width=w; c.height=h;
    const g=c.getContext('2d');
    const rect=(x,y,a,b,t)=>{g.fillStyle=t;g.fillRect(x,y,a,b)};
    let seed=113+variant*89;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    rect(0,0,w,h,palette[style][variant]);
    if (brick || roof || ['ragstone','portland_stone','timber','metal_clad'].includes(style)) {
      let a=brick?10:roof?(style==='flat'?128:16):style==='metal_clad'?8:48;
      let b=brick?4:roof?(style==='flat'?64:8):style==='metal_clad'?256:16;
      for(let y=0;y<h;y+=b) for(let x=(y/b%2)*(-a/2);x<w;x+=a){
        rect(x,y,a-.65,b-.6,random()<.45?'rgba(22,21,18,'+random()*.12+')':'rgba(255,244,225,'+random()*.13+')');
        if (roof) rect(x,y,a,1,'#00000022');
      }
    }
    if (roof || kind==='plain')return c.toDataURL();
    const modern=['glass','modern_clad','concrete','metal_clad','shop'].includes(style);
    for(let floor=0;floor<2;floor++){
      const top=floor*128,base=top+128;
      if (!brick)rect(0,base-4,w,4,'#00000020');
      if (style==='stucco')rect(0,base-7,w,4,'#fff9eb');
      for(let col=0;col<4;col++){
        const width=style==='glass'?124:style==='metal_clad'?69:modern?102:variant%2?46:52;
        const height=style==='glass'?99:style==='metal_clad'?32:modern?71:68;
        const x=col*128+(128-width)/2,y=base-height-(style==='glass'?13:33);
        const frame=modern?'#3f4c52':variant===3?'#e4ddd1':'#f4eee3';
        if (!modern) {
          rect(x-6,y-6,width+12,height+12,'#39271f55');
          rect(x-6,y-7,width+12,6,brick?'#ccb194':'#f4eee2');
          rect(x-7,y+height+2,width+14,6,'#ede4d5');
          rect(x-7,y+height+8,width+14,3,'#00000042');
        }
        rect(x-2,y-2,width+4,height+4,frame);
        const pane=g.createLinearGradient(x,y,x+10,y+height);
        pane.addColorStop(0,modern?'#76909d':'#597081');pane.addColorStop(1,random()<.6?'#263743':'#34414c');
        rect(x,y,width,height,pane);
        if(random()<.35)rect(x,y,width,Math.floor(height*random()*.45),'#d8c9b7a0');
        if(random()<.28)rect(x,y,8,height,'#d3d4cb77');
        rect(x,y,width,4,'#00000038');
        rect(x+width/2-1,y,2,height,frame);
        if (!modern || variant%2)rect(x,y+height*.46,width,3,frame);
        if (modern) {
          rect(x+width/4,y,2,height,frame);rect(x+3*width/4,y,2,height,frame);
        } else if (variant%2) {
          rect(x,y+height*.22,width,1.4,frame);rect(x,y+height*.73,width,1.4,frame);
        }
      }
    }
    return c.toDataURL();
  }
  const finishes=globalThis.canopyFinishes??={};
  function register(key) {
    Object.defineProperty(finishes,key,{configurable:true,get(){
      const value=finish(key);
      Object.defineProperty(finishes,key,{value,configurable:true});
      return value;
    }});
  }
  for (const [style,values] of Object.entries(palette)) {
    const roof=['flat','slate','clay'].includes(style);
    values.forEach((_,i)=>register((roof?'roof:'+style:style==='shop'?'shop':'facade:'+style)+':'+i));
    if (!roof) register('plain:'+style);
  }
})();
