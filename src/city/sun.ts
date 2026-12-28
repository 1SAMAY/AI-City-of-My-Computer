// Fractional-year approximation for solar declination and equation of time.
export function solarLight(now:Date,coordinates?:[number,number]){
  const hour=now.getHours()+now.getMinutes()/60;
  let elevation=Math.sin((hour-6)*Math.PI/12);
  if(coordinates){
    const rad=Math.PI/180,latitude=coordinates[0]*rad;
    const year=now.getFullYear();
    const days=(Date.UTC(year,now.getMonth(),now.getDate())-Date.UTC(year,0,1))/86400000;
    const g=2*Math.PI/365*(days+(hour-12)/24);
    const c=Math.cos,s=Math.sin;
    const correction=229.18*(0.000075+0.001868*c(g)-0.032077*s(g)-0.014615*c(2*g)-0.040849*s(2*g));
    const dec=0.006918-0.399912*c(g)+0.070257*s(g)-0.006758*c(2*g)+0.000907*s(2*g)-0.002697*c(3*g)+0.00148*s(3*g);
    const angle=(hour*15+now.getTimezoneOffset()/4+coordinates[1]+correction/4-180)*rad;
    elevation=s(latitude)*s(dec)+c(latitude)*c(dec)*c(angle);
  }
  return Math.max(0,Math.min(1,0.5+2*elevation));
}
