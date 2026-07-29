(function(global){
  'use strict';

  const FCScorm={
    api:null,
    initialized:false,
    finished:false,
    wasInitialized:false,

    findAPI(start){
      let current=start;
      let attempts=0;
      try{
        while(current&&attempts<12){
          if(current.API)return current.API;
          if(!current.parent||current.parent===current)break;
          current=current.parent;
          attempts++;
        }
      }catch(_e){}
      try{if(global.opener&&global.opener.API)return global.opener.API;}catch(_e){}
      return null;
    },

    init(){
      try{
        this.api=this.findAPI(global);
        if(!this.api)return false;
        const result=this.api.LMSInitialize('');
        this.initialized=result===true||result==='true';
        if(this.initialized)this.wasInitialized=true;
        if(this.initialized){
          const status=this.get('cmi.core.lesson_status');
          if(!status||status==='not attempted')this.set('cmi.core.lesson_status','incomplete');
          this.set('cmi.core.score.min','0');
          this.set('cmi.core.score.max','5');
          this.commit();
        }
        return this.initialized;
      }catch(error){console.warn('SCORM: no fue posible inicializar.',error);return false;}
    },

    get(key){
      try{return this.initialized?String(this.api.LMSGetValue(key)||''):'';}catch(_e){return'';}
    },

    set(key,value){
      try{return this.initialized?this.api.LMSSetValue(key,String(value)):false;}catch(_e){return false;}
    },

    commit(){
      try{return this.initialized?this.api.LMSCommit(''):false;}catch(_e){return false;}
    },

    getStudentName(){return this.get('cmi.core.student_name');},

    saveProgress(state){
      if(!this.initialized||this.finished)return false;
      const score=Number(state.score||0);
      this.set('cmi.core.score.raw',score.toFixed(2));
      this.set('cmi.core.lesson_status',state.completed?(score>=3?'passed':'failed'):'incomplete');
      this.set('cmi.core.lesson_location',`${state.worldIndex||0}:${state.worldProgress||0}:${state.phase||'flight'}`);
      const slim={
        v:1,
        seed:state.seed,
        worlds:state.selectedWorlds,
        wi:state.worldIndex,
        wp:state.worldProgress,
        score:Number(score.toFixed(2)),
        hull:state.hull,
        integrity:state.integrity,
        hints:state.hints,
        streak:state.streak,
        mode:state.mode,
        completed:!!state.completed,
        answers:(state.answers||[]).slice(-30).map(a=>[a.id,a.correct?1:0,a.delta,a.event,a.world])
      };
      this.set('cmi.suspend_data',JSON.stringify(slim).slice(0,3900));
      return this.commit();
    },

    finish(score,status,location){
      if(!this.initialized||this.finished)return false;
      const value=Math.max(0,Math.min(5,Number(score)||0));
      const finalStatus=status||(value>=3?'passed':'failed');
      this.set('cmi.core.score.min','0');
      this.set('cmi.core.score.max','5');
      this.set('cmi.core.score.raw',value.toFixed(2));
      this.set('cmi.core.lesson_status',finalStatus);
      if(location)this.set('cmi.core.lesson_location',location);
      this.set('cmi.core.exit','');
      this.commit();
      try{this.api.LMSFinish('');}catch(_e){}
      this.finished=true;
      this.initialized=false;
      return true;
    }
  };

  global.FCScorm=FCScorm;
})(window);
