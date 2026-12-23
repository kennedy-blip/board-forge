import { createApp } from 'vue';
import App from './App.vue';
import './styles/tokens.css';
import './styles/app.css';

createApp(App).mount('#app');

// Home Beacon is a web-house integration. Keep it out of native Capacitor
// builds so the offline Android flavor retains its no-network behavior.
const isNativeCapacitor = window.Capacitor?.isNativePlatform?.() === true;
if (!isNativeCapacitor) {
  const homeBeacon = document.createElement('script');
  homeBeacon.defer = true;
  homeBeacon.src = 'https://home-beacon.vercel.app/home-beacon.js?v=2.2.0';
  homeBeacon.dataset.projectId = 'f268eb89-7b75-4ea8-bfd3-542a54685540';
  homeBeacon.dataset.supabaseUrl = 'https://suaukmetnxjciwmejofj.supabase.co';
  homeBeacon.dataset.publishableKey = 'sb_publishable_nHxMdQ3LWqSOVOjxZHDWhQ_T8f0uZO-';
  document.head.appendChild(homeBeacon);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
