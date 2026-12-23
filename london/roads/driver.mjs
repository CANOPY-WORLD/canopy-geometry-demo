// The large graph is loaded only for a trip and stays off the render thread.
import {readData} from './files.mjs';
import {buildRouter} from './route.mjs';
let ready;
self.onmessage=async({data:{id,from,to,closed,network,turns}})=>{
  try{
    if(!ready)ready=Promise.all([readData(network),readData(turns)])
      .then(([bytes,rules])=>buildRouter(bytes,rules));
    const graph=await ready;
    const result=graph.route(from,to,{closed});
    const baseline=closed.length&&result.parts?graph.route(from,to):null;
    self.postMessage({id,result,baseline});
  }catch{
    ready=null;
    self.postMessage({id,error:true});
  }
};
