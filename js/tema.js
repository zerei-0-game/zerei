// Vai no <head>, antes do CSS: aplica o visual guardado neste aparelho sem piscar o outro.
{ let t; try { t = localStorage.getItem('zerei:tema'); } catch {} document.documentElement.dataset.tema = t === 'pro' ? 'pro' : 'pixel'; }
