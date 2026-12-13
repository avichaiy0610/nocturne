class PianoInput extends AudioWorkletProcessor{
 constructor(){super();this.buf=new Float32Array(1024);this.j=0}
 process(inputs){let d=inputs[0][0];if(d)for(let i=0;i<d.length;i++){this.buf[this.j++]=d[i];if(this.j===this.buf.length){this.port.postMessage({data:this.buf,end:1000*(currentTime+(i+1)/sampleRate)});this.j=0}}return true}
}
registerProcessor('piano-input',PianoInput)
