import type {BoardCommand} from './protocol';
const number=(n:number)=>Number(n.toPrecision(10)).toString();
const factor=(n:number)=>n<0?`(${n})`:String(n);
// Pure, local mathematics: never execute model-generated expressions or SVG.
export function materializeBoard(command:BoardCommand):BoardCommand{
 const plot=command.plot;if(!plot)return command;
 if(plot.kind==='determinant2'){
  if(!plot.values)return {...command,mode:'equation',shapes:[],nodes:[],edges:[],equations:[String.raw`\begin{vmatrix}a&b\\c&d\end{vmatrix}=ad-bc`]};
  const [a,b,c,d]=plot.values,ad=a*d,bc=b*c;
  return {...command,mode:'equation',shapes:[],nodes:[],edges:[],equations:[
   `\\begin{vmatrix}${a}&${b}\\\\${c}&${d}\\end{vmatrix} = ${factor(a)}\\times${factor(d)}-${factor(b)}\\times${factor(c)}`,
   `${ad}-${factor(bc)}=${ad-bc}`,
  ]};
 }
 if(plot.kind==='circle')return {...command,mode:'diagram',equations:[],nodes:[],edges:[],shapes:[
  {kind:'circle',x:50,y:50,r:28},
  {kind:'line',x:22,y:50,x2:78,y2:50,color:'gold'},
  {kind:'line',x:50,y:50,x2:78,y2:50,color:'mint'},
  {kind:'circle',x:50,y:50,r:1},
  {kind:'label',x:63,y:43,label:`${plot.radiusLabel} = ${number(plot.radius)}`,color:'mint'},
  {kind:'label',x:50,y:63,label:`${plot.diameterLabel} = ${number(plot.radius*2)}`,color:'gold'},
 ]};
 const scale=60/Math.max(plot.base,plot.height),w=plot.base*scale,h=plot.height*scale,corner=Math.min(5,w/4,h/4);
 return {...command,mode:'diagram',equations:[],nodes:[],edges:[],shapes:[
  {kind:'polygon',points:[{x:20,y:80-h},{x:20,y:80},{x:20+w,y:80}]},
  {kind:'polyline',points:[{x:20,y:80-corner},{x:20+corner,y:80-corner},{x:20+corner,y:80}]},
  {kind:'label',x:13,y:80-h/2,label:number(plot.height)},
  {kind:'label',x:20+w/2,y:89,label:number(plot.base)},
  {kind:'label',x:28+w/2,y:73-h/2,label:number(Math.hypot(plot.base,plot.height)),color:'gold'},
 ]};
}
