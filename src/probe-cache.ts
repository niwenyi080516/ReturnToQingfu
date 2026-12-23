// One active + one recently seen environmental probe. Dispose every evicted GPU target.
export class ProbeCache<T extends {dispose():void}>{
 private entries=new Map<number,T>();private capacity:number;constructor(capacity=2){this.capacity=capacity}
 get(key:number,build:()=>T){let found=this.entries.get(key);if(found)this.entries.delete(key);else found=build();this.entries.set(key,found)
  if(this.entries.size>this.capacity){const oldest=this.entries.keys().next().value!;this.entries.get(oldest)!.dispose();this.entries.delete(oldest)}return found}
 clear(){for(const target of this.entries.values())target.dispose();this.entries.clear()}
}
