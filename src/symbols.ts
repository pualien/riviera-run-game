// Monoline pictograms share the ship's angular bow and rounded corners of the signs.
const ink = {
  pause:'M8 5v14M16 5v14',
  clock:'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  forward:'M4 12h16m-7-7 7 7-7 7',
  back:'M20 12H4m7-7-7 7 7 7',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  mute:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5',
  sound:'M3 9h4l5-4v14l-5-4H3ZM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12',
  close:'M5 5l14 14m0-14L5 19',
  center:'M3 9V5a2 2 0 0 1 2-2h4M15 3h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4M9 21H5a2 2 0 0 1-2-2v-4m13-3a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  resume:'M6 4v16l13-8Z',
  offline:'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',
  save:'M5 3h11l5 5v13H3V3Zm2 0v6h9V3m-9 18v-7h10v7',
  replay:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  recover:'M3 13v5h2v2h2v-2h10v2h2v-2h2v-5l-3-7H6Zm0-1h18M7 15h1m8 0h1',
  controls:'M2 5h20v14H2Zm4 5h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3M7 14h10',
  route:'M4 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0m4 0h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h12m-3-3 3 3-3 3',
  accelerate:'M5 14l7-7 7 7m-14 5 7-7 7 7',
  brake:'M6 5v10M12 5v10M18 5v10M4 19h16',
  check:'M4 12l5 5L20 6',
  compass:'M12 3a9 9 0 1 1-9 9 9 9 0 0 1 9-9Zm4 5-2.5 5.5L8 16l2.5-5.5Z',
}
export function icon(name:keyof typeof ink) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='pause'?4:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${ink[name]}"/></svg>`
}
export const ferry = `<svg class="ferry" aria-hidden="true" viewBox="0 0 38 38" fill="currentColor">
  <path fill-rule="evenodd" d="M16 1h6v4h6v9l-9-3-9 3V5h6ZM13 7h5v3h-5Zm7 0h5v3h-5ZM4 18l15-5 15 5-4 10-4 1-7-2-7 2-4-1Z"/>
  <path stroke="currentColor" stroke-width="2.6" fill="none" d="M2 34q4-3 8-1t9 0 9 0 8 0"/></svg>`

// Original cut-letter wordmark. Only used on the opening view.
export const title = `<svg aria-hidden="true" viewBox="0 0 351 62" fill="currentColor" fill-rule="evenodd">
  <g transform="translate(11 1) skewX(-12)">
    <path id="rr-r" d="M0 0H22Q32 0 32 10V21Q32 28 26 30L34 50H21L15 32H12V50H0ZM12 10V22H17Q20 22 20 19V13Q20 10 17 10Z"/>
    <path d="M37 0H49V50H37ZM52 0H65L70 36L75 0H88L78 50H62ZM91 0H103V50H91ZM108 0H137V10H120V20H134V30H120V40H137V50H108Z"/>
    <use href="#rr-r" x="141"/>
    <path d="M176 50L186 0H204L214 50H201L200 41H190L189 50ZM192 31H198L195 10Z"/>
    <g transform="translate(228)" fill="var(--amber)">
      <use href="#rr-r"/>
    <path d="M37 0H49V36Q49 41 54 41T59 36V0H71V37Q71 50 58 50H50Q37 50 37 37ZM76 50V0H88L100 26V0H111V50H99L87 24V50Z"/>
    </g>
    <path fill="var(--amber)" d="M2 55H339L0 61Z"/>
  </g></svg>`
