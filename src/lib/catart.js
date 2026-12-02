// Cat art (SVG strings). Two styles: cute (4 colours, poses sit/peek/loaf/box) and ghost (white, stands).
// Clothes go in wear: head (cap, crown, ghutra), face (glasses), neck (scarf, bow), body (hoodie, dishdasha, shorts).
// Cute style cat: big head, shiny eyes, blush, soft outline. cuteCat(key, {pose, w, mirror, style, cls})
export const CUTE = {
  orange: { fur: '#F7A957', fur2: '#FCC98C', stripe: '#E07B2A', belly: '#FFF4E6', eye: '#3FAE5A', eye2: '#1F6E33', line: '#7A4520', ear: '#F9B9B0' },
  calico: { fur: '#FFFFFF', fur2: '#FFFFFF', stripe: '#8A8F98', belly: '#FFFFFF', eye: '#6B4A2E', eye2: '#3A2414', line: '#5B4A44', ear: '#F9C0C0', patch1: '#F2A65A', patch2: '#5E636B' },
  grey:   { fur: '#A9B1BB', fur2: '#C9CFD6', stripe: '#6E7782', belly: '#F4F6F8', eye: '#4C9BD6', eye2: '#225B8C', line: '#4A525C', ear: '#F2BFC4' },
  black:  { fur: '#3B3B44', fur2: '#55555F', stripe: '#2A2A31', belly: '#F7F7F7', eye: '#F2C94C', eye2: '#B8860B', line: '#1E1E24', ear: '#E8A7AE' },
};
let __q = 0;
export function cuteCat(key, o = {}) {
  const c = CUTE[key], id = 'q' + (++__q), L = c.line, pose = o.pose || 'sit';
  const sw = 2.4; // outline width
  const stripes = key === 'calico' || key === 'black' ? '' : `
    <path d="M100 40 v12 M88 42 q2 6 4 10 M112 42 q-2 6 -4 10" stroke="${c.stripe}" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M42 86 q8 0 13 4 M44 98 q7 -1 11 2 M158 86 q-8 0 -13 4 M156 98 q-7 -1 -11 2" stroke="${c.stripe}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  const patches = key === 'calico' ? `
    <path d="M58 52 C64 34 86 30 96 40 C92 54 76 64 60 66 Z" fill="${c.patch1}"/>
    <path d="M142 50 C136 34 118 32 108 40 C112 52 126 60 144 62 Z" fill="${c.patch2}"/>` : '';
  const X = o.expr || '';
  const closedUp = `<path d="M62 98 q14 -16 28 0 M110 98 q14 -16 28 0" stroke="${L}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  const eyes = X === 'joy' || X === 'grin' || X === 'kiss' ? closedUp
    : X === 'smirk' ? `<path d="M62 92 h26" stroke="${L}" stroke-width="4" stroke-linecap="round"/><path d="M64 90 C66 98 84 98 86 90Z" fill="#14110F"/><path d="M112 92 h26" stroke="${L}" stroke-width="4" stroke-linecap="round"/><path d="M114 90 C116 98 134 98 136 90Z" fill="#14110F"/>`
    : X === 'pout' ? `<path d="M62 94 h26 M112 94 h26" stroke="${L}" stroke-width="4.5" stroke-linecap="round"/>`
    : X === 'laugh' ? `<path d="M62 98 q14 -16 28 0 M110 98 q14 -16 28 0" stroke="${L}" stroke-width="4" stroke-linecap="round" fill="none"/>`
    : X === 'love' ? `<path d="M76 106 C60 94 62 78 72 80 C76 80 76 84 76 86 C76 84 76 80 80 80 C90 78 92 94 76 106Z M124 106 C108 94 110 78 120 80 C124 80 124 84 124 86 C124 84 124 80 128 80 C138 78 140 94 124 106Z" fill="#E5484D" stroke="${L}" stroke-width="2"/>`
    : (o.closed || X === 'sleepy')
    ? `<path d="M64 94 q12 -10 24 0 M112 94 q12 -10 24 0" stroke="${L}" stroke-width="3.2" stroke-linecap="round" fill="none"/>`
    : `<g class="cat-eyes">
      <ellipse cx="76" cy="92" rx="15" ry="17" fill="${L}"/><ellipse cx="124" cy="92" rx="15" ry="17" fill="${L}"/>
      <ellipse cx="76" cy="94" rx="12" ry="14" fill="url(#${id}eye)"/><ellipse cx="124" cy="94" rx="12" ry="14" fill="url(#${id}eye)"/>
      <ellipse cx="76" cy="95" rx="${X === 'shock' || X === 'weary' ? 3.5 : 7}" ry="${X === 'shock' || X === 'weary' ? 5 : 10}" fill="#14110F"/><ellipse cx="124" cy="95" rx="${X === 'shock' || X === 'weary' ? 3.5 : 7}" ry="${X === 'shock' || X === 'weary' ? 5 : 10}" fill="#14110F"/>
      <circle cx="81" cy="86" r="5.5" fill="#fff"/><circle cx="129" cy="86" r="5.5" fill="#fff"/>
      <circle cx="71" cy="101" r="2.4" fill="#fff" opacity=".9"/><circle cx="119" cy="101" r="2.4" fill="#fff" opacity=".9"/>
    </g>`;
  const face = `
    ${eyes}
    <ellipse cx="56" cy="112" rx="10" ry="6" fill="#FF8FA0" opacity=".45"/><ellipse cx="144" cy="112" rx="10" ry="6" fill="#FF8FA0" opacity=".45"/>
    <path d="M95 108 C95 105 105 105 105 108 C105 111 101 113 100 113 C99 113 95 111 95 108Z" fill="#F07C8E" stroke="${L}" stroke-width="1.2"/>
    <path d="M100 113 v3 M100 116 q-5 6 -10 2 M100 116 q5 6 10 2" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    ${(o.happy && !['joy', 'grin', 'smirk', 'kiss', 'pout', 'cry', 'weary'].includes(X)) || X === 'laugh' || X === 'love' ? `<path d="M${X === 'laugh' ? '90 118 q10 16 20 0' : '93 119 q7 9 14 0'} Z" fill="#E86B7E" stroke="${L}" stroke-width="1.6"/>` : ''}
    ${X === 'joy' ? `<path d="M86 116 q14 22 28 0 Z" fill="#E86B7E" stroke="${L}" stroke-width="1.8"/><path d="M60 100 C50 104 46 116 52 120 C58 122 62 112 60 100Z M140 100 C150 104 154 116 148 120 C142 122 138 112 140 100Z" fill="#7CC4F0" stroke="${L}" stroke-width="1.4"/>` : ''}
    ${X === 'grin' ? `<path d="M80 114 q20 18 40 0 Z" fill="#fff" stroke="${L}" stroke-width="2"/><path d="M86 117 v6 M93 119 v7 M100 120 v7 M107 119 v7 M114 117 v6" stroke="${L}" stroke-width="1.2"/>` : ''}
    ${X === 'smirk' ? `<path d="M92 120 q12 4 18 -6" stroke="${L}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ''}
    ${X === 'kiss' ? `<path d="M97 118 q6 -4 6 2 q0 4 -5 4 q5 0 5 4 q0 6 -6 2" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M150 62 C142 54 144 46 150 48 C152 49 152 51 152 52 C152 51 152 49 154 48 C160 46 162 54 150 62Z" fill="#E5484D"/>` : ''}
    ${X === 'cry' ? `<path d="M64 108 C60 124 60 138 68 140 C74 138 72 124 64 108Z" fill="#7CC4F0" stroke="${L}" stroke-width="1.4"/><path d="M136 108 C132 124 132 138 140 140 C146 138 144 124 136 108Z" fill="#7CC4F0" stroke="${L}" stroke-width="1.4"/><path d="M92 126 q8 -8 16 0" stroke="${L}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ''}
    ${X === 'pout' ? `<path d="M58 74 L90 86 M142 74 L110 86" stroke="${L}" stroke-width="5" stroke-linecap="round"/><path d="M94 126 q6 -5 12 0" stroke="${L}" stroke-width="2.6" fill="none" stroke-linecap="round"/>` : ''}
    ${X === 'weary' ? `<path d="M58 70 q14 -8 26 0 M116 70 q14 -8 26 0" stroke="${L}" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="100" cy="126" rx="8" ry="11" fill="#5A2230" stroke="${L}" stroke-width="1.6"/><path d="M34 120 q-6 -20 10 -26 M166 120 q6 -20 -10 -26" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>` : ''}
    ${X === 'angry' ? `<path d="M58 72 L90 82 M142 72 L110 82" stroke="${L}" stroke-width="5" stroke-linecap="round"/><path d="M92 124 q8 -6 16 0" stroke="${L}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ''}
    ${X === 'sad' ? `<path d="M60 76 L88 70 M140 76 L112 70" stroke="${L}" stroke-width="3.5" stroke-linecap="round"/><path d="M66 108 C62 116 62 122 67 123 C72 122 71 116 66 108Z" fill="#7CC4F0" stroke="${L}" stroke-width="1.4"/><path d="M93 125 q7 -6 14 0" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : ''}
    ${X === 'shock' ? `<ellipse cx="100" cy="124" rx="6" ry="8" fill="#5A2230" stroke="${L}" stroke-width="1.6"/>` : ''}
    ${X === 'oops' ? `<path d="M150 50 C144 62 144 70 151 71 C158 70 157 62 150 50Z" fill="#7CC4F0" stroke="${L}" stroke-width="1.6"/><path d="M90 122 q5 -4 10 0 q5 4 10 0" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : ''}
    <path d="M60 110 L36 106 M60 116 L38 120 M140 110 L164 106 M140 116 L162 120" stroke="${L}" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>`;
  const head = `
    <path d="M44 66 L40 24 C40 18 46 16 50 20 L80 44 Z" fill="${c.fur}" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M156 66 L160 24 C160 18 154 16 150 20 L120 44 Z" fill="${key === 'calico' ? c.patch2 : c.fur}" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M50 56 L48 30 L70 46 Z" fill="${c.ear}"/><path d="M150 56 L152 30 L130 46 Z" fill="${c.ear}"/>
    <path d="M100 36 C146 36 172 60 170 96 C168 128 138 142 100 142 C62 142 32 128 30 96 C28 60 54 36 100 36Z" fill="url(#${id}head)" stroke="${L}" stroke-width="${sw}"/>
    ${patches}
    ${stripes}
    <path d="M100 100 C84 100 76 112 80 122 C84 132 94 136 100 136 C106 136 116 132 120 122 C124 112 116 100 100 100Z" fill="${c.belly}" opacity=".85"/>
    ${face}`;
  const defs = `<defs>
    <radialGradient id="${id}head" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="${c.fur2}"/><stop offset=".75" stop-color="${c.fur}"/><stop offset="1" stop-color="${c.fur}"/></radialGradient>
    <linearGradient id="${id}body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.fur2}"/><stop offset="1" stop-color="${c.fur}"/></linearGradient>
    <radialGradient id="${id}eye" cx="50%" cy="70%" r="70%"><stop offset="0" stop-color="${c.eye}"/><stop offset="1" stop-color="${c.eye2}"/></radialGradient>
  </defs>`;
  let body = '', vb = '0 0 200 240';
  if (pose === 'sit') {
    body = `
    <ellipse cx="100" cy="232" rx="58" ry="6" fill="#0E3B2E" opacity=".13"/>
    <path d="M146 214 C186 214 192 176 172 160 C164 154 156 162 164 168 C176 180 170 198 146 200Z" fill="url(#${id}body)" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
    ${key !== 'calico' && key !== 'black' ? `<path d="M170 164 l-7 6 M176 176 l-9 3" stroke="${c.stripe}" stroke-width="3.5" stroke-linecap="round"/>` : ''}
    <path d="M100 128 C68 128 54 156 56 190 C57 214 70 228 100 228 C130 228 143 214 144 190 C146 156 132 128 100 128Z" fill="url(#${id}body)" stroke="${L}" stroke-width="${sw}"/>
    ${key === 'calico' ? `<path d="M128 150 C142 160 146 186 140 204 C128 196 122 172 128 150Z" fill="${c.patch1}"/>` : ''}
    <path d="M100 146 C84 146 78 168 80 190 C82 210 90 220 100 220 C110 220 118 210 120 190 C122 168 116 146 100 146Z" fill="${c.belly}"/>
    ${key !== 'calico' && key !== 'black' ? `<path d="M60 172 q8 -2 12 4 M60 188 q8 -2 12 4 M140 172 q-8 -2 -12 4 M140 188 q-8 -2 -12 4" stroke="${c.stripe}" stroke-width="3.5" stroke-linecap="round" fill="none"/>` : ''}
    <path d="M70 230 C62 230 60 214 72 212 C82 211 88 218 86 226 C85 230 78 230 70 230Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>
    <path d="M130 230 C138 230 140 214 128 212 C118 211 112 218 114 226 C115 230 122 230 130 230Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>
    <path d="M74 230 v-6 M80 230 v-6 M126 230 v-6 M120 230 v-6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/>
    ${o.wave ? `<g transform="rotate(-25 70 160) translate(-6 0)"><ellipse cx="72" cy="122" rx="9" ry="7" fill="${c.belly}"/><path d="M62 160 C56 140 58 124 66 118 C76 114 84 122 82 136 L80 160Z" fill="url(#${id}body)" stroke="${L}" stroke-width="${sw}"/><path d="M64 124 v6 M70 120 v6 M76 122 v6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/></g>` : ''}`;
  } else if (pose === 'peek') {
    vb = '0 0 200 170';
    body = `
    <path d="M56 160 C48 160 46 146 58 144 C70 142 76 150 74 156 C73 160 64 160 56 160Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>
    <path d="M144 160 C152 160 154 146 142 144 C130 142 124 150 126 156 C127 160 136 160 144 160Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>
    <path d="M58 160 v-6 M64 160 v-7 M70 160 v-6 M130 160 v-6 M136 160 v-7 M142 160 v-6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if (pose === 'loaf') {
    vb = '0 0 220 200';
    body = `
    <ellipse cx="110" cy="192" rx="88" ry="6" fill="#0E3B2E" opacity=".13"/>
    <path d="M30 160 C14 160 12 136 26 128 C34 124 40 132 32 138 C26 144 30 156 40 156Z" fill="url(#${id}body)" stroke="${L}" stroke-width="${sw}" transform="translate(4 20)"/>
    <path d="M30 150 C30 120 70 112 110 112 C150 112 190 120 190 150 C190 178 172 188 110 188 C48 188 30 178 30 150Z" fill="url(#${id}body)" stroke="${L}" stroke-width="${sw}"/>
    ${key === 'calico' ? `<path d="M150 118 C176 124 186 140 184 160 C170 158 154 140 150 118Z" fill="${c.patch2}"/>` : ''}
    ${key !== 'calico' && key !== 'black' ? `<path d="M44 140 q10 -4 18 4 M158 140 q10 -4 18 4 M48 160 q10 -4 16 4 M156 160 q10 -4 16 4" stroke="${c.stripe}" stroke-width="4" stroke-linecap="round" fill="none"/>` : ''}
    <path d="M86 190 C78 190 76 176 88 174 C98 173 104 180 102 186 C101 190 94 190 86 190Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>
    <path d="M134 190 C142 190 144 176 132 174 C122 173 116 180 118 186 C119 190 126 190 134 190Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>`;
  } else if (pose === 'box') {
    vb = '0 0 220 230';
    body = `
    <path d="M24 150 L196 150 L188 226 L32 226 Z" fill="#D9A86C" stroke="#7A5530" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M24 150 L4 126 L72 120 L90 150Z" fill="#E8BE86" stroke="#7A5530" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M196 150 L216 126 L148 120 L130 150Z" fill="#E8BE86" stroke="#7A5530" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M110 160 v56" stroke="#7A5530" stroke-width="2" opacity=".5"/>
    <path d="M70 156 C62 156 60 142 72 140 C84 138 90 146 88 152 C87 156 78 156 70 156Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>
    <path d="M150 156 C158 156 160 142 148 140 C136 138 130 146 132 152 C133 156 142 156 150 156Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>`;
  }
  const W = o.wear || [], has = (k) => W.includes(k);
  const headWear = [
    has('ghutra') ? `<path d="M100 6 C152 6 180 46 174 92 C186 120 184 160 176 176 L150 176 C156 150 156 122 150 104 C146 70 126 56 100 56 C74 56 54 70 50 104 C44 122 44 150 50 176 L24 176 C16 160 14 120 26 92 C20 46 48 6 100 6Z" fill="#FFFFFF" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
      <path d="M60 46 q40 -22 80 0 M54 70 q46 -18 92 0" stroke="#C9CED6" stroke-width="1.6" fill="none"/>
      <ellipse cx="100" cy="50" rx="58" ry="12" fill="none" stroke="#1A1A1A" stroke-width="5"/><ellipse cx="100" cy="57" rx="58" ry="12" fill="none" stroke="#1A1A1A" stroke-width="4" opacity=".85"/>` : '',
    has('cap') ? `<path d="M46 66 C44 30 74 18 100 18 C126 18 156 30 154 66 Z" fill="#0E3B2E" stroke="${L}" stroke-width="${sw}"/><path d="M100 18 v48" stroke="#C6F36B" stroke-width="2"/><circle cx="100" cy="18" r="4" fill="#C6F36B"/><path d="M40 64 C70 56 130 56 160 64 C176 68 186 74 182 80 C150 74 60 72 40 74 Z" fill="#145240" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>` : '',
    has('crown') ? `<path d="M68 40 L72 12 L86 28 L100 8 L114 28 L128 12 L132 40 Z" fill="#F6C945" stroke="#9A7310" stroke-width="2" stroke-linejoin="round"/><circle cx="100" cy="30" r="3.5" fill="#E5484D"/>` : '',
    has('glasses') ? `<g><rect x="56" y="80" width="38" height="26" rx="11" fill="#14201A" opacity=".92"/><rect x="106" y="80" width="38" height="26" rx="11" fill="#14201A" opacity=".92"/><path d="M94 88 h12 M56 88 l-14 -4 M144 88 l14 -4" stroke="#14201A" stroke-width="3.5" stroke-linecap="round"/><path d="M62 86 l10 -3 M112 86 l10 -3" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/></g>` : '',
  ].join('');
  const bodyWear = pose !== 'sit' ? '' : [
    has('hoodie') ? `<path d="M100 128 C68 128 54 156 56 190 C57 206 62 214 70 218 L130 218 C138 214 143 206 144 190 C146 156 132 128 100 128Z" fill="#1B6B52" stroke="${L}" stroke-width="${sw}"/><path d="M80 186 h40 v18 h-40z" fill="#145240" stroke="${L}" stroke-width="1.6" rx="4"/><path d="M92 140 v22 M108 140 v22" stroke="#C6F36B" stroke-width="2.4" stroke-linecap="round"/><text x="100" y="182" text-anchor="middle" font-family="Cairo,sans-serif" font-weight="800" font-size="13" fill="#C6F36B">سكني</text>` : '',
    has('scarf') ? `<path d="M58 132 C80 146 120 146 142 132 L144 146 C120 160 80 160 56 146 Z" fill="#E5484D" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M118 150 l6 34 l14 -4 l-6 -32 Z" fill="#E5484D" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M70 140 v10 M84 144 v10 M100 146 v10 M116 144 v10 M130 140 v10" stroke="#fff" stroke-width="2.5" opacity=".7"/>` : '',
    has('bow') ? `<path d="M100 146 L80 136 L80 158 Z M100 146 L120 136 L120 158 Z" fill="#E86A92" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/><circle cx="100" cy="147" r="6" fill="#C94A73" stroke="${L}" stroke-width="1.6"/>` : '',
    has('dishdasha') ? `<path d="M100 128 C68 128 54 156 56 190 C57 214 70 228 100 228 C130 228 143 214 144 190 C146 156 132 128 100 128Z" fill="#FFFFFF" stroke="${L}" stroke-width="${sw}"/><path d="M100 136 v40" stroke="#C9CED6" stroke-width="2"/><circle cx="100" cy="146" r="2.5" fill="#C9CED6"/><circle cx="100" cy="158" r="2.5" fill="#C9CED6"/>` : '',
  ].join('') + ((has('hoodie') || has('dishdasha')) && pose === 'sit' ? `<path d="M70 230 C62 230 60 214 72 212 C82 211 88 218 86 226 C85 230 78 230 70 230Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/><path d="M130 230 C138 230 140 214 128 212 C118 211 112 218 114 226 C115 230 122 230 130 230Z" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/>` : '');
  const headT = pose === 'loaf' ? 'translate(28 22) scale(.82)' : pose === 'box' ? 'translate(10 -2)' : pose === 'peek' ? 'translate(0 20)' : '';
  const H = `<g class="cat-head"><g transform="${headT}">${head}${headWear}</g></g>`;
  // tail hanging down over a ledge (loaf on a shelf)
  const tailDown = pose === 'loaf' && o.tail === 'down' ? `<g class="cat-tail"><path d="M176 168 C184 190 178 214 186 236 C190 246 202 244 200 234 C194 214 198 188 190 166Z" fill="url(#${id}body)" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>${key !== 'calico' && key !== 'black' ? `<path d="M182 196 l10 -2 M184 214 l11 -1" stroke="${c.stripe}" stroke-width="3.5" stroke-linecap="round"/>` : ''}</g>` : '';
  if (tailDown) vb = '0 0 220 250';
  if (o.headOnly) { const fw = o.w || 24, fh = Math.round(fw * 134 / 156); return `<svg width="${fw}" height="${fh}" viewBox="22 10 156 134" xmlns="http://www.w3.org/2000/svg">${defs}<g transform="translate(0 0)">${head}${headWear}</g></svg>`; }
  const order = pose === 'peek' ? `${H}${body}`
    : pose === 'box' ? `${H}${body}`
    : `${tailDown}${body}${bodyWear}${H}`;
  const [, , vw, vh] = vb.split(' ').map(Number); const w = o.w || 100, h = Math.round(w * vh / vw);
  return `<svg class="${o.cls || ''}" style="${o.style || ''}" width="${w}" height="${h}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${defs}<g ${o.mirror ? `transform="translate(${vw} 0) scale(-1 1)"` : ''}>${order}</g></svg>`;
}

