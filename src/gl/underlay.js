import vertexSource from './underlay.vert.glsl?raw';
import fragmentSource from './underlay.frag.glsl?raw';
export const HARDWARE_STATES=Object.freeze({ACTIVE:'ACTIVE',SIMULATOR:'SIMULATOR ACTIVE',RESTRICTED:'RESTRICTED'});
function shader(gl,type,source){const value=gl.createShader(type);gl.shaderSource(value,source);gl.compileShader(value);if(!gl.getShaderParameter(value,gl.COMPILE_STATUS)){const reason=gl.getShaderInfoLog(value);gl.deleteShader(value);throw new Error(reason||'SHADER_COMPILE_FAILED');}return value;}
function program(gl){const vertex=shader(gl,gl.VERTEX_SHADER,vertexSource),fragment=shader(gl,gl.FRAGMENT_SHADER,fragmentSource),linked=gl.createProgram();gl.attachShader(linked,vertex);gl.attachShader(linked,fragment);gl.linkProgram(linked);gl.deleteShader(vertex);gl.deleteShader(fragment);if(!gl.getProgramParameter(linked,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(linked)||'SHADER_LINK_FAILED');return linked;}
export function createUnderlay(canvas,{reduceEffects=false,preview=false,ecoGlass=false,onState=()=>{}}={}){
 const reduced=reduceEffects||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){onState(HARDWARE_STATES.RESTRICTED);return {state:HARDWARE_STATES.RESTRICTED,destroy(){}};}
 if(preview){onState(HARDWARE_STATES.SIMULATOR);return {state:HARDWARE_STATES.SIMULATOR,destroy(){}};}
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
 if(!gl){onState(HARDWARE_STATES.SIMULATOR);return {state:HARDWARE_STATES.SIMULATOR,destroy(){}};}
 let linked,buffer,animation=0,rendered=false,lastFrame=0,pointer=[0.5,0.5],lost=false;
 try{
  linked=program(gl);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const location=gl.getAttribLocation(linked,'aPosition');gl.useProgram(linked);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
 }catch{onState(HARDWARE_STATES.SIMULATOR);return {state:HARDWARE_STATES.SIMULATOR,destroy(){}};}
 const resize=()=>{const ratio=Math.min(window.devicePixelRatio||1,2),width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}};
 const move=event=>{pointer=[event.clientX/Math.max(1,window.innerWidth),1-event.clientY/Math.max(1,window.innerHeight)];};
 const frame=timestamp=>{if(lost)return;if(document.hidden){animation=0;return;}if(ecoGlass&&timestamp-lastFrame<1000/60){animation=requestAnimationFrame(frame);return;}lastFrame=timestamp;resize();gl.useProgram(linked);gl.uniform1f(gl.getUniformLocation(linked,'uTime'),timestamp/1000);gl.uniform2f(gl.getUniformLocation(linked,'uPointer'),pointer[0],pointer[1]);gl.uniform2f(gl.getUniformLocation(linked,'uResolution'),canvas.width,canvas.height);gl.drawArrays(gl.TRIANGLES,0,3);if(!rendered){rendered=true;onState(HARDWARE_STATES.ACTIVE);}animation=requestAnimationFrame(frame);};
 const visibility=()=>{if(!document.hidden&&!lost&&!animation)animation=requestAnimationFrame(frame);else if(document.hidden&&animation){cancelAnimationFrame(animation);animation=0;}};
 const contextLost=event=>{event.preventDefault();lost=true;if(animation)cancelAnimationFrame(animation);animation=0;onState(HARDWARE_STATES.RESTRICTED);};
 const contextRestored=()=>{try{linked=program(gl);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const location=gl.getAttribLocation(linked,'aPosition');gl.useProgram(linked);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);lost=false;rendered=false;animation=requestAnimationFrame(frame);}catch{onState(HARDWARE_STATES.RESTRICTED);}};
 canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored);window.addEventListener('resize',resize);window.addEventListener('pointermove',move,{passive:true});document.addEventListener('visibilitychange',visibility);
 animation=requestAnimationFrame(frame);
 return {state:HARDWARE_STATES.SIMULATOR,destroy(){if(animation)cancelAnimationFrame(animation);canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move);document.removeEventListener('visibilitychange',visibility);gl.deleteBuffer(buffer);gl.deleteProgram(linked);}};
}
