// Drag the minified version below to your Brave bookmarks bar
// Label it something like "📍 Queue Listing"

// ── Readable version ──────────────────────────────────────────────────────────
javascript:(function(){
  var url = window.location.href;
  if (!url.includes('airbnb.com/rooms/')) {
    alert('Open an Airbnb listing page first.');
    return;
  }
  var btn = document.createElement('div');
  btn.style = 'position:fixed;top:20px;right:20px;background:#000;color:#fff;padding:12px 20px;border-radius:8px;font-family:sans-serif;font-size:14px;z-index:99999;';
  btn.innerText = '⏳ Queuing listing...';
  document.body.appendChild(btn);
  fetch('https://n8n.jakwoun.me/webhook/3BmdxlYYLCRWWIHx/webhook/airbnb-listing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: url })
  })
  .then(r => r.json())
  .then(d => {
    btn.style.background = '#1a7a4a';
    btn.innerText = '✅ Queued: ' + (d.listing_name || 'listing');
    setTimeout(() => btn.remove(), 4000);
  })
  .catch(e => {
    btn.style.background = '#c0392b';
    btn.innerText = '❌ Error — check n8n';
    setTimeout(() => btn.remove(), 4000);
  });
})();

// ── Minified (copy this into a new bookmark's URL field) ──────────────────────
// javascript:(function(){var url=window.location.href;if(!url.includes('airbnb.com/rooms/')){alert('Open an Airbnb listing page first.');return;}var b=document.createElement('div');b.style='position:fixed;top:20px;right:20px;background:#000;color:#fff;padding:12px 20px;border-radius:8px;font-family:sans-serif;font-size:14px;z-index:99999;';b.innerText='⏳ Queuing listing...';document.body.appendChild(b);fetch('https://n8n.jakwoun.me/webhook/3BmdxlYYLCRWWIHx/webhook/airbnb-listing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:url})}).then(r=>r.json()).then(d=>{b.style.background='#1a7a4a';b.innerText='✅ Queued: '+(d.listing_name||'listing');setTimeout(()=>b.remove(),4000);}).catch(e=>{b.style.background='#c0392b';b.innerText='❌ Error — check n8n';setTimeout(()=>b.remove(),4000);});})();