// "Ghost" style: white sleepy grumpy cat, ink line art, stands on two legs. ghostCat({w, wear:[], hold:'mug'|'phone'|null, mirror})
export function ghostCat(o = {}) {
  const W = o.wear || [], has = (k) => W.includes(k), L = '#1B1B1B', s = 2.2, F = '#FFFFFF';
  const furEdge = 'stroke-linejoin="round" stroke-linecap="round"';
  const shorts = has('shorts') ? `<path d="M66 196 L134 196 L138 232 L104 234 L100 214 L96 234 L62 232 Z" fill="#F4F4F2" stroke="${L}" stroke-width="${s}" ${furEdge}/>
    <path d="M66 204 h68" stroke="${L}" stroke-width="1.4"/><path d="M72 208 v22 M80 208 v24 M88 208 v24 M112 208 v24 M120 208 v24 M128 208 v22" stroke="#9AA0A6" stroke-width="1.2"/>` : '';
  const hoodie = has('hoodie') ? `<path d="M64 146 C60 170 62 190 66 206 L134 206 C138 190 140 170 136 146 C124 136 76 136 64 146Z" fill="#1B6B52" stroke="${L}" stroke-width="${s}" ${furEdge}/>
    <path d="M84 184 h32 v16 h-32z" fill="#145240" stroke="${L}" stroke-width="1.4"/><path d="M92 146 v18 M108 146 v18" stroke="#C6F36B" stroke-width="2" stroke-linecap="round"/>` : '';
  const ghutra = has('ghutra') ? `<path d="M100 6 C148 6 168 44 160 86 C170 108 168 140 162 152 L140 152 C144 132 144 110 138 96 C134 70 120 60 100 60 C80 60 66 70 62 96 C56 110 56 132 60 152 L38 152 C32 140 30 108 40 86 C32 44 52 6 100 6Z" fill="#fff" stroke="${L}" stroke-width="${s}" ${furEdge}/>
    <ellipse cx="100" cy="54" rx="48" ry="10" fill="none" stroke="#1A1A1A" stroke-width="4.5"/><ellipse cx="100" cy="60" rx="48" ry="10" fill="none" stroke="#1A1A1A" stroke-width="3.5"/>` : '';
  const cap = has('cap') ? `<path d="M56 66 C54 38 78 28 100 28 C122 28 146 38 144 66 Z" fill="#0E3B2E" stroke="${L}" stroke-width="${s}"/><path d="M50 64 C76 58 124 58 150 64 C164 68 172 72 168 78 C140 72 70 72 50 74 Z" fill="#145240" stroke="${L}" stroke-width="${s}"/><circle cx="100" cy="28" r="3.5" fill="#C6F36B"/>` : '';
  const mug = o.hold === 'mug' ? `<g><path d="M148 140 h26 v28 c0 6 -4 9 -9 9 h-8 c-5 0 -9 -3 -9 -9z" fill="#fff" stroke="${L}" stroke-width="${s}"/><path d="M174 146 c10 0 10 14 0 14" fill="none" stroke="${L}" stroke-width="${s}"/>
    <path d="M154 132 c-4 -6 4 -10 0 -16 M162 132 c-4 -6 4 -10 0 -16 M170 132 c-4 -6 4 -10 0 -16" stroke="#7A7A7A" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>` : '';
  const phone = o.hold === 'phone' ? `<rect x="146" y="132" width="20" height="34" rx="4" fill="#0E3B2E" stroke="${L}" stroke-width="${s}"/><rect x="149" y="136" width="14" height="24" rx="2" fill="#C6F36B"/>` : '';
  const body = `
   <ellipse cx="100" cy="252" rx="46" ry="5" fill="#0E3B2E" opacity=".12"/>
   <!-- tail -->
   <path d="M134 200 C160 196 170 176 160 160 C154 150 166 142 172 152 C184 172 172 210 136 214" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <!-- legs -->
   <path d="M74 214 L72 246 C72 251 90 251 90 246 L92 214Z" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M108 214 L110 246 C110 251 128 251 128 246 L126 214Z" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M78 248 v-4 M84 248 v-4 M116 248 v-4 M122 248 v-4" stroke="${L}" stroke-width="1.2"/>
   <!-- torso -->
   <path d="M68 140 C58 160 60 196 66 214 C80 222 120 222 134 214 C140 196 142 160 132 140 C120 132 80 132 68 140Z" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M90 150 l4 6 l3 -5 l3 7 l3 -6 l4 5" stroke="${L}" stroke-width="1.3" fill="none" ${furEdge}/>
   ${shorts}${hoodie}
   <!-- arms -->
   <path d="M68 148 C56 160 54 180 58 194 C60 200 70 200 70 192 C70 180 72 166 78 156" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M126 150 C136 152 146 150 152 146 C158 144 160 154 154 158 C146 162 134 164 124 162" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   ${mug}${phone}`;
  const head = `
   <path d="M60 64 L58 22 C58 18 62 16 66 19 L88 44" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M140 64 L142 22 C142 18 138 16 134 19 L112 44" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M64 54 L63 30 L78 44 M136 54 L137 30 L122 44" stroke="${L}" stroke-width="1.2" fill="none" opacity=".6"/>
   <path d="M100 38 C124 38 142 50 146 70 L156 76 L148 82 L156 90 L146 94 L152 104 L140 106 C132 124 116 134 100 134 C84 134 68 124 60 106 L48 104 L54 94 L44 90 L52 82 L44 76 L54 70 C58 50 76 38 100 38Z" fill="${F}" stroke="${L}" stroke-width="${s}" ${furEdge}/>
   <path d="M92 40 l4 -10 l2 8 l5 -12 l1 12 l5 -8" stroke="${L}" stroke-width="1.6" fill="${F}" ${furEdge}/>
   <!-- sleepy grumpy eyes -->
   <path d="M66 84 C72 80 80 80 88 84" stroke="${L}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
   <path d="M112 84 C120 80 128 80 134 84" stroke="${L}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
   <path d="M68 86 C70 94 86 94 87 86 Z" fill="#222"/><path d="M113 86 C114 94 130 94 132 86 Z" fill="#222"/>
   <path d="M64 76 l18 3 M136 76 l-18 3" stroke="${L}" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
   <path d="M96 100 h8 l-4 4 z" fill="#E9A0A8" stroke="${L}" stroke-width="1"/>
   <path d="M95 112 q5 -3 10 0" stroke="${L}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
   <path d="M86 104 L58 100 M86 108 L60 112 M114 104 L142 100 M114 108 L140 112" stroke="${L}" stroke-width="1" stroke-linecap="round" opacity=".7"/>
   ${ghutra}${cap}`;
  const vb = o.view || '0 0 200 260', [, , vw, vh] = vb.split(' ').map(Number);
  const w = o.w || 120, h = Math.round(w * vh / vw);
  return `<svg class="${o.cls || ''}" style="${o.style || ''}" width="${w}" height="${h}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"><g ${o.mirror ? 'transform="translate(200 0) scale(-1 1)"' : ''}>${body}<g class="cat-head">${head}</g></g></svg>`;
}

