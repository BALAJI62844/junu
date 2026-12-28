import { useRef } from 'react';
const safe = v => JSON.stringify(v).replace(/</g, '\\u003c');
const page = d => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<style>html,body,#m{height:100%;margin:0}</style></head><body><div id="m"></div><script>
var d=${safe(d)};
function send(m){var s=JSON.stringify(m);window.ReactNativeWebView?window.ReactNativeWebView.postMessage(s):parent.postMessage(s,'*')}
var map=L.map('m').setView([d.center.lat,d.center.lng],13);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
var me=L.circleMarker([d.center.lat,d.center.lng],{radius:9,color:'#191d45',fillOpacity:1});
if(d.pinned)me.addTo(map);
if(d.radius)L.circle([d.center.lat,d.center.lng],{radius:d.radius*1000,weight:1,fillOpacity:.04}).addTo(map);
d.markers.forEach(function(j){var t=document.createElement('span');t.textContent=j.title;
  L.circleMarker([j.lat,j.lng],{radius:12,color:'#191d45',fillColor:'#ffc21a',fillOpacity:1}).addTo(map).bindTooltip(t).on('click',function(){send({id:j.id})})});
if(d.pick)map.on('click',function(e){me.setLatLng(e.latlng).addTo(map);send({lat:e.latlng.lat,lng:e.latlng.lng})});
</script></body></html>`;

export function useMap({ center, selected, markers = [], radius, onPick, onMarker }) {
  const picked = useRef(null);
  const html = useRef('');
  // Do not reload the map for a point the person has just tapped on it
  if (!picked.current || selected?.lat !== picked.current.lat || selected?.lng !== picked.current.lng) {
    html.current = page({ center, markers, radius, pick: !!onPick, pinned: !!selected });
  }
  const receive = text => {
    try {
      const m = JSON.parse(text);
      if (m.id) onMarker?.(m.id);
      else if (onPick) { picked.current = { lat: m.lat, lng: m.lng }; onPick(picked.current); }
    } catch {}
  };
  return { html: html.current, receive };
}
