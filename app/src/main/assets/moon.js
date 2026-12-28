'use strict';
// Could the new crescent be seen in the evening? Worked out on the phone, from the place alone.
// Moon position: Meeus, Astronomical Algorithms, chapter 47, main terms. Visibility: Yallop's q (NAO Technical Note 69).
const crescent=(()=>{
 const rad=Math.PI/180,sin=x=>Math.sin(x*rad),cos=x=>Math.cos(x*rad),turn=x=>((x%360)+360)%360;
 // D, M, M', F, longitude and distance
 const along=[[0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831]];
 const across=[[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200]];
 function sky(at,lat,lon){
  const days=at/86400000-10957.5,T=(days+.0008)/36525;
  const D=297.8501921+445267.1114034*T,M=357.5291092+35999.0502909*T,A=134.9633964+477198.8675055*T,F=93.272095+483202.0175233*T,tilt=23.4393-.013*T;
  let l=0,r=0,b=0;
  for(const [d,m,a,f,x,y] of along){const v=d*D+m*M+a*A+f*F;l+=x*sin(v);r+=y*cos(v)}
  for(const [d,m,a,f,x] of across)b+=x*sin(d*D+m*M+a*A+f*F);
  const sun=280.46646+36000.76983*T+(1.914602-.004817*T)*sin(M)+.019993*sin(2*M)+.000289*sin(3*M);
  const spin=280.46061837+360.98564736629*days+lon;
  const height=(x,y)=>{const right=Math.atan2(sin(x)*cos(tilt)-Math.tan(y*rad)*sin(tilt),cos(x))/rad,up=Math.asin(sin(y)*cos(tilt)+cos(y)*sin(tilt)*sin(x))/rad;
   return Math.asin(sin(lat)*sin(up)+cos(lat)*cos(up)*cos(spin-right))/rad};
  const moon=218.3164477+481267.88123421*T+l/1e6,side=b/1e6;
  return {moon:height(moon,side),sun:height(sun,0),gap:Math.acos(cos(side)*cos(moon-sun))/rad,parallax:Math.asin(6378.14/(385000.56+r/1000))/rad}
 }
 // The moment a height falls through a limit, within a window.
 function falls(from,to,height){
  if(height(from)<0||height(to)>0)return null;
  while(to-from>2000){const half=(from+to)/2;if(height(half)>0)from=half;else to=half}
  return from
 }
 const seen=new Map();
 // yes: easy to see in a clear sky. no: below the horizon at sunset, or too thin even for a telescope. maybe: between.
 return (day,lat,lon)=>{
  const key=day+lat+','+lon;if(seen.has(key))return seen.get(key);
  const noon=Date.parse(day+'T12:00:00Z')-lon*240000,at=t=>sky(t,lat,lon);let found=null;
  const sunset=falls(noon,noon+12*3600000,t=>at(t).sun+.833);
  if(sunset!==null){
   const over=t=>{const s=at(t);return s.moon-.7275*s.parallax+.5667};
   const moonset=over(sunset)<=0?sunset:falls(sunset,sunset+6*3600000,over);
   if(moonset===sunset)found={see:'no',lag:0,q:-1};
   else if(moonset!==null){
    const s=at(sunset+(moonset-sunset)*4/9),wide=.27245*s.parallax*60*(1+sin(s.moon)*sin(s.parallax))*(1-cos(s.gap));
    const q=(s.moon-s.sun-(11.8371-6.3226*wide+.7319*wide**2-.1018*wide**3))/10;
    found={see:q>.216?'yes':q<-.232?'no':'maybe',lag:Math.round((moonset-sunset)/60000),q:+q.toFixed(3)}
   }else found={see:'yes',lag:360,q:9}
  }
  seen.set(key,found);return found
 }
})();
if(typeof module!=='undefined')module.exports={crescent};
