// Runs the auto-calibration search off the main thread.
importScripts('bank.js','listener.js','calibrate.js')
onmessage=e=>{
 try{postMessage({done:optimize(e.data,p=>postMessage({progress:p}))})}
 catch(err){postMessage({error:String(err&&err.message||err)})}
}