// Cute cat seen from behind, climbing down like a person: cuteBack(key, {w, step:0|1, look, wear})
const GHOST_BACK = { fur: '#FFFFFF', fur2: '#FFFFFF', stripe: '#BDBDBD', belly: '#FFFFFF', eye: '#2A2A2A', eye2: '#111', line: '#1B1B1B', ear: '#F4C7CF' };
export function cuteBack(key, o = {}) {
  const ghost = key === 'ghost';
  const c = ghost ? GHOST_BACK : CUTE[key], L = c.line, sw = ghost ? 2.2 : 2.4, W = o.wear || [];
  const tabby = !ghost && key !== 'calico' && key !== 'black';
  const act = o.act || '', hemY = o.lifted || act === 'lift' ? 284 : 322;
  const m = (x) => (o.step ? 200 - x : x);
  const limb = (pts, w) => { const d = 'M' + pts.map(([x, y]) => `${m(x)} ${y}`).join(' L'); return `<path d="${d}" stroke="${L}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${d}" stroke="${c.fur}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`; };
  const paw = (x, y) => `<ellipse cx="${m(x)}" cy="${y}" rx="18" ry="14" fill="${c.fur2}" stroke="${L}" stroke-width="${sw}"/><path d="M${m(x) - 6} ${y - 9} v6 M${m(x)} ${y - 11} v6 M${m(x) + 6} ${y - 9} v6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/>`;
  const sole = (x, y) => `<ellipse cx="${m(x)}" cy="${y}" rx="14" ry="12" fill="${c.belly}" stroke="${L}" stroke-width="${sw}"/><ellipse cx="${m(x)}" cy="${y + 3}" rx="6" ry="4.5" fill="#F4A3B1"/><circle cx="${m(x) - 7}" cy="${y - 5}" r="2.6" fill="#F4A3B1"/><circle cx="${m(x)}" cy="${y - 8}" r="2.6" fill="#F4A3B1"/><circle cx="${m(x) + 7}" cy="${y - 5}" r="2.6" fill="#F4A3B1"/>`;
  const hoodie = W.includes('hoodie'), dish = W.includes('dishdasha');
  const cloth = hoodie ? '#1B6B52' : dish ? '#FFFFFF' : null;
  // right arm: grips the wall, fixes the agal, or holds the dishdasha up
  const R = act === 'fix' ? [[134, 190], [172, 150], [146, 100]] : act === 'lift' ? [[134, 190], [156, 240], [140, 280]] : [[134, 190], [150, 140], [154, 82]];
  const Rp = R[2];
  const arms = limb([[66, 190], [52, 120], [46, 44]], 28) + limb(R, 28);
  const armsWear = cloth ? limb([[66, 190], [56, 140]], 26).replaceAll(c.fur, cloth) + limb([R[0], [(R[0][0] + R[1][0]) / 2 + 4, (R[0][1] + R[1][1]) / 2]], 26).replaceAll(c.fur, cloth) : '';
  const robe = dish ? `<path d="M56 228 C52 262 50 ${hemY - 30} 46 ${hemY} ${act === 'lift' ? `L120 ${hemY} C126 ${hemY - 6} 134 ${hemY - 2} 140 ${hemY + 2}` : ''} L154 ${hemY} C150 ${hemY - 30} 148 262 144 228Z" fill="#FFFFFF" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M60 ${hemY - 6} q40 6 86 0" stroke="#D5D9DE" stroke-width="2" fill="none"/>${o.lifted || act === 'lift' ? `<path d="M80 250 q6 16 2 30 M110 252 q-4 14 0 28 M128 246 q8 18 8 34" stroke="#D5D9DE" stroke-width="1.8" fill="none"/>` : `<path d="M100 236 v${hemY - 246}" stroke="#E2E5E9" stroke-width="1.6"/>`}` : '';
  const shorts = ghost && W.includes('shorts') ? `<path d="M58 246 C70 268 130 268 142 246 L146 274 L104 278 L100 266 L96 278 L54 274Z" fill="#F4F4F2" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>` : '';
  const legs = limb([[80, 258], [76, 296], [78, 326]], 26) + limb([[120, 258], [146, 282], [130, 300]], 26);
  const tail = `<path d="M100 262 C96 290 112 304 104 326 C100 336 112 340 116 330 C124 306 108 290 112 262Z" fill="${c.fur}" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>${tabby ? `<path d="M100 290 l12 -2 M104 310 l12 0" stroke="${c.stripe}" stroke-width="3.5" stroke-linecap="round"/>` : ''}`;
  const torso = `<path d="M100 164 C140 164 150 202 146 236 C142 262 124 272 100 272 C76 272 58 262 54 236 C50 202 60 164 100 164Z" fill="${cloth || c.fur}" stroke="${L}" stroke-width="${sw}"/>`
    + (cloth ? '' : key === 'calico' ? `<path d="M64 196 C84 190 96 206 90 230 C76 232 62 222 64 196Z" fill="${c.patch1}"/><path d="M118 220 C132 214 144 224 142 244 C130 248 118 240 118 220Z" fill="${c.patch2}"/>` : tabby ? `<path d="M66 200 q34 14 68 0 M62 222 q38 14 76 0 M66 244 q34 12 68 0" stroke="${c.stripe}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M100 172 v84" stroke="${c.stripe}" stroke-width="5" stroke-linecap="round" opacity=".7"/>` : '')
    + (hoodie ? `<path d="M64 176 C70 150 130 150 136 176 C126 204 74 204 64 176Z" fill="#145240" stroke="${L}" stroke-width="${sw}"/><text x="100" y="244" text-anchor="middle" font-family="Tajawal,sans-serif" font-weight="800" font-size="22" fill="#C6F36B">سكني</text>` : '');
  const head = `
    <path d="M44 106 L40 64 C40 58 46 56 50 60 L80 84 Z" fill="${c.fur}" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M156 106 L160 64 C160 58 154 56 150 60 L120 84 Z" fill="${key === 'calico' ? c.patch2 : c.fur}" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M100 76 C146 76 172 100 170 136 C168 168 138 182 100 182 C62 182 32 168 30 136 C28 100 54 76 100 76Z" fill="${c.fur}" stroke="${L}" stroke-width="${sw}"/>
    ${key === 'calico' ? `<path d="M58 92 C64 74 86 70 96 80 C92 94 76 104 60 106 Z" fill="${c.patch1}"/>` : ''}
    ${ghost ? `<path d="M92 80 l4 -10 l2 8 l5 -12 l1 12 l5 -8" stroke="${L}" stroke-width="1.6" fill="#fff" stroke-linejoin="round"/><path d="M32 128 l-10 4 l8 4 l-8 6 l12 0 M168 128 l10 4 l-8 4 l8 6 l-12 0" stroke="${L}" stroke-width="1.6" fill="#fff" stroke-linejoin="round"/>` : ''}
    ${tabby ? `<path d="M100 82 v22 M84 86 q3 10 5 18 M116 86 q-3 10 -5 18 M38 128 q10 2 16 8 M162 128 q-10 2 -16 8" stroke="${c.stripe}" stroke-width="4.5" stroke-linecap="round" fill="none"/>` : ''}
    <path d="M36 150 L22 146 M38 158 L24 162 M164 150 L178 146 M162 158 L176 162" stroke="${L}" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>
    ${o.look && ghost ? `<path d="M74 126 C80 122 90 122 98 126 M120 126 C128 122 136 122 142 126" stroke="${L}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M76 128 C78 136 94 136 96 128Z M121 128 C122 136 138 136 140 128Z" fill="#222"/><path d="M106 142 h8 l-4 4z" fill="#E9A0A8" stroke="${L}" stroke-width="1"/><path d="M104 154 q6 -3 12 0" stroke="${L}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : ''}
    ${o.look && !ghost ? `<path d="M52 98 L48 72 L70 88 Z M150 96 L153 72 L132 88 Z" fill="${c.ear}"/>
      <g class="cat-eyes"><ellipse cx="88" cy="132" rx="14" ry="16" fill="${L}"/><ellipse cx="134" cy="131" rx="12" ry="15" fill="${L}"/>
      <ellipse cx="88" cy="134" rx="11" ry="13" fill="${c.eye}"/><ellipse cx="134" cy="133" rx="9" ry="12" fill="${c.eye}"/>
      <ellipse cx="89" cy="135" rx="6.5" ry="9.5" fill="#14110F"/><ellipse cx="135" cy="134" rx="5.5" ry="9" fill="#14110F"/>
      <circle cx="93" cy="127" r="5" fill="#fff"/><circle cx="138" cy="126" r="4.5" fill="#fff"/></g>
      <ellipse cx="70" cy="152" rx="9" ry="5.5" fill="#FF8FA0" opacity=".45"/><ellipse cx="150" cy="150" rx="8" ry="5" fill="#FF8FA0" opacity=".45"/>
      <path d="M106 147 C106 144 116 144 116 147 C116 150 112 152 111 152 C110 152 106 150 106 147Z" fill="#F07C8E" stroke="${L}" stroke-width="1.2"/>
      <path d="M111 152 v3 M111 155 q-5 6 -10 2 M111 155 q5 6 10 2" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M103 159 q8 7 15 0" stroke="${L}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` : ''}
    ${W.includes('cap') ? `<path d="M46 106 C44 70 74 58 100 58 C126 58 156 70 154 106 Z" fill="#0E3B2E" stroke="${L}" stroke-width="${sw}"/><path d="M100 58 v48" stroke="#C6F36B" stroke-width="2"/>` : ''}
    ${W.includes('crown') ? `<path d="M68 80 L72 52 L86 68 L100 48 L114 68 L128 52 L132 80 Z" fill="#F6C945" stroke="#9A7310" stroke-width="2" stroke-linejoin="round"/>` : ''}
    ${W.includes('ghutra') ? (o.look
      ? `<path d="M100 46 C152 46 180 86 174 132 C184 156 182 184 176 200 L152 200 C156 180 156 160 150 144 C146 110 126 96 100 96 C74 96 54 110 50 144 C44 160 44 180 48 200 L24 200 C18 184 16 156 26 132 C20 86 48 46 100 46Z" fill="#FFFFFF" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/>`
      : `<path d="M100 48 C148 48 174 80 170 124 C178 150 180 178 174 200 L26 200 C20 178 22 150 30 124 C26 80 52 48 100 48Z" fill="#FFFFFF" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M58 150 q42 14 84 0 M50 178 q50 14 100 0 M100 104 v90" stroke="#D5D9DE" stroke-width="1.8" fill="none"/>`)
      + `<g class="agal"><ellipse cx="100" cy="90" rx="58" ry="12" fill="none" stroke="#1A1A1A" stroke-width="5"/><ellipse cx="100" cy="97" rx="58" ry="12" fill="none" stroke="#1A1A1A" stroke-width="4" opacity=".85"/></g>` : ''}`;
  const w = o.w || 100, h = Math.round(w * 340 / 200);
  return `<svg class="${o.cls || ''}" width="${w}" height="${h}" viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg">${tail}${legs}${sole(78, 326)}${sole(130, 300)}${robe}${arms}${torso}${shorts}${armsWear}<g class="cat-head">${head}</g>${paw(46, 40)}${paw(Rp[0], Rp[1] - 4)}</svg>`;
}
