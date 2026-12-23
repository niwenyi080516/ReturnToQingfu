import * as T from 'three'
const clamp=T.MathUtils.clamp
// Presentation-only capture in world space. Existing foot plant anchors gait
// cycles; this lock bridges the last contact into the deceleration pose.
export class BrakeSupport {
  private swingAt=Infinity
  private initiateSpeed=0
  private landing=new T.Vector3()
  private speed=0
  private age=Infinity
  private who=-1
  private toe=0
  private anchor=new T.Vector3()
  private tmp=new T.Vector3()
  private pivot=new T.Vector3()
  private lastYaw=0
  private intake=false
  update(speed:number,dt:number,angle:number,enabled:boolean,shoes:readonly T.Bone[]) {
    const a=(speed-this.speed)/Math.max(.001,dt),prev=this.speed
    this.speed=speed
    if(!enabled||dt<=0||dt>.12){this.who=-1;this.age=Infinity;this.intake=false;return}
    if(this.who!==-1){
      this.age+=dt
      const turned=Math.abs(Math.atan2(Math.sin(angle-this.lastYaw),Math.cos(angle-this.lastYaw)))
      // A deliberate restart, mid-run speed change or yaw turn should never
      // pin the player to the floor; the ordinary gait resumes immediately.
      if(this.age>.86||(speed>.35&&a>2.5)||(this.age>.20&&speed>1.65&&a>-.7)||turned>.68)this.who=-1
    }
    const braking=prev>.65&&a< -3.7
    if(braking&&!this.intake&&this.who===-1){
      let lowest=Infinity
      for(let i=0;i<2;i++){
        const m=shoes[i];m.updateWorldMatrix(true,false)
        for(const z of [.072,-.172]){
          this.tmp.set(0,-.067,z).applyMatrix4(m.matrixWorld)
          if(this.tmp.y<lowest){lowest=this.tmp.y;this.who=i;this.toe=z;this.anchor.copy(this.tmp)}
        }
      }
      this.age=0;this.lastYaw=angle;this.swingAt=Infinity;this.initiateSpeed=prev
    }
    this.intake=braking
  }
  sample(j:number,root:T.Vector3,yaw:number,side:number,pitch:number,floorY:number){
    if(j!==this.who)return undefined
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    let dx=this.anchor.x-root.x,dz=this.anchor.z-root.z
    if(Math.hypot(dx,dz)>1.4){this.who=-1;return undefined} // map teleport
    const baseY=-.067*Math.cos(pitch)-this.toe*Math.sin(pitch)
    const baseZ=-.067*Math.sin(pitch)+this.toe*Math.cos(pitch)
    // A trailing sprint shoe beyond the reachable leg span needs a genuine
    // recovery step, not a toe clamped to the ground and dragged forward.
    let arc=0,pivotY=this.anchor.y
    if(this.initiateSpeed>3.3&&this.swingAt===Infinity&&Math.abs(floorY-root.y)<.036&&sin*dx-cos*dz+baseZ<-.405){
      this.swingAt=this.age
      const step=.045*Math.min(this.speed,5)
      const lx=side*.095,lz=-.055+this.toe
      this.landing.set(root.x+cos*lx-sin*lz+step*sin,floorY+.016,root.z+sin*lx+cos*lz-step*cos)
    }
    if(this.swingAt!==Infinity){
      const phase=clamp((this.age-this.swingAt)/.255,0,1)
      const blend=phase**3*(10+phase*(-15+6*phase))
      const q=this.tmp.lerpVectors(this.anchor,this.landing,blend)
      dx=q.x-root.x;dz=q.z-root.z;pivotY=q.y
      arc=.128*Math.sin(phase*Math.PI)**.9
    }
    const w=1-T.MathUtils.smoothstep(this.age,.51,.84)
    // A final modest weight transfer lets the trailing shoe step back to a
    // neutral stance. Limit extension on aggressive sprint releases.
    this.pivot.set(clamp(sin*dx-cos*dz+baseZ,-.54,.52),
      clamp(pivotY-root.y-baseY,.054,.21),clamp(cos*dx+sin*dz-side*.095,-.115,.115))
    return {reach:this.pivot.x,y:this.pivot.y,lateral:this.pivot.z,weight:w,lift:arc+.038*Math.sin(Math.PI*(1-w))}
  }
}
