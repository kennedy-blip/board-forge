import { ref,onMounted,onUnmounted } from 'vue';
import { HARDWARE_STATES } from '../gl/underlay.js';
export function useHardwareGate(){
 const state=ref(HARDWARE_STATES.SIMULATOR),workerAvailable=ref(typeof Worker!=='undefined'),orientationAvailable=ref(typeof DeviceOrientationEvent!=='undefined');
 let cleanup=()=>{};
 function setState(value){if(Object.values(HARDWARE_STATES).includes(value))state.value=value;}
 onMounted(()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)setState(HARDWARE_STATES.RESTRICTED);});
 onUnmounted(()=>cleanup());
 return {state,workerAvailable,orientationAvailable,setState,setCleanup(fn){cleanup=fn;}};
}
