// Only the game shell. Pack integrity and cache lifetime belong to stream.js.
// Never intercept Firebase, multiplayer, downloaded files or unrelated subpaths.
const root = new URL(self.registration.scope);
const index = new URL('index.html', root);
const name = 'drive-menu-' + root.pathname;
async function remember(response) {
  if (!response.ok || response.redirected || !response.headers.get('Content-Type')?.includes('text/html')) return false;
  const bytes = await response.arrayBuffer();
  const end = new TextDecoder().decode(bytes.slice(-128));
  if (!end.includes('</template></body></html>')) return false;
  const cache = await caches.open(name);
  await cache.put(index.href,new Response(bytes,{headers:{'Content-Type':'text/html; charset=utf-8'}}));
  return true;
}
self.addEventListener('install', event => event.waitUntil((async () => {
  // On first visit Chrome can reuse the navigation from its HTTP cache.
  const response = await fetch(root.href,{cache:'force-cache'});
  if (!await remember(response)) throw Error('Incomplete DRIVE shell');
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.mode!=='navigate'||url.origin!==root.origin||
     (url.pathname!==root.pathname && url.pathname!==index.pathname))return;
  event.respondWith((async()=>{
    try {
      const res=await fetch(req,{cache:'no-cache',signal:AbortSignal.timeout(15000)});
      if(res.ok && await remember(res.clone()).catch(()=>true))return res;
    } catch {}
    return (await (await caches.open(name)).match(index.href)) || Response.error();
  })());
});
