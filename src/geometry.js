// World units. The same dimensions drive contacts, artwork and workshop previews.
export const pickup=34, relay=150, shotRadius=17, shotSpeed=275, flight=1.3, hop=44
const circles={sickle:26,flail:23,rake:48,chute:35,vac:108,hammer:85,coil:90,gen:relay,cpu:135}
export function geometry(b,t,power=1){
 const id=t.id
 if(id==='core')return {radius:b.unit===23?25:b.unit}
 if(id==='blade')return {radius:b.unit*.75}
 if(id==='fire'){
  const ratio=t.net?.ratio||0
  return {radius:98*ratio,angle:.38+.1*ratio}
 }
 if(id==='frost'||id==='oil')return {radius:115,angle:.65}
 if(id==='saw')return {length:46,radius:13}
 if(id==='laser')return {length:185*power,radius:10}
 if(id==='launcher'||id==='boom')return {length:shotSpeed*flight*(id==='boom' ? .5 : 1),radius:shotRadius}
 return {radius:circles[id]||0}
}
export const landingTime=.32
