import {COLS,TOTAL_CELLS} from './config.js?v=0.15.0'
import {bounds,growable} from './lawn.js?v=0.15.0'

export const equipment={
 mist:{name:'Sprinkler',price:320,radius:6,rate:2,color:'#76e5ff'},
 rotor:{name:'Rotary sprinkler',price:850,radius:12,rate:4,color:'#71abff'},
 seed:{name:'Seed spreader',price:1250,radius:5,rate:7,color:'#ffca5c'}
}
export function fits(box,i){
 return Number.isInteger(i)&&i>=0&&i<TOTAL_CELLS&&growable(box,i)
}
export function validateSites(land,sites){
 const box=bounds(land)
 if(!Array.isArray(sites)||sites.length>TOTAL_CELLS||sites.some(t=>!t||!Object.hasOwn(equipment,t.kind)||
  !fits(box,t.i)||!Number.isFinite(t.progress)||t.progress<0||t.progress>=1)||
  new Set(sites.map(t=>t.i)).size!==sites.length)throw Error('Invalid field equipment.')
 return structuredClone(sites)
}
export function install(s,kind,i,existing=null){
 const spec=equipment[kind]
 if(!spec||!fits(bounds(s.land),i)||s.sites.some(t=>t!==existing&&t.i===i))return false
 if(existing){
  if(!s.sites.includes(existing)||existing.kind!==kind)return false
  existing.i=i
 }else{
  if(s.coins<spec.price)return false
  s.coins-=spec.price;s.sites.push({kind,i,progress:0})
 }
 return true
}
export function sellSite(s,t){
 const index=s.sites.indexOf(t)
 if(index<0)return false
 s.sites.splice(index,1);s.coins+=Math.floor(equipment[t.kind].price*.75)
 return true
}
export function growLocal(s,soil,dt,ids){
 for(const site of s.sites){
  const {rate,radius}=equipment[site.kind]
  site.progress+=rate*dt
  if(site.progress<1)continue
  const x=site.i%COLS,y=Math.floor(site.i/COLS)
  while(site.progress>=1){
   site.progress--
   const start=Math.floor(Math.random()*soil.length)
   for(let j=0;j<soil.length;j++){
    const k=(start+j)%soil.length,i=soil[k]
    if((i%COLS-x)**2+(Math.floor(i/COLS)-y)**2>radius**2)continue
    soil[k]=soil.at(-1);soil.pop()
    s.cut[i]=0;s.cutCount--;ids.push(i);break
   }
  }
 }
}
