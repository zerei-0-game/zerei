// Vai no <head>, antes do CSS: aplica o visual guardado neste aparelho sem piscar o outro.
{ let t; try { t = localStorage.getItem('zerei:tema'); } catch {} document.documentElement.dataset.tema = t === 'pro' ? 'pro' : 'pixel'; }
// Endereço curto: quem chega por um link antigo, com .html, vê o novo.
if (/\.html$/.test(location.pathname)) history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);
