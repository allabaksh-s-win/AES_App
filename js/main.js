// Mobile menu
const burger=document.querySelector('.burger'),menu=document.querySelector('.mainnav');
if(burger){burger.addEventListener('click',()=>{const o=menu.classList.toggle('open');burger.setAttribute('aria-expanded',o)})}
// Image fallback: if a local image is missing, load the original from the live site
document.querySelectorAll('img[data-remote]').forEach(i=>{
  i.addEventListener('error',()=>{if(i.src!==i.dataset.remote){i.src=i.dataset.remote}},{once:true});
  if(i.complete&&i.naturalWidth===0){i.src=i.dataset.remote}
});
// Animated counters (values come from data-target / data-suffix, which Admin > Website content can change)
const counters=document.querySelectorAll('[data-target]');
if(counters.length&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting)return;io.unobserve(e.target);
    const el=e.target,end=parseInt(el.dataset.target,10),suf=el.dataset.suffix||'';
    if(!isFinite(end))return;                       // non-numeric value: leave the text as is
    let n=0;const step=Math.max(1,Math.ceil(end/60));
    const t=setInterval(()=>{n=Math.min(end,n+step);el.textContent=n.toLocaleString('en-US')+suf;if(n>=end)clearInterval(t)},25);
  }),{threshold:.4});
  counters.forEach(c=>io.observe(c));
}
