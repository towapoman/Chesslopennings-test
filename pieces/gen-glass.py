import os,sys
# GLASS: clear glass (white) and smoked glass (black). See-through bodies, thicker (darker) at the edges,
# a light rim inside the outline, a long shine on the left and a dark refraction band on the right.
# Usage: python3 gen-glass.py <pieces dir>
OUT=sys.argv[1]
SIL={
 'P':'M22.5,8 A5.5,5.5 0 0 0 18.8,17.6 C16.8,19 15.5,21 15.5,23.5 L18.8,23.5 C17.5,27.5 14.8,31 13,35 L32,35 C30.2,31 27.5,27.5 26.2,23.5 L29.5,23.5 C29.5,21 28.2,19 26.2,17.6 A5.5,5.5 0 0 0 22.5,8Z',
 'R':'M12,8 L16.5,8 L16.5,11 L20.2,11 L20.2,8 L24.8,8 L24.8,11 L28.5,11 L28.5,8 L33,8 L33,15 L30,17.5 L31,31 L33,35 L12,35 L14,31 L15,17.5 L12,15Z',
 'B':'M22.5,4 C29,9 30.5,16 27.5,22 L29,24 L26.5,26 C28,29 30,32 31,35 L14,35 C15,32 17,29 18.5,26 L16,24 L17.5,22 C14.5,16 16,9 22.5,4Z',
 'N':'M13,35 L33,35 C33,24 32,14 26,9 L25,4 L22,8.5 L20,5 L18.5,10 C14,13 10,18 9,22 L11,25.5 L15.5,24 L19.5,21 C15,26 13,30 13,35Z',
 'Q':'M10,9.5 L14.5,22 L13,35 L32,35 L30.5,22 L35,9.5 L28.5,17 L27.5,6.5 L22.5,16 L17.5,6.5 L16.5,17Z',
 'K':'M21,2 L24,2 L24,5 L27,5 L27,8 L24,8 L24,11 C29,10.5 33,13 32,17.5 L29,22 L31,35 L14,35 L16,22 L13,17.5 C12,13 16,10.5 21,11 L21,8 L18,8 L18,5 L21,5Z'}
BASE='M9.5,40 C9.5,37 11,35 13,35 L32,35 C34,35 35.5,37 35.5,40Z'
# cut lines on the glass (facets), per piece
CUT={'P':'M22.5,8.5 V17 M16,23.5 H29 M19,23.5 L16,33 M26,23.5 L29,33',
     'R':'M15,17.5 H30 M14.3,31 H30.7 M22.5,11 V35',
     'B':'M22.5,4.5 C20,9 20,15 22,21.5 M17.5,22 H27.5 M18.5,26 H26.5 M20,10 L25.5,15',
     'N':'M26,9 C27,16 27,26 27,34.5 M18.5,10 C21,12 23,14 24,17 M13.5,31 H32',
     'Q':'M14.5,22 H30.5 M22.5,16 V34.5 M13.6,30 H31.4',
     'K':'M16,22 H29 M22.5,11 V34.5 M13.5,17.5 H31.5'}
def piece(side,n):
  W=side=='w'
  # tint: clear icy glass / smoked dark glass
  mid,edge,rim,line=(('#e8f6ff','#9fc4d8','#ffffff','#5b7f94') if W else ('#3a4250','#0d1118','#9fb6c8','#020305'))
  a0,a1=(.38,.82) if W else (.62,.93)
  sil=SIL[n]
  defs=(f'<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="{edge}" stop-opacity="{a1}"/>'
        f'<stop offset=".3" stop-color="{mid}" stop-opacity="{a0}"/><stop offset=".62" stop-color="{mid}" stop-opacity="{a0}"/>'
        f'<stop offset="1" stop-color="{edge}" stop-opacity="{a1}"/></linearGradient>'
        f'<linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="{.35 if W else .18}"/>'
        f'<stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        f'<clipPath id="c"><path d="{sil}"/><path d="{BASE}"/></clipPath></defs>')
  body=lambda d:(f'<path d="{d}" fill="url(#g)"/><path d="{d}" fill="url(#v)"/>')
  inner=(f'<g clip-path="url(#c)">'
         # rim light just inside the outline, offset up-left; dark band offset down-right (refraction)
         f'<path d="{sil}" fill="none" stroke="{rim}" stroke-opacity="{.9 if W else .55}" stroke-width="1.6" transform="translate(.7,.7)"/>'
         f'<path d="{sil}" fill="none" stroke="{edge}" stroke-opacity=".9" stroke-width="2.4" transform="translate(-1.1,-.4)"/>'
         f'<path d="{CUT[n]}" fill="none" stroke="{rim}" stroke-opacity="{.55 if W else .3}" stroke-width=".7" stroke-linecap="round"/>'
         # long shine on the left, and a spot
         f'<path d="M15.5,10 C13.5,18 13.8,27 15.8,38" fill="none" stroke="#fff" stroke-opacity="{.85 if W else .55}" stroke-width="1.5" stroke-linecap="round"/>'
         f'<path d="M18,14 C17,20 17.2,25 18,30" fill="none" stroke="#fff" stroke-opacity="{.45 if W else .25}" stroke-width=".8" stroke-linecap="round"/>'
         f'<ellipse cx="20" cy="10" rx="1.4" ry=".8" fill="#fff" opacity="{.9 if W else .6}" transform="rotate(-35 20 10)"/>'
         f'</g>')
  out=(f'<g fill="none" stroke="{line}" stroke-width="1.3" stroke-linejoin="round"><path d="{sil}"/><path d="{BASE}"/></g>')
  return defs+body(BASE)+body(sil)+inner+out
os.makedirs(f'{OUT}/crystal',exist_ok=True)
for s in 'wb':
  for n in SIL:
    open(f'{OUT}/crystal/{s}{n}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">{piece(s,n)}</svg>')
