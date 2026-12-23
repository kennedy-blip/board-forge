<script setup>
import { ref,onMounted,onUnmounted,watch } from 'vue';
import { createUnderlay } from '../gl/underlay.js';
const props=defineProps({reduceEffects:{type:Boolean,default:false},preview:{type:Boolean,default:false},ecoGlass:{type:Boolean,default:false}});
const emit=defineEmits(['state']);
const canvas=ref(null);let renderer=null;
function start(){renderer?.destroy();renderer=createUnderlay(canvas.value,{reduceEffects:props.reduceEffects,preview:props.preview,ecoGlass:props.ecoGlass,onState:state=>emit('state',state)});}
onMounted(start);
watch(()=>[props.reduceEffects,props.preview,props.ecoGlass],start);
onUnmounted(()=>renderer?.destroy());
</script>
<template><canvas ref="canvas" class="underlay-canvas" aria-hidden="true"></canvas></template>
