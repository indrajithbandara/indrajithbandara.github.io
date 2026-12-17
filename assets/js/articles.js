document.addEventListener("DOMContentLoaded", function () {
  const container = document.getElementById("articles-container");
  if (!container) return;
  const status = message => { container.textContent = message; };
  const CACHE_KEY="ib-dev-articles-cache-v1";
  function render(articles,note){
      if (!Array.isArray(articles) || !articles.length) { status("No articles found."); return false; }
      container.textContent = "";
      articles.forEach(article => {
        const card = document.createElement("div");
        card.className = "project-card";
        const info = document.createElement("div");
        info.className = "book-info";
        const title = document.createElement("h3");
        title.textContent = article.title || "";
        const description = document.createElement("p");
        description.className = "article-excerpt";
        description.textContent = article.description || "";
        const date = document.createElement("p");
        date.textContent = article.published_at ? article.published_at.slice(0, 10) : "Publication date unavailable";
        info.append(title, date, description);
        try {
          const url = new URL(article.url);
          if (url.protocol === "https:" && url.hostname === "dev.to") {
            const link = document.createElement("a");
            link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer";
            link.className = "btn btn--outline"; link.textContent = "Read on DEV.to";
            info.appendChild(link);
          }
        } catch (_) {}
        card.appendChild(info); container.appendChild(card);
      });
      if(note){const n=document.createElement("p");n.className="contrib-note";n.textContent=note;container.appendChild(n);}
      return true;
  }
  function load(){
    let cached=null;
    try{cached=JSON.parse(localStorage.getItem(CACHE_KEY)||"null");}catch(_){}
    const hasCached=Array.isArray(cached?.articles)&&cached.articles.length>0;
    if(hasCached)render(cached.articles,"Cached "+cached.date+" · refreshing…");
    else if(!container.querySelector(".skeleton-card"))status("Loading latest articles…"); /* skeletons stay until real content or a real failure — wiping them for one line of text collapsed the section just as it came into view */
    container.setAttribute("aria-busy","true");
    fetch("https://dev.to/api/articles?username=indrajithbandara&per_page=3",{signal:AbortSignal.timeout(8000)})
    .then(response => { if (!response.ok) throw Error("Feed unavailable"); return response.json(); })
    .then(articles => { container.removeAttribute("aria-busy");
      if(render(articles)){
        try{localStorage.setItem(CACHE_KEY,JSON.stringify({date:new Date().toISOString().slice(0,10),articles:articles.map(a=>({title:a.title,description:a.description,published_at:a.published_at,url:a.url}))}));}catch(_){}
      }
    }).catch(() => { container.removeAttribute("aria-busy");
      if(hasCached)render(cached.articles,"Snapshot · "+cached.date+" (live data unavailable)");
      else status("Unable to load articles right now. Read them on DEV Community: dev.to/indrajithbandara");
    });}
  status('Latest articles load when this section is visible.');
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load();}},{rootMargin:'400px'});observer.observe(container);}else load();
});

