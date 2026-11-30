// No caching of admin HTML, credentials, or customer data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.mode!=='navigate'||event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname!=='/admin/office')return;
 event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="pl"><meta name="viewport" content="width=device-width, initial-scale=1"><meta charset="utf-8"><title>RPM OFFICE</title><body style="background:#101216;color:white;font:18px system-ui;padding:32px"><h1>RPM OFFICE</h1><p>Brak połączenia z internetem. Dane klientów nie są przechowywane offline.</p><a style="color:#ff8796" href="/admin/office">Spróbuj ponownie</a></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
