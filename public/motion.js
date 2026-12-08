(()=>{
 const media=matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
 const halo=document.createElement('div');halo.className='pointer-halo';halo.setAttribute('aria-hidden','true');document.body.prepend(halo);
 let frame=0,x=0,y=0,card=null;
 function paint(){frame=0;if(!media.matches)return;halo.style.transform=`translate3d(${x-210}px,${y-210}px,0)`;halo.style.opacity='1';if(card){const r=card.getBoundingClientRect();const clamp=n=>Math.max(0,Math.min(100,n));card.style.setProperty('--px',clamp((x-r.left)/r.width*100)+'%');card.style.setProperty('--py',clamp((y-r.top)/r.height*100)+'%');}}
 function reset(){if(card){card.style.removeProperty('--px');card.style.removeProperty('--py');card=null;}halo.style.opacity='0';if(frame)cancelAnimationFrame(frame);frame=0;}
 document.addEventListener('pointermove',e=>{if(!media.matches||e.pointerType!=='mouse')return;x=e.clientX;y=e.clientY;const next=e.target.closest('.category-card,.product-card');if(next!==card){if(card){card.style.removeProperty('--px');card.style.removeProperty('--py');}card=next;}if(!frame)frame=requestAnimationFrame(paint);},{passive:true});
 document.documentElement.addEventListener('pointerleave',reset);window.addEventListener('blur',reset);media.addEventListener('change',reset);
})();