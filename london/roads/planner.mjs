// Keep pins local to the UI. Never clone a neighbourhood or include
// viewport coordinates in a data request.
const pin=p=>({id:p.link.id,index:p.link.index,f:p.f});
export function planner(){
  let worker,serial=0,waiting;
  function cancel(){
    if(waiting)waiting.resolve(null);
    waiting=null;
  }
  function failed(){
    worker?.terminate();
    worker=null;
    waiting?.reject(Error('Could not open routing data'));
    waiting=null;
  }
  function calculate(catalog,from,to,closed){
    cancel();
    return new Promise((resolve,reject)=>{
      const id=++serial;
      waiting={id,resolve,reject};
      if(!worker){
        worker=new Worker(new URL('./driver.mjs',import.meta.url),{type:'module'});
        worker.onerror=worker.onmessageerror=failed;
        worker.onmessage=({data})=>{
          if(data.id!==waiting?.id)return;
          if(data.error){failed();return;}
          waiting.resolve(data);
          waiting=null;
        };
      }
      const {network,turns}=catalog;
      worker.postMessage({id,from:pin(from),to:pin(to),closed:[...closed],network,turns});
    });
  }
  return {calculate,cancel};
}
