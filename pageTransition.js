                                               

                                                                       
                                                                                                    
                                                                     
                                                                                                       
                                                                                                       
                                                                                        

                                                                                             
(() => {
  if (location.protocol === "file:") return;                                        

  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LEAVE_MS = 200;

  if (!still) {
    const style = document.createElement("style");
    style.textContent =
      "@keyframes pt-in{from{opacity:0;transform:translateY(10px)}}" +
      "@keyframes pt-out{to{opacity:0;transform:translateY(-6px)}}" +
                                                                                                              
                                                                                        
      "body>main,body>footer{animation:pt-in .4s cubic-bezier(.22,1,.36,1) backwards}" +
      `html.pt-leave body>main,html.pt-leave body>footer{animation:pt-out ${LEAVE_MS}ms ease-in forwards;pointer-events:none}`;
    document.head.appendChild(style);
  }

  let leaving = false;
  const go = (url) => {
    if (still) return location.assign(url);
    if (leaving) return;                          
    leaving = true;
    root.classList.add("pt-leave");
    setTimeout(() => location.assign(url), LEAVE_MS);
                                                                                                    
    setTimeout(() => {
      leaving = false;
      root.classList.remove("pt-leave");
    }, 2500);
  };

                                                                                                    
  window.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
    let url;
    try {
      url = new URL(a.href, location.href);
    } catch {
      return;
    }
    if (!/^https?:$/.test(url.protocol) || url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) {
                                                                                                              
      if (!url.hash && a.closest("nav, header, .navbar, #subnav")) e.preventDefault();
      return;
    }
    e.preventDefault();
    go(url.href);
  });

                                                                                             
  addEventListener("pageshow", () => {
    leaving = false;
    root.classList.remove("pt-leave");
  });

  window.AeraTransition = { go: (url) => go(new URL(url, location.href).href) };
})();
