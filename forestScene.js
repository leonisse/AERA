                     
                                                                                         
                                                                         

                                                                                                
                                                                                                  
window.AeraForest = (() => {
  const colors = ["#6fa07a", "#8fb894", "#c9a24d", "#4b8058", "#d98e4a"];
  const q = (n) => Math.round(n * 10) / 10;

                                                                               
  const pine = (x, y, h, w) => {
    const a = q(y - h), b = q(y - h * 0.62), c = q(y - h * 0.3);
    return `M${q(x)} ${a}L${q(x + w * 0.3)} ${b}H${q(x + w * 0.15)}L${q(x + w * 0.42)} ${c}H${q(x + w * 0.22)}L${q(x + w * 0.5)} ${q(y)}H${q(x - w * 0.5)}L${q(x - w * 0.22)} ${c}H${q(x - w * 0.42)}L${q(x - w * 0.15)} ${b}H${q(x - w * 0.3)}Z`;
  };

                                                                                                                          
  const LAYERS = [
    ["#bcd5bf", 0, 210, 110, 0, 0, 0.05, 0],
    ["#8fb894", "#78a883", 350, 36, [14, 26], 24, 0.1, 0],
    ["#5f9467", "#4b8058", 420, 34, [26, 46], 30, 0.16, 0],
    ["#3e7753", "#2f6548", 490, 28, [46, 80], 42, 0.23, 0],
    ["#1f4a38", "#153528", 575, 20, [120, 240], 150, 0.3, 1],
  ];

                                                                                                           
                                                                  
                                                                                                            
  function build({ width: W = 1600, height: H = 640, edge = 380, seed = 7, leaves = 14 } = {}) {
    let s = seed;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

    const scene = LAYERS.map(([fill, treeFill, base, amp, range, gap, depth, framing], i) => {
      const y = (x) =>
        i === 0
          ? base + amp * Math.abs(Math.sin(x * 0.005 + 0.5)) + amp * 0.35 * Math.abs(Math.sin(x * 0.0137 + 1))
          : base + amp * Math.sin(x * 0.004 + i * 2) + amp * 0.5 * Math.sin(x * 0.011 + i) + amp * 0.25 * Math.sin(x * 0.027);
      let ground = `M0 ${H}L0 ${y(0)}`;
      for (let x = 20; x <= W; x += 20) ground += `L${x} ${y(x)}`;
      ground += `L${W} ${H}Z`;
      let trees = "";
      if (treeFill)
        for (let x = rnd() * gap; x < W; x += gap * (0.6 + rnd() * 0.8)) {
          if (framing && x > edge && x < W - edge) continue;
          const h = range[0] + rnd() * (range[1] - range[0]);
          trees += pine(x, y(x) + 4, h, h * 0.55);
        }
      return `<svg class="ly" style="--d:${depth}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${ground}" fill="${fill}"/>${treeFill ? `<path d="${trees}" fill="${treeFill}"/>` : ""}</svg>`;
    }).join("");

    const leafHtml = Array.from({ length: leaves }, () =>
      `<i style="left:${(rnd() * 100).toFixed(1)}%;--s:${(12 + rnd() * 14).toFixed(0)}px;--c:${colors[Math.floor(rnd() * colors.length)]};--t:${(14 + rnd() * 14).toFixed(1)}s;--dl:-${(rnd() * 28).toFixed(1)}s"></i>`,
    ).join("");

    return { scene, leaves: leafHtml };
  }

                                                                                            
  function follow(el) {
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let target = 0, now = 0, frame = 0;
    const tick = () => {
      frame = 0;
      now += (target - now) * 0.08;
      el.style.setProperty("--px", now.toFixed(3));
      if (Math.abs(target - now) > 0.002) frame = requestAnimationFrame(tick);
    };
    el.addEventListener("pointermove", (e) => {
      const b = el.getBoundingClientRect();
      target = ((e.clientX - b.left) / b.width - 0.5) * 2;
      if (!frame) frame = requestAnimationFrame(tick);
    });
  }

  return { build, follow };
})();
