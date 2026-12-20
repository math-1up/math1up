// Only generic notifications. No fetch handler and no question or account cache.
self.addEventListener('push',event=>event.waitUntil(Promise.all([
 self.registration.showNotification('MATH 1UP',{body:'새 알림이 있습니다. 알림함에서 확인하세요.',icon:'./app192.png',tag:'math1up-inbox',renotify:true}),
 self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>cs.filter(c=>c.url.startsWith(self.registration.scope)).forEach(c=>c.postMessage('push27')))
])));
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const tab=clients.find(c=>c.url.startsWith(self.registration.scope));
  if(tab){await tab.focus();tab.postMessage('open27')}
  else await self.clients.openWindow(new URL('./#alerts',self.registration.scope).href)
 })())
});
