
(() => {
  const catalog=window.archivedModules, urls=Object.create(null)
  window.archiveMisses=[]
  const snapshots=window.archivedResponses
  window.fetch=async (input,init={})=>{
    if ((init.method||'GET').toUpperCase()!=='GET') throw new Error('Read-only archive')
    const url=String(input)
    let key=url
    if(url!=="sample"){
      const u=new URL(url,location.href)
      u.searchParams.delete("seen")
      key=u.toString()
    }
    const value=snapshots[key]
    if (value===undefined) {
      window.archiveMisses.push(key)
      return new Response('{"error":"No offline snapshot"}',{status:404})
    }
    return new Response(JSON.stringify(value),{headers:{"Content-Type":"application/json"}})
  }
  function link(name){
    if (urls[name]) return urls[name]
    if (!catalog[name]) throw new Error('Unknown module '+name)
    const body=catalog[name].replace(/(["'])\.\/([a-z-]+\.js)(?:\?[^"']*)?\1/g, (_,q,file)=>q+link(file)+q)
    return urls[name]=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
  }
  async function init(){
    document.addEventListener("submit",event=>event.preventDefault(),true)
    const offlineTitle=()=>{if(!document.title.startsWith('【离线】'))document.title='【离线】'+document.title}
    new MutationObserver(offlineTitle).observe(document.querySelector("title"),{subtree:true,childList:true})
    offlineTitle()
    for(const file of window.archivedEntries) await import(link(file))
    window.archiveReady=true
  }
  init().catch(e=>{console.error(e);document.querySelector(".archive-home").textContent="加载失败 · 返回目录"})
})()
