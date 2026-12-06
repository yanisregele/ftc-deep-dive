/** Bee behaviour is independent of trivia state and score. Randomness is injectable for tests. */
export const BEE_KINDS = ["worker","tiny","bumble","pollen","sleepy","guard"] as const;
export const BEE_ACTIONS = ["fly","hover","orbit","feed","walk","fan","deliver","rest","pair","curious"] as const;
type Point = { x:number; y:number };
export type Bee = { kind:typeof BEE_KINDS[number]; action:typeof BEE_ACTIONS[number]; born:number; life:number; phase:number; wingSpeed:number; speed:number; size:number; start:Point; end:Point; landing:number; direction:number };
export function newBee(now:number,width:number,height:number,random= Math.random):Bee {
  const kind = BEE_KINDS[Math.floor(random()*BEE_KINDS.length)];
  const actions=[...BEE_ACTIONS,"feed","feed"] as const;
  const action = actions[Math.floor(random()*actions.length)];
  const edge = Math.floor(random()*4), direction = edge%2 ? -1 : 1;
  const start = edge<2 ? {x:edge ? width+70:-70,y:height*(.18+random()*.62)} : {x:random()*width,y:edge===2 ? -70:height+70};
  return {kind,action,born:now,life:8+random()*11,phase:random()*Math.PI*2,wingSpeed:9+random()*12,speed:.7+random()*.7,
    size:(kind==="tiny"?.55:kind==="bumble"?1.45:.85+random()*.35),start,end:{x:direction>0?width+90:-90,y:height*(.15+random()*.7)},landing:Math.floor(random()*10),direction};
}
const smooth = (t:number) => {const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
export function beePose(bee:Bee,now:number,landings:readonly Point[],robot:Point,velocity:number) {
  const age=Math.max(0,now-bee.born), t=age/bee.life;
  const destination=landings[bee.landing%landings.length] ?? bee.end;
  const landed=["feed","walk","fan","deliver","rest"].includes(bee.action);
  let x=bee.start.x+(bee.end.x-bee.start.x)*t, y=bee.start.y+(bee.end.y-bee.start.y)*t+Math.sin(age*bee.speed*2+bee.phase)*14, angle=0;
  let state:string=bee.action;
  if(landed){
    const approach=smooth(age/2), exit=smooth((t-.78)/.22);
    x=bee.start.x+(destination.x-bee.start.x)*approach+(bee.end.x-destination.x)*exit;
    y=bee.start.y+(destination.y-bee.start.y)*approach+(bee.end.y-destination.y)*exit;
    state=age<2?"arriving":t>.78?"leaving":bee.action;
    if(state==="walk")x+=Math.sin(age*.7)*22;
    if(state==="feed")angle=55+Math.sin(age*7+bee.phase)*4;
    if(state==="rest")angle=-12;
  }else if(bee.action==="orbit"){
    const blend=smooth(age/2); x=x*(1-blend)+(destination.x+Math.cos(age*bee.speed)*48)*blend;y=y*(1-blend)+(destination.y+Math.sin(age*bee.speed)*35)*blend;
  }else if(bee.action==="hover"){
    const blend=smooth(age/2);x=x*(1-blend)+(destination.x+Math.sin(age*.7+bee.phase)*12)*blend;y=y*(1-blend)+(destination.y+Math.sin(age*1.4)*9)*blend;
  }else if(bee.action==="curious"){
    const blend=smooth(age/2)*(1-smooth((t-.7)/.3));x=x*(1-blend)+(robot.x-65+Math.sin(age)*12)*blend;y=y*(1-blend)+(robot.y-35+Math.sin(age*.9)*15)*blend;
  }
  const dx=x-robot.x,dy=y-robot.y,near=Math.hypot(dx,dy);
  if(near<64 && !landed){const push=(64-near)/64*18;x+=dx/(near||1)*push;y+=dy/(near||1)*push;}
  if(!landed)y-=velocity*18*Math.sin(bee.phase);
  const wing=state==="rest"?.2:state==="feed"?.45+.05*Math.sin(age*6):.3+.7*Math.abs(Math.sin(age*bee.wingSpeed+bee.phase));
  return {x,y,angle,direction:bee.action==="orbit" ? Math.cos(age*bee.speed)>0?1:-1:bee.direction,state,wing,
    chew:state==="feed"?Math.sin(age*13+bee.phase):0,opacity:smooth(age/.6)*(1-smooth((t-.9)/.1)),done:t>=1};
}
