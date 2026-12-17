export type Motion = {
  set(values:Record<string,number>, options?: {detail:number}):void;
  destroy():void;
  anchor(name:string, point:number[]): {world:number[]; screen:[number,number]};
};
export const TURN: {
  prepare(data:unknown):unknown;
  cams(scene:unknown,values:Record<string,number>):unknown;
  anchor(scene:unknown,cams:unknown,name:string,point:number[],direction:number[]):{
    world:number[]; screen:[number,number]; direction:number[];
  };
  mount(container:HTMLElement, data:unknown, options?:{ onHold?:()=>void }):Motion };
export const TURN_CSS: string;
