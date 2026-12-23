<script setup>
import { ref } from 'vue';
const apkFile=ref(null),reportFile=ref(null),status=ref('No verified reference checksum available.'),computedHash=ref(''),busy=ref(false);
function chooseApk(event){apkFile.value=event.target.files?.[0]||null;status.value='No verified reference checksum available.';computedHash.value='';}
function chooseReport(event){reportFile.value=event.target.files?.[0]||null;status.value='No verified reference checksum available.';computedHash.value='';}
async function verify(){
 if(!apkFile.value||!reportFile.value){status.value='No verified reference checksum available.';return;}
 busy.value=true;
 try{
  const report=JSON.parse(await reportFile.value.text());
  if(report.verified!==true||report.applicationId!=='com.boardforge.app'||!/^[a-f0-9]{64}$/i.test(report.sha256||'')){status.value='No verified reference checksum available.';return;}
  const digest=await crypto.subtle.digest('SHA-256',await apkFile.value.arrayBuffer());
  computedHash.value=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
  status.value=computedHash.value.toLowerCase()===report.sha256.toLowerCase()?'Matches verified report':'Does not match';
 }catch{status.value='No verified reference checksum available.';}
 finally{busy.value=false;}
}
</script>
<template>
 <section class="apk-hub">
  <div class="apk-heading"><span>BOARD-FORGE</span><small>ANDROID APP HUB</small></div>
  <h1>Get the native app</h1>
  <p>BOARD-FORGE runs offline. The web app is available now; the native APK is published only after CI signature, package, and checksum verification.</p>
  <div class="bootstrap-card">
   <strong>Bootstrap Package — install the CI build for the native app</strong>
   <p><b>Not an installable APK.</b></p>
   <a href="/board-forge-bootstrap-package.zip" download>Download bootstrap package</a>
  </div>
  <div class="verify-card">
   <h2>Verify an APK</h2>
   <p>Select the APK and its matching CI verification report. The checksum is recomputed locally in this browser.</p>
   <label>APK file<input type="file" accept=".apk,application/vnd.android.package-archive" @change="chooseApk"/></label>
   <label>Verification report<input type="file" accept=".json,application/json" @change="chooseReport"/></label>
   <button :disabled="busy||!apkFile||!reportFile" @click="verify">{{busy?'Verifying…':'Verify SHA-256'}}</button>
   <p class="verify-status">{{status}}</p>
   <small v-if="computedHash">Computed SHA-256: {{computedHash}}</small>
  </div>
  <p class="scope-note">No unverified APK link or checksum is displayed. The bootstrap ZIP is instructions and documentation only.</p>
 </section>
</template>
