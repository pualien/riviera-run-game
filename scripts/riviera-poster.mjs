// Original travel-poster illustration. Rebuild public/riviera.svg with Node.
import {writeFileSync} from 'node:fs'
let seed=703
const rand=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n)
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const poster=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 960">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#28526f"/><stop offset=".29" stop-color="#f58670"/><stop offset=".55" stop-color="#ffce78"/></linearGradient>
<linearGradient id="bay" x2="0" y2="1"><stop stop-color="#418897"/><stop offset="1" stop-color="#0b485b"/></linearGradient>
<linearGradient id="paint" x2=".2" y2="1"><stop stop-color="#ffb452"/><stop offset=".25" stop-color="#ff5132"/><stop offset=".7" stop-color="#af2031"/><stop offset="1" stop-color="#4f1930"/></linearGradient>
<linearGradient id="glass" x2=".4" y2="1"><stop stop-color="#101c33"/><stop offset="1" stop-color="#58647b"/></linearGradient>
<g id="palm">
<path d="M-19 650Q32 270 0 0Q52 217 22 650" fill="#102739"/>
${repeat(2,side=>`<g transform="scale(${side?-1:1} 1)">${repeat(6,i=>{
 const turn=[-64,-40,-18,8,34,61][i]
 return `<g transform="rotate(${turn}) scale(${[.78,.98,1,.92,.81,.62][i]})">
 <path d="M0 0 Q98 -134 218 -14 Q99 -120 0 0" fill="#102739"/>
 ${repeat(21,k=>{
   const t=k/21,x=Math.round(196*t+22*t*t),y=Math.round(-268*t+254*t*t)
   return `<path d="M${x} ${y}q${30-k} 6 ${36-k} ${50-k*2}q-3 -18 -${42-k} -${41-k*2}" fill="#102739"/>`
 })}</g>`
})}</g>`)}
</g>
<g id="wheel">
<ellipse rx="57" ry="80" fill="#091625"/><ellipse rx="45" ry="66" fill="#f2bc8c"/><ellipse rx="41" ry="61" fill="#263346"/>
${repeat(10,i=>`<path d="M-5 -14L-9 -55H8L4 -14Z" transform="scale(.68 1) rotate(${i*36})" fill="#84919b"/>`)}
<ellipse rx="13" ry="20" fill="#11192a" stroke="#f2bc8c" stroke-width="3"/>
</g></defs>
<path fill="url(#sky)" d="M0 0H1600V960H0Z"/>
<circle cx="1095" cy="332" r="151" fill="#ffc874" opacity=".23"/>
<circle cx="1095" cy="332" r="126" fill="#ffefab"/>
<path fill="#ffd293" opacity=".66" d="M578 240l341 -10 129 8 -256 5ZM1020 358l390 -17 -66 12ZM663 325l145 -9 169 6ZM1130 147l275 -13 104 8Z"/>
<path fill="#ae6371" d="M0 180L524 314 631 301 723 336 849 345 959 402 1006 414 1150 378 1376 289 1600 255V530H0Z"/>
<path fill="#694c68" d="M0 232L510 325 658 392 810 408 890 441 954 458 1108 440 1283 393 1600 249V498H0Z"/>
<path fill="url(#bay)" d="M0 472H1600V824H0Z"/>
${repeat(180,i=>{const x=620+rand(820),y=474+rand(207);return `<path d="M${x} ${y}h${rand(70)+8}l-24 3Z" fill="${Math.abs(x-1075)<35+(y-470)*.55?'#ffcd81':'#99caba'}" opacity=".${2+rand(7)}"/>`})}
<path fill="#344059" d="M1034 474L1213 415 1310 308 1428 268 1600 293V534H1232Z"/>
${repeat(3,row=>repeat(19,i=>{
const x=1068+i*31+(2-row)*99,y=486-Math.min(210,(x-1068)*.58)*(1-row*.53)+rand(18),h=29+rand(45)
return `<g transform="translate(${x} ${Math.round(y)})"><path fill="${['#e78854','#ffd090','#ffa86c','#d85b53','#ffc580'][rand(5)]}" d="M0 0v-${h}h37V0Z"/><path fill="#82445a" d="M24 0v-${h}h13V0Z"/><path fill="#843748" d="M-2 -${h}l9 -7h22l10 7Z"/>${repeat(2,j=>repeat(Math.floor(h/13),k=>`<path fill="#463954" d="M${5+j*11} -${k*13+3}v-7h5v7Z"/>`))}</g>`}))}
<path fill="#ffe0a2" d="M1300 341v-58h12v-28h5a38 38 0 0 1 76 0h6v28h13v58Z"/>
<path fill="#765068" d="M1317 255a38 38 0 0 1 76 0ZM1350 221v-16l5-12 5 12v16ZM1378 255h15v30h8v56h-23Z"/>
<path fill="#fff1bc" d="M1300 285l49-23 51 23Z"/>
${repeat(5,i=>`<path fill="#ae675a" d="M${1308+i*15} 292h6v47h-6Z"/>`)}
<path d="M1096 481l504 29v34l-333-32Z" fill="#182f44"/>
<g fill="#fff4c4"><path d="M942 527h29l-2-58ZM975 529h18l-18-43Z"/><path d="M932 531h69l-10 7h-49Z" fill="#21364c"/></g>
<g fill="none" stroke="#413247" stroke-width="4">${repeat(5,i=>`<path transform="translate(${907+rand(163)} ${147+rand(117)}) scale(.${5+rand(5)})" d="M-21 -4Q-7 -5 0 4Q6 -8 19 -10"/>`)}</g>
<path fill="#17283c" d="M0 450L680 575 1600 682V960H0Z"/>
<path fill="#434053" d="M0 565Q995 598 1600 708V960H0Z"/>
<path fill="#eb9769" d="M0 528L1600 667V688L0 543ZM0 612L1600 905V925Z"/>
<path fill="#16293a" d="M0 538L1600 676V699L0 558Z"/>
${repeat(12,i=>`<path fill="#16293a" d="M${600+i*99} ${594+i*8}v53h17v-53Z"/>`)}
<use href="#palm" transform="translate(1557 66) rotate(7) scale(1.05)"/>
<use href="#palm" transform="translate(739 211) rotate(-5) scale(.62)"/>
<use href="#palm" transform="translate(598 301) scale(.48)"/>
<use href="#palm" transform="translate(51 66) scale(1.2)"/>
<path fill="#101d30" d="M0 659L766 779 1600 960H0Z"/>
<!-- Lampo, rear three-quarter view -->
<g transform="translate(790 468) rotate(-3 330 200)">
<ellipse cx="371" cy="326" rx="384" ry="46" fill="#0c1a2c"/>
<path fill="#0a1422" d="M27 187L689 165 710 294 326 358 38 302Z"/>
<use href="#wheel" transform="translate(105 257) scale(.71)"/><use href="#wheel" transform="translate(358 287)"/>
<path fill="url(#paint)" d="M9 257L22 169 50 143 149 108 235 27Q258 6 300 7L500 21 631 135 713 154 726 290 437 321 423 280Q417 193 354 192Q292 191 284 297L151 274Q146 198 110 194Q61 186 57 267Z"/>
<path fill="#ffba72" d="M18 168L304 156 715 155 692 166 294 162Z"/>
<path fill="url(#glass)" stroke="#341f33" stroke-width="6" d="M167 111L244 35 304 27 263 116ZM286 117L323 28 461 35 524 126Z"/>
<path fill="url(#glass)" stroke="#ff9764" stroke-width="6" d="M477 34L501 34 629 137 538 128Z"/>
<path fill="#ffb37b" opacity=".55" d="M198 100L260 36 277 34 212 99ZM334 38H366L312 108ZM490 42L550 116 605 130Z"/>
<path fill="#491c31" d="M12 202L63 200 56 216 12 211ZM150 210L293 225 286 237 155 221ZM427 220L715 202 722 272 436 297Z"/>
<path fill="#131e2c" d="M435 178L714 174 720 245 439 265Z"/>
<path fill="#ff3d30" stroke="#ff9352" stroke-width="4" d="M444 192L510 189 512 235 448 239ZM647 184L704 182 708 225 650 229Z"/>
<path stroke="#752333" stroke-width="5" d="M443 206L511 203M445 222L512 218M648 199L706 196M649 214L707 211"/>
<path fill="#ffedc8" d="M534 202L622 198 623 228 535 233Z"/>
<text x="542" y="221" font-family="monospace" font-size="16" font-weight="bold" fill="#25324a">IM  1986</text>
<path fill="#0b1928" d="M430 281L726 258 731 301 437 334Z"/>
<path fill="#a5a9a9" d="M429 282L727 258 730 267 432 293Z"/>
<path fill="#171c2a" d="M402 144L698 141 722 154 422 159Z"/>
<path fill="#282233" d="M155 103L129 95 120 103 124 120 165 125ZM231 150h32v6h-32ZM256 168l9 109 4-110Z"/>
</g>
</svg>`
writeFileSync(new URL('../public/riviera.svg',import.meta.url),poster)
