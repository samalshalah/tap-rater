/**
 * Arrows and dots for the website widget's carousel. Scripts inside the widget's HTML never run (it is placed with innerHTML),
 * so the loader on the business's site and the preview in the account both call this after placing the widget.
 * It must stay self-contained, plain browser JavaScript: the loader sends its source text to the business's website.
 * Without it the carousel still scrolls and swipes; only the arrows and dots stay hidden.
 */
export function wireReviewCarousel(root: ParentNode) {
  var carousels = root.querySelectorAll('[data-tr-carousel]');
  for (var i = 0; i < carousels.length; i++) (function (box: Element) {
    if (box.getAttribute('data-tr-wired')) return;
    box.setAttribute('data-tr-wired', '1');
    var track = box.querySelector('.list') as HTMLElement | null, nav = box.querySelector('.nav') as HTMLElement | null, dots = box.querySelector('.dots') as HTMLElement | null;
    var prev = box.querySelector('.prev') as HTMLButtonElement | null, next = box.querySelector('.next') as HTMLButtonElement | null;
    if (!track || !nav || !dots || !prev || !next) return;
    var list = track, bar = nav, dotBox = dots, back = prev, forward = next, drawn = 0, timer: number | undefined;
    var smooth = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function perView() { return parseInt(getComputedStyle(list).getPropertyValue('--n'), 10) || 1; }
    function pages() { return Math.max(1, Math.ceil(list.children.length / perView())); }
    function step() { return list.clientWidth + 14; }
    function current() { return list.scrollLeft >= list.scrollWidth - list.clientWidth - 2 ? pages() - 1 : Math.round(list.scrollLeft / step()); }
    function go(page: number) { list.scrollTo({ left: Math.max(0, Math.min(list.scrollWidth - list.clientWidth, page * step())), behavior: smooth ? 'smooth' : 'auto' }); }
    function draw() {
      var total = pages();
      if (total !== drawn) {
        drawn = total; dotBox.innerHTML = '';
        for (var j = 0; j < total; j++) (function (page: number) {
          var dot = document.createElement('button');
          dot.type = 'button'; dot.setAttribute('aria-label', 'Reviews page ' + (page + 1) + ' of ' + total);
          dot.onclick = function () { go(page); };
          dotBox.appendChild(dot);
        })(j);
      }
      var at = current();
      for (var k = 0; k < dotBox.children.length; k++) dotBox.children[k].setAttribute('aria-current', k === at ? 'true' : 'false');
      back.disabled = at <= 0; forward.disabled = at >= total - 1; bar.hidden = total < 2;
    }
    back.onclick = function () { go(current() - 1); };
    forward.onclick = function () { go(current() + 1); };
    // Explicit browser properties survive server bundling when this function is serialized into the embed.
    list.addEventListener('scroll', function () { window.clearTimeout(timer); timer = window.setTimeout(draw, 80); }, { passive: true });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(list); else window.addEventListener('resize', draw);
    draw();
  })(carousels[i]);
}
