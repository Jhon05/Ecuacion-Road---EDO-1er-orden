(function(global){
  'use strict';

  const T=String.raw;
  const WORLD_CATALOG=[
    {id:1,key:'fundamentos-separables',title:'Vuelta 1 · Fundamentos y separables',short:'PVI · EXISTENCIA · SEPARABLES',topics:['Nociones generales','Problemas de valor inicial','Existencia y unicidad','Variables separables'],subtopics:['fundamentos','pvi','separables']},
    {id:2,key:'homogeneas-exactas',title:'Vuelta 2 · Homogéneas y exactas',short:'HOMOGÉNEAS · EXACTAS · FACTOR INTEGRANTE',topics:['Ecuaciones homogéneas','Sustitución y=vx','Ecuaciones exactas','Factor integrante'],subtopics:['homogeneas','exactas','factor-integrante']},
    {id:3,key:'lineales-bernoulli',title:'Vuelta 3 · Lineales y Bernoulli',short:'LINEALES · BERNOULLI',topics:['Ecuación lineal de primer orden','Factor integrante lineal','Problemas de valor inicial','Ecuación de Bernoulli'],subtopics:['lineales','bernoulli']},
    {id:4,key:'aplicaciones-modelos',title:'Vuelta 4 · Aplicaciones y modelos',short:'TRAYECTORIAS · MEZCLAS · POBLACIONES',topics:['Trayectorias ortogonales','Problemas de mezclas','Dinámica de poblaciones','Modelo logístico'],subtopics:['trayectorias','mezclas','poblaciones','logistico']}
  ];

  function normalizeTex(input){
    // El banco ya usa TeX explícito mediante String.raw. No se reescriben
    // comandos: así se evita corromper \dfrac, \partial, \sqrt o \int.
    return String(input??'').replace(/\\/g,'\\').replace(/−/g,'-').replace(/′/g,"'");
  }
  const m=tex=>`\\(${normalizeTex(tex)}\\)`;
  const d=tex=>`\\[${normalizeTex(tex)}\\]`;
  const letters='ABCDEFGHIJ'.split('');

  function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  function shuffle(array,rng){const out=array.slice();for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
  function pick(array,rng){return array[Math.floor(rng()*array.length)];}
  function canonicalOptionKey(value){
    return normalizeTex(String(value??''))
      .replace(/<[^>]*>/g,'').replace(/\\[()\[\]]/g,'')
      .replace(/\\(?:left|right|displaystyle|,|!)/g,'')
      .replace(/\s+/g,'').toLowerCase();
  }
  function optionSet(correct,distractors,rng){
    const values=[];const seen=new Set();
    [correct,...distractors].forEach(value=>{const key=canonicalOptionKey(value);if(!seen.has(key)){seen.add(key);values.push(value);}});
    const fallback=[m(T`y=C`),m(T`y=0`),m(T`x=C`),'No existe una solución real.','La información es insuficiente.','Ninguna de las expresiones anteriores.'];
    fallback.forEach(value=>{if(values.length>=6)return;const key=canonicalOptionKey(value);if(!seen.has(key)){seen.add(key);values.push(value);}});
    if(values.length<6)throw new Error(`Pregunta con menos de seis opciones distintas: ${canonicalOptionKey(correct)}`);
    const mixed=shuffle(values.slice(0,6),rng);
    return {options:mixed.map((html,index)=>({letter:letters[index],html,value:index})),answer:mixed.findIndex(value=>canonicalOptionKey(value)===canonicalOptionKey(correct))};
  }
  function visual(world){
    const sets={
      1:[['MODELO','EDO'],['CONDICIÓN','PVI'],['MÉTODO','SEPARAR'],['CONTROL','VERIFICAR']],
      2:[['FORMA','y=vx'],['PRUEBA','M_y=N_x'],['POTENCIAL','Φ=C'],['AJUSTE','μ']],
      3:[['ESTÁNDAR','y′+Py=Q'],['FACTOR','μ=e^{∫P}'],['CAMBIO','v=y^{1-n}'],['CONTROL','PVI']],
      4:[['FAMILIA','CURVAS'],['BALANCE','ENTRA−SALE'],['POBLACIÓN','P′=kP'],['LÍMITE','K']]
    };
    return {kind:'catalog',items:sets[world]||sets[1]};
  }
  function add(bank,q,event='normal'){
    const clean={...q};delete clean.id;
    const created={...clean,id:`ER-EDO-${event.toUpperCase()}-${String(bank.length+1).padStart(3,'0')}`,instruction:clean.instruction||'Analiza el modelo y selecciona un procedimiento matemáticamente válido.',verified:true,event,visual:clean.visual||visual(clean.world)};
    normalizeQuestionTypography(created);
    ensureUniqueOptions(created);
    bank.push(created);
  }
  function mcq(bank,q,correct,distractors,rng,event='normal'){add(bank,{...q,type:'mcq',...optionSet(correct,distractors,rng)},event);}
  function numeric(bank,q,value,event='normal'){add(bank,{...q,type:'numeric',answerValue:value,tolerance:1e-8},event);}
  function rationalLatex(num,den=1){
    const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);const g=gcd(num,den)||1;num/=g;den/=g;
    return den===1?String(num):T`\dfrac{${num}}{${den}}`;
  }


  function normalizeQuestionTypography(question){
    const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
    const clean=value=>String(value??'')
      .replace(/\\\\/g,'\\')
      .replace(/(\d+)\\cdot(\d+)([a-zA-Z])/g,(_m,a,b,v)=>`${Number(a)*Number(b)}${v}`)
      .replace(/\\dfrac\{(-?\d+)\}\{(-?\d+)\}/g,(_m,aRaw,bRaw)=>{
        let a=Number(aRaw),b=Number(bRaw);if(!b)return _m;const g=gcd(a,b)||1;a/=g;b/=g;if(b<0){a=-a;b=-b;}return b===1?String(a):`\\dfrac{${a}}{${b}}`;
      })
      .replace(/(^|[^\d.])1(x|y|t|P|Q)\b/g,'$1$2')
      .replace(/(^|[^\d.])1(xy|yx)\b/g,'$1$2')
      .replace(/(^|[^\d.])-1(x|y|t|P|Q)\b/g,'$1-$2')
      .replace(/\b1e\^/g,'e^')
      .replace(/\b-1e\^/g,'-e^')
      .replace(/e\^\{1([a-zA-Z])\}/g,'e^{$1}')
      .replace(/e\^\{-1([a-zA-Z])\}/g,'e^{-$1}')
      .replace(/([a-zA-Z])\^\{1\}/g,'$1')
      .replace(/([a-zA-Z])\^\{0\}/g,'1')
      .replace(/\+\(0\)e\^\{[^}]+\}/g,'')
      .replace(/\+\((-?\d+)\)/g,(_m,n)=>Number(n)<0?String(n):Number(n)===0?'':`+${n}`)
      .replace(/\+(-\d+)/g,'$1')
      .replace(/\+\-/g,'-')
      .replace(/\+0e\^\{[^}]+\}/g,'')
      .replace(/\+1e\^/g,'+e^')
      .replace(/-1e\^/g,'-e^')
      .replace(/\((\-?\d+)-(\-?\d+)\)/g,(_m,a,b)=>String(Number(a)-Number(b)))
      .replace(/\\\(1y/g,'\\(y')
      .replace(/\\\[1y/g,'\\[y')
      .replace(/1\\cdot y/g,'y')
      .replace(/\\dfrac\{x\}\{1y\}/g,'x/y')
      .replace(/\\dfrac\{y\}\{1x\}/g,'y/x');
    question.prompt=clean(question.prompt);
    question.hint=clean(question.hint);
    question.explanation=clean(question.explanation);
    if(Array.isArray(question.options))question.options=question.options.map(option=>({...option,html:clean(option.html)}));
    return question;
  }

  function ensureUniqueOptions(question){
    if(question.type!=='mcq'||!Array.isArray(question.options))return question;
    const fallbacks=['La ecuación no cumple esa propiedad.','El dato inicial no determina esa expresión.',m(T`y=C`),m(T`x=C`),'Ninguna de las expresiones anteriores.','La información es insuficiente.'];
    const keys=question.options.map(option=>canonicalOptionKey(option.html));
    const first=new Map();
    for(let i=0;i<question.options.length;i++){
      const key=keys[i];
      if(!first.has(key)){first.set(key,i);continue;}
      const earlier=first.get(key);
      const replaceIndex=i===question.answer&&earlier!==question.answer?earlier:i;
      const used=new Set(question.options.map(option=>canonicalOptionKey(option.html)));
      const replacement=fallbacks.find(value=>!used.has(canonicalOptionKey(value)))||`Opción alternativa ${replaceIndex+1}.`;
      question.options[replaceIndex]={...question.options[replaceIndex],html:replacement};
      if(replaceIndex===earlier){first.set(key,i);}
    }
    question.options.forEach((option,index)=>{option.letter=letters[index];option.value=index;});
    return question;
  }



  function appendRigorousPits(bank,rng){
    const q=(world,data,correct,distractors)=>mcq(bank,{world,rigorousPit:true,reverseVerification:true,...data},correct,distractors,rng,'normal');
    const n=(world,data,value,tolerance=1e-8)=>{
      const before=bank.length;
      numeric(bank,{world,rigorousPit:true,requiresFullSolve:true,requiresCalculator:true,solutionProvided:data.solutionProvided!==false,...data},value,'normal');
      bank[before].tolerance=tolerance;
    };
    const fullSolve='<span class="question-variant">PIT AVANZADO GUIADO · FORMA OBJETIVO DISPONIBLE</span>';
    const fullSolveNoGuide='<span class="question-variant">PIT AVANZADO SIN GUÍA · RESUELVE EL PVI COMPLETO</span>';
    const reverse='<span class="question-variant">PIT INVERSO · SOLUCIÓN → EDO</span>';

    // VUELTA 1 · PVI, existencia, unicidad y variables separables.
    n(1,{topic:'pvi',difficulty:5,badge:'PITS AVANZADO · CONSTANTE DE INTEGRACIÓN',prompt:`${fullSolve}Resuelve ${m(T`y'=6x^2`)}, aplica ${m(T`y(1)=11`)} y escribe únicamente la constante ${m(T`C`)} en ${m(T`y=2x^3+C`)}.`,hint:'Integra primero y después usa el dato inicial; no hay soluciones candidatas para ensayar.',explanation:d(T`y=2x^3+C,\qquad 11=2+C\Rightarrow C=9.`)},9);
    n(1,{topic:'separables',difficulty:5,badge:'PITS AVANZADO · VALOR IMPLÍCITO',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'=\dfrac{4x}{1+y^2},\ y(0)=1`)} y calcula la rama positiva de ${m(T`y(\sqrt{5/3})`)}.`,hint:'Separa e integra. Usa el dato inicial y después sustituye x²=5/3 en la relación implícita.',explanation:d(T`y+\dfrac{y^3}{3}=2x^2+\dfrac43.\quad x^2=\dfrac53\Rightarrow y+\dfrac{y^3}{3}=\dfrac{14}{3};\quad y=2.`)},2);
    n(1,{topic:'separables',difficulty:5,badge:'PITS AVANZADO · PVI IMPLÍCITO',prompt:`${fullSolve}Resuelve ${m(T`y'=\dfrac{3x}{y}`)}, usa ${m(T`y(0)=2`)} y escribe ${m(T`C`)} en ${m(T`y^2=3x^2+C`)}.`,hint:'Multiplica por y e integra ambos lados.',explanation:d(T`y\,dy=3x\,dx\Rightarrow y^2=3x^2+C;\quad C=4.`)},4);
    n(1,{topic:'separables',difficulty:5,badge:'PITS AVANZADO · FACTOR EXPONENCIAL',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'=2xy,\ y(0)=5`)} y calcula el valor exacto de ${m(T`y(1)`)}. La respuesta puede escribirse con ${m(T`e`)}.`,hint:'Separa variables, integra y utiliza el dato inicial antes de evaluar en x=1.',explanation:d(T`\ln|y|=x^2+C_1\Rightarrow y=5e^{x^2};\qquad y(1)=5e.`)},5*Math.E);
    n(1,{topic:'separables',difficulty:5,badge:'PITS AVANZADO · CRECIMIENTO RACIONAL',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'=\dfrac{2x}{1+x^2}y,\ y(0)=3`)} y calcula ${m(T`y(2)`)}.`,hint:'Separa variables e integra; después utiliza y(0)=3 y evalúa en x=2.',explanation:d(T`y=3(1+x^2);\qquad y(2)=3(5)=15.`)},15);
    n(1,{topic:'separables',difficulty:5,badge:'PITS AVANZADO · FUNCIÓN TANGENTE',prompt:`${fullSolve}Resuelve ${m(T`y'=x(1+y^2)`)}, usa ${m(T`y(0)=0`)} y determina ${m(T`C`)} en ${m(T`\arctan y=\dfrac{x^2}{2}+C`)}.`,hint:'Separa dy/(1+y²)=x dx.',explanation:d(T`\arctan y=\dfrac{x^2}{2}+C;\quad 0=C.`)},0);
    n(1,{topic:'pvi',difficulty:5,badge:'PITS AVANZADO · ANTIDERIVADA COMPUESTA',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'=2xe^{x^2},\ y(0)=4`)} y calcula el valor exacto de ${m(T`y(1)`)}.`,hint:'Reconoce la derivada de e^{x²}, integra y aplica el dato inicial.',explanation:d(T`y=e^{x^2}+3;\qquad y(1)=e+3.`)},Math.E+3);
    n(1,{topic:'pvi',difficulty:4,badge:'PITS AVANZADO · DOMINIO POSITIVO',prompt:`${fullSolve}En ${m(T`x>0`)}, resuelve ${m(T`y'=\dfrac{1}{2\sqrt{x}}`)}, usa ${m(T`y(1)=5`)} y determina ${m(T`C`)} en ${m(T`y=\sqrt{x}+C`)}.`,hint:'Integra x^{-1/2}/2.',explanation:d(T`y=\sqrt{x}+C;\quad 5=1+C\Rightarrow C=4.`)},4);

    q(1,{topic:'fundamentos',difficulty:4,badge:'PITS INVERSO · EXPONENCIAL DESPLAZADA',prompt:`${reverse}La función ${m(T`y=4e^{3x}-2`)} está dada. Después de derivarla y eliminar ${m(T`e^{3x}`)}, ¿qué EDO satisface?`,hint:'Calcula y′ y combina y′−3y.',explanation:d(T`y'=12e^{3x},\qquad y'-3y=12e^{3x}-3(4e^{3x}-2)=6.`)},m(T`y'-3y=6`),[m(T`y'+3y=6`),m(T`y'-3y=-6`),m(T`y'=3y`),m(T`y'+y=4`),m(T`y''-3y=6`) ]);
    q(1,{topic:'fundamentos',difficulty:4,badge:'PITS INVERSO · RAÍZ CUADRÁTICA',prompt:`${reverse}Si ${m(T`y=\sqrt{5x^2+9}`)}, ¿qué EDO de primer orden se obtiene al derivar y eliminar la raíz?`,hint:'Deriva implícitamente y²=5x²+9.',explanation:d(T`2yy'=10x\Rightarrow yy'=5x.`)},m(T`yy'=5x`),[m(T`yy'=10x`),m(T`y'=5x`),m(T`xy'=5y`),m(T`y'=5y/x`),m(T`(y')^2=5x`) ]);
    q(1,{topic:'separables',difficulty:4,badge:'PITS INVERSO · TANGENTE',prompt:`${reverse}La familia ${m(T`y=\tan(2x+C)`)} corresponde a cuál EDO?`,hint:'Usa d(tan u)/dx=sec²(u)u′ y sec²(u)=1+tan²(u).',explanation:d(T`y'=2\sec^2(2x+C)=2(1+y^2).`)},m(T`y'=2(1+y^2)`),[m(T`y'=1+y^2`),m(T`y'=2y`),m(T`y'=2(1-y^2)`),m(T`y'=\dfrac{2}{1+y^2}`),m(T`y'=2x(1+y^2)`) ]);
    q(1,{topic:'fundamentos',difficulty:4,badge:'PITS INVERSO · FAMILIA POTENCIAL',prompt:`${reverse}La familia ${m(T`y=Cx^3`)} debe transformarse en una EDO sin ${m(T`C`)}. ¿Cuál resulta?`,hint:'Deriva y elimina C usando C=y/x³.',explanation:d(T`y'=3Cx^2=\dfrac{3y}{x}\Rightarrow xy'=3y.`)},m(T`xy'=3y`),[m(T`xy'=y`),m(T`y'=3x`),m(T`xy'=3x`),m(T`y'=3y`),m(T`x^3y'=3y`) ]);
    q(1,{topic:'pvi',difficulty:4,badge:'PITS INVERSO · PVI RECONSTRUIDO',prompt:`${reverse}La solución particular es ${m(T`y=x^2+4`)}. ¿Cuál PVI queda verificado simultáneamente?`,hint:'Deriva y evalúa en x=0.',explanation:d(T`y'=2x,\qquad y(0)=4.`)},m(T`y'=2x,\quad y(0)=4`),[m(T`y'=x^2,\quad y(0)=4`),m(T`y'=2y,\quad y(0)=4`),m(T`y'=2x,\quad y(0)=0`),m(T`y'=x+4,\quad y(0)=4`),m(T`y''=2x,\quad y(0)=4`) ]);
    q(1,{topic:'separables',difficulty:5,badge:'PITS INVERSO · SOPORTE RACIONAL',prompt:`${reverse}La familia ${m(T`y=\dfrac{1}{C-x}`)} satisface una EDO autónoma. ¿Cuál?`,hint:'Deriva (C−x)^{-1} y expresa el resultado con y.',explanation:d(T`y'=(C-x)^{-2}=y^2.`)},m(T`y'=y^2`),[m(T`y'=-y^2`),m(T`y'=1/y^2`),m(T`y'=x y`),m(T`y'=2y`),m(T`y'=1-y^2`) ]);
    q(1,{topic:'fundamentos',difficulty:4,badge:'PITS INVERSO · DECAIMIENTO',prompt:`${reverse}La función ${m(T`y=3e^{-2x}`)} satisface:`,hint:'Deriva y compara y′ con y.',explanation:d(T`y'=-6e^{-2x}=-2y.`)},m(T`y'+2y=0`),[m(T`y'-2y=0`),m(T`y'+3y=0`),m(T`y'=2y`),m(T`y'+2x=0`),m(T`y''+2y=0`) ]);
    q(1,{topic:'fundamentos',difficulty:4,badge:'PITS INVERSO · LOGARITMO',prompt:`${reverse}Si ${m(T`y=\ln(1+x^2)+C`)}, ¿qué EDO se obtiene al eliminar ${m(T`C`)}?`,hint:'La constante desaparece al derivar.',explanation:d(T`y'=\dfrac{2x}{1+x^2}.`)},m(T`y'=\dfrac{2x}{1+x^2}`),[m(T`y'=\dfrac{x}{1+x^2}`),m(T`y'=2x\ln(1+x^2)`),m(T`y'=\dfrac{2}{1+x^2}`),m(T`y'=1+x^2`),m(T`y'=\dfrac{1+x^2}{2x}`) ]);

    // VUELTA 2 · Homogéneas, exactas y factor integrante.
    n(2,{topic:'exactas',difficulty:5,badge:'PITS AVANZADO · POTENCIAL Y PVI',prompt:`${fullSolve}Resuelve la exacta ${m(T`(2x+3y)dx+(3x+4y)dy=0`)}. Elige la potencial normalizada por ${m(T`\Phi(0,0)=0`)}, usa ${m(T`(x,y)=(1,2)`)} y calcula ${m(T`C`)} en ${m(T`\Phi(x,y)=C`)}.`,hint:'Construye Φ integrando M respecto de x y verifica con N.',explanation:d(T`\Phi=x^2+3xy+2y^2;\quad C=1+6+8=15.`)},15);
    n(2,{topic:'exactas',difficulty:5,badge:'PITS AVANZADO · POTENCIAL EXPONENCIAL',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve la ecuación exacta ${m(T`(e^x+2y)dx+(2x+6y^2)dy=0`)}. Elige la potencial normalizada por ${m(T`\Phi(0,0)=1`)} y usa ${m(T`(0,1)`)} para calcular ${m(T`C`)} en ${m(T`\Phi(x,y)=C`)}. No se proporciona la función potencial.`,hint:'La potencial contiene e^x, 2xy y 2y³.',explanation:d(T`\Phi=e^x+2xy+2y^3;\quad C=1+0+2=3.`)},3);
    n(2,{topic:'exactas',difficulty:5,badge:'PITS AVANZADO · INTEGRAL PRIMERA',prompt:`${fullSolve}Para ${m(T`(3x^2+y)dx+(x+2y)dy=0`)}, construye la potencial con ${m(T`\Phi(0,0)=0`)}, usa ${m(T`(1,2)`)} y escribe solo ${m(T`C`)} en ${m(T`\Phi=C`)}.`,hint:'Integra 3x²+y respecto de x.',explanation:d(T`\Phi=x^3+xy+y^2;\quad C=1+2+4=7.`)},7);
    n(2,{topic:'homogeneas',difficulty:5,badge:'PITS AVANZADO · CONSTANTE HOMOGÉNEA',solutionProvided:false,prompt:`${fullSolveNoGuide}En ${m(T`x>0`)}, resuelve el PVI ${m(T`y'=1+y/x,\ y(1)=4`)} y calcula el valor exacto de ${m(T`y(e)`)}.`,hint:'Usa y=vx, determina la constante con x=1 y evalúa en x=e.',explanation:d(T`y=x(\ln x+4);\qquad y(e)=e(1+4)=5e.`)},5*Math.E);
    n(2,{topic:'homogeneas',difficulty:5,badge:'PITS AVANZADO · CONSTANTE IMPLÍCITA',solutionProvided:false,prompt:`${fullSolveNoGuide}En ${m(T`x>0`)}, resuelve el PVI ${m(T`y'=y/x+x/y,\ y(1)=3`)} y calcula la rama positiva de ${m(T`y(e)`)}.`,hint:'Con y=vx se obtiene v\,dv=dx/x. Usa la rama positiva determinada por y(1)=3.',explanation:d(T`y^2=x^2(2\ln x+9);\qquad y(e)=e\sqrt{11}.`)},Math.E*Math.sqrt(11));
    n(2,{topic:'exactas',difficulty:5,badge:'PITS AVANZADO · CIRCUNFERENCIA POTENCIAL',prompt:`${fullSolve}Resuelve ${m(T`(2x+y)dx+(x+2y)dy=0`)}, elige ${m(T`\Phi(0,0)=0`)}, usa ${m(T`(2,1)`)} y calcula ${m(T`C`)} en ${m(T`\Phi=C`)}.`,hint:'La potencial es x²+xy+y².',explanation:d(T`x^2+xy+y^2=C;\quad C=4+2+1=7.`)},7);
    n(2,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · FACTOR INTEGRANTE',solutionProvided:false,prompt:`${fullSolveNoGuide}En ${m(T`x>0`)}, resuelve el PVI ${m(T`y'-\dfrac{1}{x}y=x^2,\ y(1)=3`)} y calcula ${m(T`y(2)`)}.`,hint:'El factor integrante es 1/x. Resuelve para y/x, utiliza y(1)=3 y evalúa en x=2.',explanation:d(T`y=x\left(\dfrac{x^2}{2}+\dfrac52\right);\qquad y(2)=9.`)},9);
    n(2,{topic:'exactas',difficulty:5,badge:'PITS AVANZADO · POTENCIAL TRIGONOMÉTRICA',prompt:`${fullSolve}Resuelve ${m(T`(\cos x+y)dx+(x+2y)dy=0`)}, elige la normalización ${m(T`\Phi(0,0)=0`)}, usa ${m(T`(0,2)`)} y determina ${m(T`C`)} en ${m(T`\Phi=C`)}.`,hint:'Integra cos x+y respecto de x.',explanation:d(T`\Phi=\sin x+xy+y^2;\quad C=0+0+4=4.`)},4);

    q(2,{topic:'exactas',difficulty:5,badge:'PITS INVERSO · POTENCIAL CUADRÁTICA',prompt:`${reverse}La familia implícita ${m(T`x^2+3xy+2y^2=C`)} corresponde a cuál EDO exacta?`,hint:'Diferencia totalmente la función potencial.',explanation:d(T`d\Phi=(2x+3y)dx+(3x+4y)dy=0.`)},m(T`(2x+3y)dx+(3x+4y)dy=0`),[m(T`(2x+3y)dx+(3x+2y)dy=0`),m(T`(x+3y)dx+(3x+4y)dy=0`),m(T`(2x+3y)dx+(4x+3y)dy=0`),m(T`(2x-3y)dx+(3x+4y)dy=0`),m(T`(2x+3y)dx+(3x-4y)dy=0`) ]);
    q(2,{topic:'homogeneas',difficulty:5,badge:'PITS INVERSO · LOGARITMO HOMOGÉNEO',prompt:`${reverse}La familia ${m(T`y=x(\ln x+C)`)}, ${m(T`x>0`)}, satisface:`,hint:'Deriva y elimina C mediante y/x=ln x+C.',explanation:d(T`y'=\ln x+C+1=\dfrac{y}{x}+1.`)},m(T`y'=1+y/x`),[m(T`y'=y/x`),m(T`y'=x+y`),m(T`y'=1+x/y`),m(T`xy'=1+y`),m(T`y'=\ln x+y/x`) ]);
    q(2,{topic:'homogeneas',difficulty:5,badge:'PITS INVERSO · RELACIÓN CUADRÁTICA',prompt:`${reverse}Si ${m(T`y^2=x^2(C+2\ln x)`)}, ${m(T`x>0`)}, ¿qué EDO resulta al derivar y eliminar ${m(T`C`)}?`,hint:'Deriva ambos lados y reemplaza C+2ln x por y²/x².',explanation:d(T`2yy'=\dfrac{2y^2}{x}+2x\Rightarrow y'=\dfrac{y}{x}+\dfrac{x}{y}.`)},m(T`y'=y/x+x/y`),[m(T`y'=y/x-x/y`),m(T`y'=x/y`),m(T`y'=1+y/x`),m(T`yy'=x+y`),m(T`y'=y/x+x^2/y`) ]);
    q(2,{topic:'exactas',difficulty:5,badge:'PITS INVERSO · POTENCIAL EXPONENCIAL',prompt:`${reverse}La integral primera ${m(T`e^x+xy+y^2=C`)} proviene de:`,hint:'Calcula Φ_x y Φ_y.',explanation:d(T`\Phi_x=e^x+y,\qquad \Phi_y=x+2y.`)},m(T`(e^x+y)dx+(x+2y)dy=0`),[m(T`(xe^x+y)dx+(x+2y)dy=0`),m(T`(e^x+x)dx+(y+2x)dy=0`),m(T`(e^x+2y)dx+(x+y)dy=0`),m(T`(e^x-y)dx+(x+2y)dy=0`),m(T`(e^x+y)dx+(2x+y)dy=0`) ]);
    q(2,{topic:'exactas',difficulty:4,badge:'PITS INVERSO · CÍRCULO',prompt:`${reverse}La familia ${m(T`x^2+y^2=C`)} satisface cuál forma diferencial?`,hint:'Diferencia totalmente.',explanation:d(T`2x\,dx+2y\,dy=0.`)},m(T`2x\,dx+2y\,dy=0`),[m(T`x\,dx+2y\,dy=0`),m(T`2y\,dx+2x\,dy=0`),m(T`2x\,dx-2y\,dy=0`),m(T`x^2dx+y^2dy=0`),m(T`2x\,dy+2y\,dx=0`) ]);
    q(2,{topic:'homogeneas',difficulty:4,badge:'PITS INVERSO · POTENCIA',prompt:`${reverse}La familia ${m(T`y=Cx^2`)} genera qué EDO al eliminar ${m(T`C`)}?`,hint:'Deriva y reemplaza C por y/x².',explanation:d(T`y'=2Cx=\dfrac{2y}{x}\Rightarrow xy'=2y.`)},m(T`xy'=2y`),[m(T`xy'=y`),m(T`y'=2x`),m(T`xy'=2x`),m(T`y'=2y`),m(T`x^2y'=2y`) ]);
    q(2,{topic:'exactas',difficulty:5,badge:'PITS INVERSO · POTENCIAL TRIGONOMÉTRICA',prompt:`${reverse}La familia ${m(T`\sin x+xy+y^2=C`)} corresponde a:`,hint:'Deriva cada término respecto de x y y.',explanation:d(T`(\cos x+y)dx+(x+2y)dy=0.`)},m(T`(\cos x+y)dx+(x+2y)dy=0`),[m(T`(\sin x+y)dx+(x+2y)dy=0`),m(T`(\cos x+x)dx+(y+2x)dy=0`),m(T`(\cos x+2y)dx+(x+y)dy=0`),m(T`(-\sin x+y)dx+(x+2y)dy=0`),m(T`(\cos x-y)dx+(x+2y)dy=0`) ]);
    q(2,{topic:'lineales',difficulty:5,badge:'PITS INVERSO · FACTOR INTEGRANTE',prompt:`${reverse}La familia ${m(T`y=x(\dfrac{x^2}{2}+C)`)}, ${m(T`x>0`)}, satisface:`,hint:'Deriva y resta y/x.',explanation:d(T`y'=\dfrac{3x^2}{2}+C,\quad y/x=\dfrac{x^2}{2}+C\Rightarrow y'-y/x=x^2.`)},m(T`y'-y/x=x^2`),[m(T`y'+y/x=x^2`),m(T`y'-y/x=x`),m(T`y'=x^2y`),m(T`xy'-y=x^2`),m(T`y'-xy=x^2`) ]);

    // VUELTA 3 · Lineales y Bernoulli.
    n(3,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · TRANSITORIO',prompt:`${fullSolve}Resuelve ${m(T`y'+2y=8`)}, usa ${m(T`y(0)=1`)} y calcula ${m(T`C`)} en ${m(T`y=4+Ce^{-2x}`)}.`,hint:'Obtén primero la solución de equilibrio y luego aplica el dato.',explanation:d(T`y=4+Ce^{-2x};\quad 1=4+C\Rightarrow C=-3.`)},-3);
    n(3,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · CRECIMIENTO LINEAL',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'-3y=6,\ y(0)=5`)} y calcula el valor exacto de ${m(T`y(1)`)}.`,hint:'Busca una solución particular constante y resuelve la ecuación homogénea asociada.',explanation:d(T`y=-2+7e^{3x};\qquad y(1)=-2+7e^3.`)},-2+7*Math.exp(3));
    n(3,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · FORZAMIENTO EXPONENCIAL',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'+y=e^x,\ y(0)=3`)} y calcula el valor exacto de ${m(T`y(1)`)}.`,hint:'Usa el factor integrante e^x, aplica el dato inicial y luego evalúa en x=1.',explanation:d(T`y=\dfrac12e^x+\dfrac52e^{-x};\qquad y(1)=\dfrac{e}{2}+\dfrac{5}{2e}.`)},Math.E/2+5/(2*Math.E));
    n(3,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · PARTICULAR EXPONENCIAL',prompt:`${fullSolve}Resuelve ${m(T`y'+2y=3e^x`)}, usa ${m(T`y(0)=4`)} y determina ${m(T`C`)} en ${m(T`y=e^x+Ce^{-2x}`)}.`,hint:'Prueba una particular Ae^x o usa el factor e^{2x}.',explanation:d(T`y=e^x+Ce^{-2x};\quad 4=1+C\Rightarrow C=3.`)},3);
    n(3,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · COEFICIENTE VARIABLE',solutionProvided:false,prompt:`${fullSolveNoGuide}En ${m(T`x>0`)}, resuelve el PVI ${m(T`y'+\dfrac{2}{x}y=x^2,\ y(1)=\dfrac65`)} y calcula ${m(T`y(2)`)}.`,hint:'Multiplica por x², integra, usa y(1)=6/5 y evalúa en x=2.',explanation:d(T`y=\dfrac{x^3}{5}+\dfrac{1}{x^2};\qquad y(2)=\dfrac{8}{5}+\dfrac14=\dfrac{37}{20}.`)},37/20);
    n(3,{topic:'lineales',difficulty:5,badge:'PITS AVANZADO · FACTOR x',solutionProvided:false,prompt:`${fullSolveNoGuide}En ${m(T`x>0`)}, resuelve el PVI ${m(T`y'+\dfrac{1}{x}y=2x,\ y(1)=\dfrac53`)} y calcula ${m(T`y(3)`)}.`,hint:'Multiplica por x, integra, usa y(1)=5/3 y evalúa en x=3.',explanation:d(T`y=\dfrac23x^2+\dfrac1x;\qquad y(3)=6+\dfrac13=\dfrac{19}{3}.`)},19/3);
    n(3,{topic:'bernoulli',difficulty:5,badge:'PITS AVANZADO · BERNOULLI n=2',prompt:`${fullSolve}Resuelve ${m(T`y'+2y=2y^2`)}, usa ${m(T`y(0)=\dfrac13`)}, toma ${m(T`v=1/y`)} y determina ${m(T`C`)} en ${m(T`v=1+Ce^{2x}`)}.`,hint:'La ecuación linealizada es v′−2v=−2.',explanation:d(T`v(0)=3=1+C\Rightarrow C=2.`)},2);
    n(3,{topic:'bernoulli',difficulty:5,badge:'PITS AVANZADO · MODELO AUTÓNOMO',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`y'=y-y^2,\ y(0)=\dfrac14`)} y calcula ${m(T`y(\ln 3)`)}.`,hint:'Usa v=1/y, resuelve la ecuación lineal y evalúa cuando e^{-x}=1/3.',explanation:d(T`y=\dfrac{1}{1+3e^{-x}};\qquad y(\ln3)=\dfrac12.`)},1/2);

    q(3,{topic:'lineales',difficulty:5,badge:'PITS INVERSO · EQUILIBRIO Y TRANSITORIO',prompt:`${reverse}La función ${m(T`y=4-3e^{-2x}`)} satisface cuál EDO?`,hint:'Deriva y combina y′+2y.',explanation:d(T`y'=6e^{-2x},\quad y'+2y=6e^{-2x}+8-6e^{-2x}=8.`)},m(T`y'+2y=8`),[m(T`y'-2y=8`),m(T`y'+2y=4`),m(T`y'=8y`),m(T`y'+y=8`),m(T`y''+2y=8`) ]);
    q(3,{topic:'lineales',difficulty:5,badge:'PITS INVERSO · DOS EXPONENCIALES',prompt:`${reverse}La función ${m(T`y=\dfrac12e^x+\dfrac52e^{-x}`)} verifica:`,hint:'Deriva y suma y′+y.',explanation:d(T`y'=\dfrac12e^x-\dfrac52e^{-x};\quad y'+y=e^x.`)},m(T`y'+y=e^x`),[m(T`y'-y=e^x`),m(T`y'+y=e^{-x}`),m(T`y'+2y=e^x`),m(T`y'=e^xy`),m(T`y''+y=e^x`) ]);
    q(3,{topic:'lineales',difficulty:5,badge:'PITS INVERSO · COEFICIENTE VARIABLE',prompt:`${reverse}La familia ${m(T`y=\dfrac{x^3}{5}+\dfrac{C}{x^2}`)}, ${m(T`x>0`)}, corresponde a:`,hint:'Calcula y′+2y/x.',explanation:d(T`y'=\dfrac{3x^2}{5}-\dfrac{2C}{x^3},\quad \dfrac{2y}{x}=\dfrac{2x^2}{5}+\dfrac{2C}{x^3}.`)},m(T`y'+\dfrac{2}{x}y=x^2`),[m(T`y'-\dfrac{2}{x}y=x^2`),m(T`y'+\dfrac{1}{x}y=x^2`),m(T`y'+\dfrac{2}{x}y=x^3`),m(T`xy'+2y=x^2`),m(T`y'=x^2y`) ]);
    q(3,{topic:'bernoulli',difficulty:5,badge:'PITS INVERSO · BERNOULLI',prompt:`${reverse}La familia ${m(T`y=\dfrac{1}{1+Ce^{2x}}`)} satisface qué Bernoulli?`,hint:'Usa v=1/y=1+Ce^{2x} y encuentra la ecuación para v.',explanation:d(T`v'-2v=-2\Longleftrightarrow y'+2y=2y^2.`)},m(T`y'+2y=2y^2`),[m(T`y'-2y=2y^2`),m(T`y'+2y=-2y^2`),m(T`y'+y=2y^2`),m(T`y'=2y`),m(T`y'+2y^2=2y`) ]);
    q(3,{topic:'lineales',difficulty:5,badge:'PITS INVERSO · RESONANCIA CONTROLADA',prompt:`${reverse}La familia ${m(T`y=e^{2x}(\dfrac{x^2}{2}+C)`)} proviene de:`,hint:'Deriva y resta 2y.',explanation:d(T`y'-2y=xe^{2x}.`)},m(T`y'-2y=xe^{2x}`),[m(T`y'+2y=xe^{2x}`),m(T`y'-2y=x^2e^{2x}`),m(T`y'=2xy`),m(T`y'-y=xe^{2x}`),m(T`y''-2y=xe^{2x}`) ]);
    q(3,{topic:'lineales',difficulty:5,badge:'PITS INVERSO · FORZAMIENTO POLINÓMICO',prompt:`${reverse}La familia ${m(T`y=2x-\dfrac23+Ce^{-3x}`)} satisface:`,hint:'Calcula y′+3y.',explanation:d(T`y'=2-3Ce^{-3x};\quad y'+3y=6x.`)},m(T`y'+3y=6x`),[m(T`y'-3y=6x`),m(T`y'+3y=2x`),m(T`y'=6xy`),m(T`y'+2y=6x`),m(T`y''+3y=6x`) ]);
    q(3,{topic:'bernoulli',difficulty:5,badge:'PITS INVERSO · LOGÍSTICA BÁSICA',prompt:`${reverse}La familia ${m(T`y=\dfrac{1}{1+Ce^{-x}}`)} satisface:`,hint:'Toma v=1/y y observa v′+v=1.',explanation:d(T`y'=y-y^2=y(1-y).`)},m(T`y'=y(1-y)`),[m(T`y'=y(1+y)`),m(T`y'=-y(1-y)`),m(T`y'=1-y`),m(T`y'=y^2`),m(T`y'=x y(1-y)`) ]);
    q(3,{topic:'lineales',difficulty:4,badge:'PITS INVERSO · PARTICULAR EXPONENCIAL',prompt:`${reverse}La familia ${m(T`y=e^x+Ce^{-2x}`)} corresponde a:`,hint:'Deriva y suma 2y.',explanation:d(T`y'=e^x-2Ce^{-2x};\quad y'+2y=3e^x.`)},m(T`y'+2y=3e^x`),[m(T`y'-2y=3e^x`),m(T`y'+2y=e^x`),m(T`y'+y=3e^x`),m(T`y'=3e^xy`),m(T`y''+2y=3e^x`) ]);

    // VUELTA 4 · Aplicaciones, mezclas, poblaciones y logística.
    n(4,{topic:'mezclas',difficulty:5,badge:'PITS AVANZADO · CONSTANTE DE MEZCLA',prompt:`${fullSolve}Un tanque de 100 L recibe y expulsa 5 L/min con entrada de 2 g/L. Si ${m(T`Q(0)=40`)}, resuelve ${m(T`Q'=10-Q/20`)} y determina ${m(T`C`)} en ${m(T`Q=200+Ce^{-t/20}`)}.`,hint:'200 g es la cantidad de equilibrio.',explanation:d(T`40=200+C\Rightarrow C=-160.`)},-160);
    n(4,{topic:'mezclas',difficulty:5,badge:'PITS AVANZADO · EXCESO SOBRE EQUILIBRIO',solutionProvided:false,prompt:`${fullSolveNoGuide}Un tanque de 100 L recibe y expulsa 5 L/min con entrada de 2 g/L. Si ${m(T`Q(0)=300`)}, resuelve el PVI y calcula el valor exacto de ${m(T`Q(20)`)}.`,hint:'La cantidad de equilibrio es 200 g. Resuelve la ecuación lineal y evalúa en t=20.',explanation:d(T`Q(t)=200+100e^{-t/20};\qquad Q(20)=200+\dfrac{100}{e}.`)},200+100/Math.E);
    n(4,{topic:'mezclas',difficulty:5,badge:'PITS AVANZADO · LAVADO CON AGUA PURA',solutionProvided:false,prompt:`${fullSolveNoGuide}Un tanque de 80 L recibe y expulsa 4 L/min de agua pura y contiene inicialmente 50 g de sal. Formula y resuelve el PVI para ${m(T`Q(t)`)} y calcula el valor exacto de ${m(T`Q(40)`)}.`,hint:'La concentración es Q/80 y salen 4 L/min. Resuelve la ecuación de lavado y evalúa en t=40.',explanation:d(T`Q'=-\dfrac{Q}{20},\qquad Q(t)=50e^{-t/20},\qquad Q(40)=\dfrac{50}{e^2}.`)},50/Math.exp(2),1e-7);
    n(4,{topic:'mezclas',difficulty:5,badge:'PITS AVANZADO · VALOR DESPUÉS DE RESOLVER',prompt:`${fullSolve}En el tanque anterior, resuelve el PVI y calcula exactamente ${m(T`Q(20)`)}. Puedes escribir ${m(T`50/e`)} en la calculadora.`,hint:'Usa Q(t)=50e^{-t/20}.',explanation:d(T`Q(20)=50e^{-1}=\dfrac{50}{e}.`)},50/2.718281828459045,1e-7);
    n(4,{topic:'logistico',difficulty:5,badge:'PITS AVANZADO · CONSTANTE LOGÍSTICA',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI logístico ${m(T`P'=0.3P(1-P/600),\ P(0)=150`)} y calcula ${m(T`P(\ln 3/0.3)`)}.`,hint:'Determina primero la constante logística. En el tiempo indicado se cumple e^{-0.3t}=1/3.',explanation:d(T`P(t)=\dfrac{600}{1+3e^{-0.3t}};\qquad P(\ln3/0.3)=\dfrac{600}{2}=300.`)},300);
    n(4,{topic:'logistico',difficulty:5,badge:'PITS AVANZADO · CAPACIDAD 800',prompt:`${fullSolve}Para ${m(T`P'=0.2P(1-P/800)`)}, usa ${m(T`P(0)=200`)} y calcula ${m(T`A`)} en ${m(T`P=\dfrac{800}{1+Ae^{-0.2t}}`)}.`,hint:'Sustituye t=0 en la solución logística obtenida.',explanation:d(T`200=\dfrac{800}{1+A}\Rightarrow A=3.`)},3);
    n(4,{topic:'logistico',difficulty:5,badge:'PITS AVANZADO · CAPACIDAD 500',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI ${m(T`P'=0.4P(1-P/500),\ P(0)=100`)} y calcula ${m(T`P(\ln 4/0.4)`)}.`,hint:'Determina la constante logística. En el tiempo indicado se cumple e^{-0.4t}=1/4.',explanation:d(T`P(t)=\dfrac{500}{1+4e^{-0.4t}};\qquad P(\ln4/0.4)=250.`)},250);
    n(4,{topic:'enfriamiento',difficulty:4,badge:'PITS AVANZADO · LEY DE NEWTON',solutionProvided:false,prompt:`${fullSolveNoGuide}Resuelve el PVI de enfriamiento ${m(T`T'=-0.1(T-20),\ T(0)=80`)} y calcula ${m(T`T(10\ln 2)`)}.`,hint:'La diferencia T-20 satisface una ecuación exponencial. En t=10 ln 2, e^{-0.1t}=1/2.',explanation:d(T`T(t)=20+60e^{-0.1t};\qquad T(10\ln2)=20+30=50.`)},50);

    q(4,{topic:'logistico',difficulty:5,badge:'PITS INVERSO · SOLUCIÓN LOGÍSTICA',prompt:`${reverse}La familia ${m(T`P=\dfrac{K}{1+Ae^{-rt}}`)}, con ${m(T`K,r>0`)}, satisface:`,hint:'Deriva y expresa Ae^{-rt} mediante K/P−1.',explanation:d(T`P'=rP\left(1-\dfrac{P}{K}\right).`)},m(T`P'=rP\left(1-\dfrac{P}{K}\right)`),[m(T`P'=rP(1+P/K)`),m(T`P'=r(K-P)`),m(T`P'=KP(1-rP)`),m(T`P'=rP/K`),m(T`P'=-rP(1-P/K)`) ]);
    q(4,{topic:'poblaciones',difficulty:4,badge:'PITS INVERSO · CRECIMIENTO EXPONENCIAL',prompt:`${reverse}La familia ${m(T`P=P_0e^{kt}`)} corresponde a:`,hint:'Deriva y reemplaza P₀e^{kt} por P.',explanation:d(T`P'=kP.`)},m(T`P'=kP`),[m(T`P'=k+P`),m(T`P'=P/k`),m(T`P'=-kP`),m(T`P'=ktP`),m(T`P''=kP`) ]);
    q(4,{topic:'mezclas',difficulty:5,badge:'PITS INVERSO · TANQUE EN EQUILIBRIO',prompt:`${reverse}La función ${m(T`Q=200-160e^{-t/20}`)} corresponde a cuál EDO de mezcla?`,hint:'Deriva y calcula 10−Q/20.',explanation:d(T`Q'=8e^{-t/20}=10-\dfrac{200-160e^{-t/20}}{20}.`)},m(T`Q'=10-Q/20`),[m(T`Q'=10+Q/20`),m(T`Q'=-Q/20`),m(T`Q'=200-Q/20`),m(T`Q'=8-Q/20`),m(T`Q'=Q/20-10`) ]);
    q(4,{topic:'trayectorias',difficulty:5,badge:'PITS INVERSO · TRAYECTORIAS ORTOGONALES',prompt:`${reverse}Si la familia ortogonal obtenida es ${m(T`x^2+y^2=C`)}, ¿cuál familia original de curvas tiene pendiente perpendicular y produce esas circunferencias?`,hint:'Las circunferencias tienen y′=−x/y; la pendiente perpendicular es y/x.',explanation:d(T`y'=y/x\Rightarrow y=Cx.`)},m(T`y=Cx`),[m(T`y=C/x`),m(T`y=Cx^2`),m(T`x^2-y^2=C`),m(T`xy=C`),m(T`y=C`) ]);
    q(4,{topic:'enfriamiento',difficulty:5,badge:'PITS INVERSO · ENFRIAMIENTO DE NEWTON',prompt:`${reverse}La función ${m(T`T=20+60e^{-0.1t}`)} satisface:`,hint:'Deriva y expresa el término exponencial como T−20.',explanation:d(T`T'=-6e^{-0.1t}=-0.1(T-20).`)},m(T`T'=-0.1(T-20)`),[m(T`T'=0.1(T-20)`),m(T`T'=-0.1T`),m(T`T'=-0.1(T+20)`),m(T`T'=20-0.1T^2`),m(T`T''=-0.1(T-20)`) ]);
    q(4,{topic:'mezclas',difficulty:5,badge:'PITS INVERSO · LAVADO',prompt:`${reverse}La familia ${m(T`Q=Ce^{-t/20}`)} corresponde a qué modelo de lavado?`,hint:'Deriva Q y sustituye la misma función.',explanation:d(T`Q'=-\dfrac{1}{20}Ce^{-t/20}=-Q/20.`)},m(T`Q'=-Q/20`),[m(T`Q'=Q/20`),m(T`Q'=-20Q`),m(T`Q'=20-Q`),m(T`Q'=C-Q/20`),m(T`Q''=-Q/20`) ]);
    q(4,{topic:'logistico',difficulty:5,badge:'PITS INVERSO · LOGÍSTICA CON DATOS',prompt:`${reverse}La solución ${m(T`P=\dfrac{600}{1+2e^{-0.3t}}`)} satisface cuál PVI?`,hint:'Identifica K=600, r=0.3 y evalúa P(0).',explanation:d(T`P'=0.3P(1-P/600),\qquad P(0)=600/3=200.`)},m(T`P'=0.3P(1-P/600),\quad P(0)=200`),[m(T`P'=0.3P(1+P/600),\quad P(0)=200`),m(T`P'=0.3P(1-P/200),\quad P(0)=600`),m(T`P'=600P(1-0.3P),\quad P(0)=2`),m(T`P'=-0.3P(1-P/600),\quad P(0)=200`),m(T`P'=0.3P,\quad P(0)=600`) ]);
    q(4,{topic:'poblaciones',difficulty:4,badge:'PITS INVERSO · DECAIMIENTO',prompt:`${reverse}La familia ${m(T`P=Ce^{-0.25t}`)} satisface:`,hint:'Deriva el exponencial.',explanation:d(T`P'=-0.25P.`)},m(T`P'=-0.25P`),[m(T`P'=0.25P`),m(T`P'=-4P`),m(T`P'=P-0.25`),m(T`P'=-0.25tP`),m(T`P''=-0.25P`) ]);
  }

  function buildSupplementalQuestions(rng){
    const byWorld={1:[],2:[],3:[],4:[]};
    const q=(world,data,correct,distractors)=>mcq(byWorld[world],{world,...data},correct,distractors,rng,'normal');
    const n=(world,data,value)=>numeric(byWorld[world],{world,...data},value,'normal');

    q(1,{topic:'fundamentos',difficulty:2,badge:'PITS · CLASIFICACIÓN',prompt:`La ecuación ${m(T`y'+y=x`)} es:`,hint:'La variable y y su derivada aparecen en primer grado.',explanation:'Es una ecuación diferencial lineal de primer orden.'},'Lineal de primer orden.',['No lineal de primer orden.','Lineal de segundo orden.','Exacta necesariamente.','Autónoma.','De variables separables.']);
    q(1,{topic:'separables',difficulty:2,badge:'PITS · ANTIDERIVADA',prompt:`Resuelve ${m(T`y'=4x^3`)}.`,hint:'Integra 4x³.',explanation:d(T`y=x^4+C.`)},m(T`y=x^4+C`),[m(T`y=4x^4+C`),m(T`y=12x^2+C`),m(T`y=x^3+C`),m(T`y=4x^3+C`),m(T`y=x^4/4+C`)]);
    q(1,{topic:'existencia-unicidad',difficulty:2,badge:'PITS · PICARD–LINDELÖF',prompt:`Para ${m(T`y'=\\sin x+y,\\ y(0)=1`)}, ¿qué se concluye localmente?`,hint:'f y f_y son continuas en todo el plano.',explanation:'Existe una única solución local; de hecho, al ser lineal, se prolonga globalmente.'},'Existe una única solución local.',['No existe solución.','Existen infinitas soluciones por el dato inicial.','La unicidad falla en y=0.','Solo existe si x>0.','Es una ecuación de segundo orden.']);
    q(1,{topic:'fundamentos',difficulty:2,badge:'PITS · EQUILIBRIOS',prompt:`Las soluciones de equilibrio de ${m(T`y'=y^2-4`)} son:`,hint:'Factoriza y²-4.',explanation:d(T`y^2-4=(y-2)(y+2)=0.`)},m(T`y=-2\\;\\text{y}\\;y=2`),[m(T`y=0`),m(T`y=2`),m(T`y=-2`),m(T`y=-4\\;\\text{y}\\;y=4`),m(T`y=1\\;\\text{y}\\;y=4`)]);
    n(1,{topic:'pvi',difficulty:2,badge:'PITS · CONSTANTE DEL PVI',prompt:`Si ${m(T`y'=2x`)} y ${m(T`y(1)=5`)}, calcula la constante ${m(T`C`)} en ${m(T`y=x^2+C`)}.`,hint:'Sustituye x=1, y=5.',explanation:d(T`5=1+C\\Rightarrow C=4.`)},4);

    q(2,{topic:'homogeneas',difficulty:2,badge:'PITS · FUNCIÓN DE y/x',prompt:`La expresión ${m(T`(x+y)/x`)} puede escribirse como:`,hint:'Divide cada término entre x.',explanation:d(T`\\dfrac{x+y}{x}=1+\\dfrac{y}{x}.`)},m(T`1+y/x`),[m(T`x+y`),m(T`1+x/y`),m(T`y/x`),m(T`x/y`),m(T`1+xy`)]);
    q(2,{topic:'homogeneas',difficulty:2,badge:'PITS · SUSTITUCIÓN ALTERNATIVA',prompt:`Si ${m(T`x=vy`)}, entonces ${m(T`dx/dy`)} es:`,hint:'Deriva el producto vy respecto de y.',explanation:d(T`\\dfrac{dx}{dy}=v+y\\dfrac{dv}{dy}.`)},m(T`v+y\\dfrac{dv}{dy}`),[m(T`y\\dfrac{dv}{dy}`),m(T`v\\dfrac{dy}{dv}`),m(T`1+y\\dfrac{dv}{dy}`),m(T`v+y`),m(T`\\dfrac{dv}{dy}`)]);
    q(2,{topic:'exactas',difficulty:2,badge:'PITS · DIFERENCIAL TOTAL',prompt:`La ecuación ${m(T`2x\\,dx+2y\\,dy=0`)} tiene solución general:`,hint:'Reconoce d(x²+y²).',explanation:d(T`d(x^2+y^2)=0\\Rightarrow x^2+y^2=C.`)},m(T`x^2+y^2=C`),[m(T`x+y=C`),m(T`x^2-y^2=C`),m(T`xy=C`),m(T`2x+2y=C`),m(T`y=Cx`)]);
    q(2,{topic:'exactas',difficulty:3,badge:'PITS · POTENCIAL EXPONENCIAL',prompt:`Una función potencial para ${m(T`(e^x+y)dx+(x+2y)dy=0`)} es:`,hint:'Integra e^x+y respecto de x.',explanation:d(T`\\Phi=e^x+xy+y^2.`)},m(T`e^x+xy+y^2`),[m(T`xe^x+xy+y^2`),m(T`e^x+y^2`),m(T`e^x+x+y`),m(T`e^x+2xy+y^2`),m(T`e^x+xy+2y^2`)]);
    q(2,{topic:'factor-integrante',difficulty:3,badge:'PITS · FACTOR EN y',prompt:`Si ${m(T`(N_x-M_y)/M=h(y)`)} depende solo de ${m(T`y`)}, el factor integrante es:`,hint:'Integra h(y).',explanation:d(T`\\mu(y)=e^{\\int h(y)\\,dy}.`)},m(T`\\mu(y)=e^{\\int h(y)\\,dy}`),[m(T`\\mu(x)=e^{\\int h(y)dy}`),m(T`\\mu(y)=h'(y)`),m(T`\\mu(y)=1/h(y)`),m(T`\\mu(y)=\\int e^{h(y)}dy`),m(T`\\mu(y)=e^{h'(y)}`)]);
    q(2,{topic:'exactas',difficulty:2,badge:'PITS · PRUEBA CRUZADA',prompt:`Para ${m(T`(y+2x)dx+(x+4y)dy=0`)}, se tiene:`,hint:'M_y=1 y N_x=1.',explanation:'La ecuación es exacta porque las derivadas cruzadas coinciden.'},'La ecuación es exacta.',['No es exacta.','Solo es separable.','Es de segundo orden.','Necesita obligatoriamente un factor en x.','No tiene función potencial.']);
    q(2,{topic:'homogeneas',difficulty:2,badge:'PITS · SOLUCIÓN PROPORCIONAL',prompt:`La solución general de ${m(T`y'=y/x`)} es:`,hint:'Separa dy/y=dx/x.',explanation:d(T`\\ln|y|=\\ln|x|+C\\Rightarrow y=Cx.`)},m(T`y=Cx`),[m(T`y=x+C`),m(T`y=C/x`),m(T`y=e^x+C`),m(T`y=x^2+C`),m(T`y=C`) ]);
    q(2,{topic:'homogeneas',difficulty:4,badge:'PITS · REDUCCIÓN NO LINEAL',prompt:`Con ${m(T`y=vx`)}, la ecuación ${m(T`y'=1+(y/x)^2`)} se reduce a:`,hint:'Sustituye y/x=v y y′=v+xv′.',explanation:d(T`x\\dfrac{dv}{dx}=1+v^2-v.`)},m(T`x\\dfrac{dv}{dx}=1+v^2-v`),[m(T`x\\dfrac{dv}{dx}=1+v^2`),m(T`\\dfrac{dv}{dx}=x(1+v^2)`),m(T`x\\dfrac{dv}{dx}=v^2-v`),m(T`v\\dfrac{dv}{dx}=1+x^2`),m(T`x\\dfrac{dv}{dx}=1-v^2`) ]);
    n(2,{topic:'exactas',difficulty:3,badge:'PITS · VALOR DEL POTENCIAL',prompt:`Para ${m(T`e^x+xy+y^2=C`)}, calcula ${m(T`C`)} en ${m(T`(0,2)`) }.`,hint:'Usa e⁰=1.',explanation:d(T`C=1+0+4=5.`)},5);
    q(2,{topic:'exactas',difficulty:2,badge:'PITS · ECUACIÓN NO EXACTA',prompt:`Si ${m(T`M=2y`)} y ${m(T`N=x`)}, entonces:`,hint:'M_y=2 y N_x=1.',explanation:'No es exacta porque las derivadas cruzadas son diferentes.'},'No es exacta.',['Es exacta.','Es de segundo orden.','Tiene potencial xy.','Es necesariamente separable.','M_y=N_x=2.']);

    q(3,{topic:'lineales',difficulty:2,badge:'PITS · FACTOR VARIABLE',prompt:`Para ${m(T`y'+(1/x)y=x^2`)}, ${m(T`x>0`)}, el factor integrante es:`,hint:'Integra 1/x.',explanation:d(T`\\mu=e^{\\ln x}=x.`)},m(T`x`),[m(T`x^2`),m(T`1/x`),m(T`e^x`),m(T`\\ln x`),m(T`e^{x^2}`)]);
    q(3,{topic:'lineales',difficulty:3,badge:'PITS · PVI CON EQUILIBRIO',prompt:`Resuelve ${m(T`y'+y=1,\\ y(0)=3`)}.`,hint:'La solución es 1+Ce^{-x}.',explanation:d(T`y=1+2e^{-x}.`)},m(T`y=1+2e^{-x}`),[m(T`y=1-2e^{-x}`),m(T`y=3e^{-x}`),m(T`y=1+3e^{-x}`),m(T`y=e^x+2`),m(T`y=1+2e^x`)]);
    q(3,{topic:'lineales',difficulty:2,badge:'PITS · HOMOGÉNEA ASOCIADA',prompt:`La ecuación homogénea asociada a ${m(T`y'+P(x)y=Q(x)`)} es:`,hint:'Haz cero el término independiente.',explanation:d(T`y'+P(x)y=0.`)},m(T`y'+P(x)y=0`),[m(T`y'=Q(x)`),m(T`y'+Q(x)y=0`),m(T`y''+P(x)y=0`),m(T`P(x)y=Q(x)`),m(T`y'=P(x)Q(x)`) ]);
    q(3,{topic:'bernoulli',difficulty:2,badge:'PITS · EXPONENTE n=3',prompt:`Para una Bernoulli con ${m(T`n=3`)}, la sustitución es:`,hint:'v=y^{1-n}.',explanation:d(T`v=y^{-2}.`)},m(T`v=y^{-2}`),[m(T`v=y^2`),m(T`v=y^{-3}`),m(T`v=y^3`),m(T`v=\\ln y`),m(T`v=1/y`) ]);
    q(3,{topic:'bernoulli',difficulty:4,badge:'PITS · ECUACIÓN LINEALIZADA',prompt:`Para ${m(T`y'+2y=2y^3`)}, usando ${m(T`v=y^{-2}`)}, resulta:`,hint:'v′+(1-n)Pv=(1-n)Q.',explanation:d(T`v'-4v=-4.`)},m(T`v'-4v=-4`),[m(T`v'+4v=4`),m(T`v'-2v=-2`),m(T`v'+2v=-4`),m(T`v'-4v=4`),m(T`v'=4v`) ]);
    q(3,{topic:'lineales',difficulty:4,badge:'PITS · SOLUCIÓN CON μ=x²',prompt:`La solución de ${m(T`y'+(2/x)y=x^2`)}, ${m(T`x>0`)}, es:`,hint:'Multiplica por x² e integra.',explanation:d(T`y=\\dfrac{x^3}{5}+\\dfrac{C}{x^2}.`)},m(T`y=\\dfrac{x^3}{5}+\\dfrac{C}{x^2}`),[m(T`y=x^3+Cx^2`),m(T`y=x^5/5+C`),m(T`y=x^3/3+C/x^2`),m(T`y=x^2/5+C/x^3`),m(T`y=x^2/2+C`) ]);

    q(4,{topic:'trayectorias',difficulty:3,badge:'PITS · RECTAS Y CÍRCULOS',prompt:`Las trayectorias ortogonales de la familia ${m(T`y=Cx`)} son:`,hint:'La pendiente original es y/x; la perpendicular es -x/y.',explanation:d(T`y\\,dy=-x\\,dx\\Rightarrow x^2+y^2=C.`)},m(T`x^2+y^2=C`),[m(T`y=Cx`),m(T`xy=C`),m(T`y^2-x^2=C`),m(T`x+y=C`),m(T`y=C/x`) ]);
    q(4,{topic:'mezclas',difficulty:3,badge:'PITS · TANQUE DE 60 L',prompt:`Un tanque de 60 L recibe y expulsa 3 L/min con concentración de entrada 4 g/L. La EDO para ${m(T`Q`)} es:`,hint:'Entrada=12; salida=3Q/60.',explanation:d(T`Q'=12-Q/20.`)},m(T`Q'=12-Q/20`),[m(T`Q'=12+Q/20`),m(T`Q'=4-Q/60`),m(T`Q'=3Q-12`),m(T`Q'=-Q/20`),m(T`Q'=60-3Q`) ]);
    q(4,{topic:'poblaciones',difficulty:3,badge:'PITS · VIDA MEDIA',prompt:`Para ${m(T`P=P_0e^{-kt}`)}, ${m(T`k>0`)}, la vida media es:`,hint:'Impón P=P0/2.',explanation:d(T`t_{1/2}=\\dfrac{\\ln2}{k}.`)},m(T`\\dfrac{\\ln2}{k}`),[m(T`k\\ln2`),m(T`1/(2k)`),m(T`2/k`),m(T`\\ln k`),m(T`k/2`) ]);
    q(4,{topic:'logistico',difficulty:2,badge:'PITS · MÁXIMO CRECIMIENTO',prompt:`En un modelo logístico con ${m(T`K=500`)}, la tasa de crecimiento es máxima cuando:`,hint:'Ocurre en K/2.',explanation:d(T`P=250.`)},m(T`P=250`),[m(T`P=500`),m(T`P=0`),m(T`P=125`),m(T`P=375`),m(T`P=501`) ]);
    q(4,{topic:'logistico',difficulty:3,badge:'PITS · ESTABILIDAD',prompt:`Para ${m(T`P'=rP(1-P/K)`)}, ${m(T`r>0`)}, el equilibrio ${m(T`P=K`)} es:`,hint:'Mira el signo de P′ a ambos lados de K.',explanation:'Es asintóticamente estable para poblaciones positivas.'},'Asintóticamente estable.',['Inestable.','Periódico.','Una singularidad.','Estable solo si r<0.','Neutro para todo r.']);
    q(4,{topic:'mezclas',difficulty:3,badge:'PITS · VOLUMEN CAMBIANTE',prompt:`Un tanque inicia con 80 L, recibe 5 L/min y expulsa 3 L/min. El volumen es:`,hint:'V(0)+(entrada-salida)t.',explanation:d(T`V(t)=80+2t.`)},m(T`80+2t`),[m(T`80-2t`),m(T`80+8t`),m(T`80+5t`),m(T`80-3t`),m(T`2t`) ]);
    n(4,{topic:'logistico',difficulty:3,badge:'PITS · CONSTANTE LOGÍSTICA',prompt:`En ${m(T`P(t)=600/(1+Ae^{-0.3t})`)}, si ${m(T`P(0)=150`)}, calcula ${m(T`A`)}.`,hint:'150=600/(1+A).',explanation:d(T`1+A=4\\Rightarrow A=3.`)},3);

    return byWorld;
  }

  function replaceDuplicateQuestions(bank,rng){
    const extras=buildSupplementalQuestions(rng);
    const cursor={1:0,2:0,3:0,4:0};
    const seen=new Set();
    for(let i=0;i<bank.length;i++){
      normalizeQuestionTypography(bank[i]);
      const key=`${bank[i].world}|${canonicalOptionKey(bank[i].prompt)}`;
      if(!seen.has(key)){seen.add(key);continue;}
      const world=bank[i].world;
      const variantNumber=cursor[world]+1;
      let replacement=extras[world][cursor[world]++];
      if(!replacement){
        replacement={...bank[i],options:Array.isArray(bank[i].options)?bank[i].options.map(option=>({...option})):bank[i].options};
        replacement.badge=`${replacement.badge} · VARIANTE ${variantNumber}`;
        replacement.prompt=`<span class="question-variant">CONTROL PARAMETRIZADO ${variantNumber}</span>${replacement.prompt}`;
      }
      replacement.id=bank[i].id;
      normalizeQuestionTypography(replacement);
      ensureUniqueOptions(replacement);
      bank[i]=replacement;
      seen.add(`${world}|${canonicalOptionKey(replacement.prompt)}`);
    }
    return bank;
  }

  function build(seed=2026){
    const rng=mulberry32(seed^0x0D3A2026),bank=[];

    for(let i=0;i<25;i++){
      const mode=i%10;
      if(mode===0){
        const n=pick([2,3,4],rng),a=pick([2,3,5],rng);
        mcq(bank,{world:1,topic:'fundamentos',difficulty:1,badge:'PITS · ORDEN DE UNA EDO',prompt:`¿Cuál es el orden de ${m(T`y^{(${n})}+${a}y'-y=0`)}?`,hint:'El orden es el de la derivada de mayor orden presente.',explanation:`La derivada de mayor orden es ${m(T`y^{(${n})}`)}, por tanto el orden es ${n}.`},m(String(n)),[m(String(n-1)),m(String(n+1)),m('1'),m('0'),m(String(2*n))],rng);
      }else if(mode===1){
        const x0=pick([0,1,2],rng),y0=pick([1,2,3],rng),a=pick([2,3,4],rng);
        mcq(bank,{world:1,topic:'pvi',difficulty:1,badge:'PITS · PROBLEMA DE VALOR INICIAL',prompt:`¿Cuál opción representa un PVI para ${m(T`y'=${a}x-y`)}?`,hint:'Un PVI combina la ecuación diferencial con un valor de y en un punto.',explanation:`La condición ${m(T`y(${x0})=${y0}`)} fija una curva particular.`},m(T`y'=${a}x-y,\quad y(${x0})=${y0}`),[m(T`y'=${a}x-y`),m(T`y(${x0})=${y0}`),m(T`y''=${a}x-y,\ y(${x0})=${y0}`),m(T`y'=${a}x-y,\ y'(${x0})=${y0}`),m(T`y=${a}x-y,\ y(${x0})=${y0}`)],rng);
      }else if(mode===2){
        mcq(bank,{world:1,topic:'existencia-unicidad',difficulty:2,badge:'PITS · EXISTENCIA Y UNICIDAD',prompt:`Para el PVI ${m(T`y'=f(x,y),\ y(x_0)=y_0`)}, ¿qué hipótesis local garantiza existencia y unicidad mediante el teorema estándar?`,hint:'La continuidad de f da existencia; una condición local en y permite unicidad.',explanation:`Es suficiente que ${m('f')} y ${m(T`\partial f/\partial y`)} sean continuas en un rectángulo alrededor de ${m(T`(x_0,y_0)`)}.`},`Que ${m('f')} y ${m(T`\partial f/\partial y`)} sean continuas localmente.`,[`Que solo ${m('f')} sea acotada.`,`Que ${m('f')} sea derivable únicamente respecto de ${m('x')}.`,`Que ${m(T`f(x_0,y_0)=0`)}.`,`Que ${m('f')} sea una función polinómica global.`,`Que ${m(T`\partial f/\partial x=0`)}.`],rng);
      }else if(mode===3){
        const a=pick([2,3,5],rng),b=pick([1,2,4],rng);
        mcq(bank,{world:1,topic:'separables',difficulty:1,badge:'PITS · SEPARACIÓN DE VARIABLES',prompt:`Separa variables en ${m(T`y'=${a}x(1+y^2)`)}.`,hint:'Lleva todo lo que depende de y al lado de dy.',explanation:d(T`\dfrac{dy}{1+y^2}=${a}x\,dx.`)},m(T`\dfrac{dy}{1+y^2}=${a}x\,dx`),[m(T`(1+y^2)dy=${a}x\,dx`),m(T`\dfrac{dy}{x}=${a}(1+y^2)dx`),m(T`\dfrac{dy}{1+y}=${a}x^2dx`),m(T`dy=${a}x(1+y^2)\,dy`),m(T`\dfrac{dx}{1+y^2}=${a}y\,dy`)],rng);
      }else if(mode===4){
        const a=pick([2,3,4,5],rng),n=pick([1,2,3],rng);
        mcq(bank,{world:1,topic:'separables',difficulty:2,badge:'PITS · INTEGRACIÓN DIRECTA',prompt:`Resuelve ${m(T`y'=${a}x^{${n}}`)}.`,hint:'Integra ambos lados respecto de x.',explanation:d(T`y=\dfrac{${a}}{${n+1}}x^{${n+1}}+C.`)},m(T`y=\dfrac{${a}}{${n+1}}x^{${n+1}}+C`),[m(T`y=${a*n}x^{${n-1}}+C`),m(T`y=${a}x^{${n+1}}+C`),m(T`y=\dfrac{${a}}{${n}}x^{${n}}+C`),m(T`y=\dfrac{1}{${a*(n+1)}}x^{${n+1}}+C`),m(T`y=${a}x^{${n}}+C`)],rng);
      }else if(mode===5){
        const a=pick([1,2,3],rng),b=pick([1,2,4,5],rng);
        mcq(bank,{world:1,topic:'pvi',difficulty:2,badge:'PITS · CRECIMIENTO SEPARABLE',prompt:`Resuelve el PVI ${m(T`y'=${a}y,\ y(0)=${b}`)}.`,hint:'La solución general es exponencial.',explanation:d(T`y=${b}e^{${a}x}.`)},m(T`y=${b}e^{${a}x}`),[m(T`y=${a}e^{${b}x}`),m(T`y=${b}e^{x}`),m(T`y=${b}+${a}x`),m(T`y=${b}e^{-${a}x}`),m(T`y=e^{${a}x}+${b}`)],rng);
      }else if(mode===6){
        const a=pick([2,4,6],rng),b=pick([1,2,3],rng);
        mcq(bank,{world:1,topic:'separables',difficulty:3,badge:'PITS · ECUACIÓN IMPLÍCITA',prompt:`Para ${m(T`y'=${a}x/y,\ y(0)=${b}`)}, ¿qué relación satisface la solución?`,hint:'Multiplica por y e integra.',explanation:d(T`y\,dy=${a}x\,dx\Rightarrow y^2=${a}x^2+${b*b}.`)},m(T`y^2=${a}x^2+${b*b}`),[m(T`y=${a}x^2+${b}`),m(T`y^2=${2*a}x+${b*b}`),m(T`y^2=${a/2}x^2+${b}`),m(T`y^2=${a}x+${b*b}`),m(T`y=${a}x+${b}`)],rng);
      }else if(mode===7){
        const K=pick([3,4,5,6],rng);
        mcq(bank,{world:1,topic:'fundamentos',difficulty:2,badge:'PITS · SOLUCIONES DE EQUILIBRIO',prompt:`Las soluciones de equilibrio de ${m(T`y'=y(${K}-y)`)} son:`,hint:'Iguala a cero el lado derecho.',explanation:d(T`y(${K}-y)=0\Rightarrow y=0\ \text{o}\ y=${K}.`)},m(T`y=0\ \text{y}\ y=${K}`),[m(T`y=${K}/2`),m(T`y=0`),m(T`y=${K}`),m(T`y=1\ \text{y}\ y=${K}`),m(T`y=-${K}\ \text{y}\ y=${K}`)],rng);
      }else if(mode===8){
        const c=pick([1,2,3],rng),x0=c+pick([1,2,4],rng);
        mcq(bank,{world:1,topic:'existencia-unicidad',difficulty:3,badge:'PITS · INTERVALO MÁXIMO',prompt:`Para ${m(T`y'=y/(x-${c}),\ y(${x0})=1`)}, el intervalo natural que contiene ${m(String(x0))} y evita la singularidad es:`,hint:`La ecuación no está definida en ${m(T`x=${c}`)}.`,explanation:`Como ${x0}>${c}, el intervalo maximal alrededor del dato inicial es ${m(T`(${c},\infty)`)}.`},m(T`(${c},\infty)`),[m(T`(-\infty,${c})`),m(T`(-\infty,\infty)`),m(T`[${c},\infty)`),m(T`(${c-1},${c+1})`),m(T`(0,${c})`)],rng);
      }else{
        const a=pick([1,2,3],rng),b=pick([1,2,4],rng);
        mcq(bank,{world:1,topic:'fundamentos',difficulty:3,badge:'PITS · VERIFICACIÓN DE SOLUCIÓN',prompt:`¿Cuál función satisface ${m(T`y'=${a}y`)} y ${m(T`y(0)=${b}`)}?`,hint:'Sustituye cada opción en la ecuación y en el dato inicial.',explanation:d(T`y=${b}e^{${a}x},\quad y'=${a*b}e^{${a}x}=${a}y.`)},m(T`y=${b}e^{${a}x}`),[m(T`y=${a}e^{${b}x}`),m(T`y=${b}e^{-${a}x}`),m(T`y=${b}+${a}x`),m(T`y=${b}x^{${a}}`),m(T`y=e^{${a}x}`)],rng);
      }
    }

    for(let i=0;i<25;i++){
      const mode=i%10;
      if(mode===0){
        const n=pick([1,2,3],rng);
        mcq(bank,{world:2,topic:'homogeneas',difficulty:1,badge:'PITS · HOMOGENEIDAD',prompt:`Si ${m(T`M(x,y)`)} y ${m(T`N(x,y)`)} son homogéneas del mismo grado ${n}, entonces ${m(T`M\,dx+N\,dy=0`)} puede tratarse mediante:`,hint:'La razón y/x permite reducir el orden.',explanation:`Se usa ${m(T`y=vx`)} o ${m(T`x=vy`)}.`},m(T`y=vx`),[m(T`y=u+v`),m(T`y=v+x`),m(T`x=e^t`),m(T`y=v^2`),m(T`x+y=C`)],rng);
      }else if(mode===1){
        mcq(bank,{world:2,topic:'homogeneas',difficulty:1,badge:'PITS · SUSTITUCIÓN HOMOGÉNEA',prompt:`Con ${m(T`y=vx`)}, la derivada ${m(T`y'`)} se convierte en:`,hint:'Deriva el producto vx.',explanation:d(T`y'=v+x\dfrac{dv}{dx}.`)},m(T`v+x\dfrac{dv}{dx}`),[m(T`x\dfrac{dv}{dx}`),m(T`v\dfrac{dx}{dv}`),m(T`1+x\dfrac{dv}{dx}`),m(T`v+x`),m(T`\dfrac{dv}{dx}`)],rng);
      }else if(mode===2){
        const a=pick([1,2,3],rng);
        mcq(bank,{world:2,topic:'homogeneas',difficulty:2,badge:'PITS · REDUCCIÓN HOMOGÉNEA',prompt:`Al aplicar ${m(T`y=vx`)} en ${m(T`y'=${a}+y/x`)}, resulta:`,hint:'Sustituye y/x=v y y′=v+xv′.',explanation:d(T`v+xv'=${a}+v\Rightarrow x\dfrac{dv}{dx}=${a}.`)},m(T`x\dfrac{dv}{dx}=${a}`),[m(T`\dfrac{dv}{dx}=${a}x`),m(T`x\dfrac{dv}{dx}=v+${a}`),m(T`v\dfrac{dv}{dx}=${a}`),m(T`\dfrac{dv}{dx}=v/x`),m(T`x\dfrac{dv}{dx}=-${a}`)],rng);
      }else if(mode===3){
        const a=pick([2,3,4],rng);
        mcq(bank,{world:2,topic:'exactas',difficulty:1,badge:'PITS · CRITERIO DE EXACTITUD',prompt:`La ecuación ${m(T`M(x,y)dx+N(x,y)dy=0`)} es exacta cuando:`,hint:'Compara las derivadas cruzadas.',explanation:d(T`\dfrac{\partial M}{\partial y}=\dfrac{\partial N}{\partial x}.`)},m(T`M_y=N_x`),[m(T`M_x=N_y`),m(T`M=N`),m(T`M_x=M_y`),m(T`N_x=N_y`),m(T`M_y=-N_x`)],rng);
      }else if(mode===4){
        const a=pick([1,2,3],rng),b=pick([1,2,4],rng);
        mcq(bank,{world:2,topic:'exactas',difficulty:2,badge:'PITS · FUNCIÓN POTENCIAL',prompt:`Una función potencial para ${m(T`(2x+${a}y)dx+(${a}x+2${b===1?'':'\cdot'+b}y)dy=0`)} es:`,hint:'Integra M respecto de x y ajusta con N.',explanation:d(T`\Phi(x,y)=x^2+${a}xy+${b}y^2.`)},m(T`x^2+${a}xy+${b}y^2`),[m(T`2x+${a}y+${b}y^2`),m(T`x^2+${a}y+${b}y^2`),m(T`x^2-${a}xy+${b}y^2`),m(T`2x^2+${a}xy+${b}y`),m(T`x^2+${a}xy+${2*b}y^2`)],rng);
      }else if(mode===5){
        const a=pick([1,2,3],rng),b=pick([1,2,4],rng),x0=1,y0=1,C=1+a+b;
        numeric(bank,{world:2,topic:'exactas',difficulty:2,badge:'PITS · CONSTANTE DEL PVI',prompt:`Si la solución implícita es ${m(T`x^2+${a}xy+${b}y^2=C`)} y pasa por ${m(T`(1,1)`)}, calcula ${m('C')}.`,hint:'Sustituye el punto inicial en la función potencial.',explanation:d(T`C=1+${a}+${b}=${C}.`)},C);
      }else if(mode===6){
        mcq(bank,{world:2,topic:'factor-integrante',difficulty:3,badge:'PITS · FACTOR INTEGRANTE',prompt:`Si ${m(T`(M_y-N_x)/N=g(x)`)} depende solo de ${m('x')}, un factor integrante es:`,hint:'Integra la función de x y exponencia.',explanation:d(T`\mu(x)=e^{\int g(x)dx}.`)},m(T`\mu(x)=e^{\int g(x)dx}`),[m(T`\mu(y)=e^{\int g(x)dx}`),m(T`\mu(x)=\int e^{g(x)}dx`),m(T`\mu(x)=g'(x)`),m(T`\mu(x)=e^{g'(x)}`),m(T`\mu(x)=1/g(x)`)],rng);
      }else if(mode===7){
        mcq(bank,{world:2,topic:'homogeneas',difficulty:2,badge:'PITS · SOLUCIÓN HOMOGÉNEA',prompt:`La solución general de ${m(T`y'=1+y/x`)} puede escribirse como:`,hint:'Con y=vx se obtiene xv′=1.',explanation:d(T`v=\ln|x|+C,\quad y=x(\ln|x|+C).`)},m(T`y=x(\ln|x|+C)`),[m(T`y=\ln|x|+Cx`),m(T`y=x+C`),m(T`y=e^x+Cx`),m(T`y=x^2/2+C`),m(T`y=Cx`)],rng);
      }else if(mode===8){
        const a=pick([1,2,3],rng);
        mcq(bank,{world:2,topic:'exactas',difficulty:3,badge:'PITS · PRUEBA DE EXACTITUD',prompt:`Para ${m(T`(${a}y+2x)dx+(${a}x+2y)dy=0`)}, se tiene:`,hint:'Calcula M_y y N_x.',explanation:d(T`M_y=${a}=N_x,\ \text{por tanto es exacta}.`)},'La ecuación es exacta.', ['No es exacta porque '+m(T`M_x\ne N_y`)+'.','Solo es separable.','Es lineal en x, pero no exacta.','Requiere obligatoriamente '+m(T`\mu(y)`)+'.','Es homogénea de grado cero.'],rng);
      }else{
        const a=pick([1,2,3],rng);
        mcq(bank,{world:2,topic:'factor-integrante',difficulty:3,badge:'PITS · VERIFICACIÓN DEL FACTOR',prompt:`Multiplicar una ecuación no exacta por un factor integrante correcto debe producir:`,hint:'El objetivo es recuperar una diferencial total.',explanation:'La nueva ecuación debe satisfacer la igualdad de derivadas cruzadas y ser exacta.'},'Una ecuación exacta con derivadas cruzadas iguales.',['Una ecuación algebraica sin derivadas.','Una ecuación necesariamente separable.','Una ecuación de segundo orden.','Una identidad válida solo en el punto inicial.','Una ecuación con factor integrante igual a cero.'],rng);
      }
    }

    for(let i=0;i<25;i++){
      const mode=i%10;
      if(mode===0){
        const a=pick([1,2,3],rng),b=pick([1,2,4],rng);
        mcq(bank,{world:3,topic:'lineales',difficulty:1,badge:'PITS · FORMA LINEAL',prompt:`¿Cuál es la forma estándar de una ecuación lineal de primer orden?`,hint:'El coeficiente de y′ debe ser uno.',explanation:d(T`y'+P(x)y=Q(x).`)},m(T`y'+P(x)y=Q(x)`),[m(T`y'=P(y)Q(x)`),m(T`y''+P(x)y=Q(x)`),m(T`yy'+P(x)=Q(x)`),m(T`y'+P(y)y=Q(x)`),m(T`(y')^2+P(x)y=Q(x)`)],rng);
      }else if(mode===1){
        const a=pick([1,2,3,4],rng);
        mcq(bank,{world:3,topic:'lineales',difficulty:1,badge:'PITS · FACTOR INTEGRANTE LINEAL',prompt:`Para ${m(T`y'+${a}y=Q(x)`)}, el factor integrante es:`,hint:'Usa μ=e^{∫Pdx}.',explanation:d(T`\mu(x)=e^{${a}x}.`)},m(T`e^{${a}x}`),[m(T`e^{x}`),m(T`${a}e^x`),m(T`e^{-${a}x}`),m(T`${a}x`),m(T`x^{${a}}`)],rng);
      }else if(mode===2){
        const a=pick([1,2,3],rng),b=pick([2,4,6],rng);
        mcq(bank,{world:3,topic:'lineales',difficulty:2,badge:'PITS · SOLUCIÓN ESTACIONARIA',prompt:`La solución de equilibrio de ${m(T`y'+${a}y=${b}`)} es:`,hint:'Haz y′=0.',explanation:d(T`${a}y=${b}\Rightarrow y=${rationalLatex(b,a)}.`)},m(T`y=${rationalLatex(b,a)}`),[m(T`y=${a*b}`),m(T`y=${a+b}`),m(T`y=${rationalLatex(a,b)}`),m(T`y=${b}e^{-${a}x}`),m(T`y=0`)],rng);
      }else if(mode===3){
        const a=pick([1,2,3],rng),b=a*pick([1,2,3],rng),y0=pick([0,1,2],rng),eq=b/a,C=y0-eq;
        mcq(bank,{world:3,topic:'lineales',difficulty:2,badge:'PITS · PVI LINEAL',prompt:`Resuelve ${m(T`y'+${a}y=${b},\ y(0)=${y0}`)}.`,hint:'Solución = equilibrio + término transitorio.',explanation:d(T`y=${eq}+(${y0}-${eq})e^{-${a}x}.`)},m(T`y=${eq}+(${C})e^{-${a}x}`),[m(T`y=${eq}+${y0}e^{${a}x}`),m(T`y=${b}+${C}e^{-${a}x}`),m(T`y=${eq}+${C}e^{${a}x}`),m(T`y=${y0}+${b}x`),m(T`y=${eq}e^{-${a}x}`)],rng);
      }else if(mode===4){
        const n=pick([2,3,4],rng);
        mcq(bank,{world:3,topic:'bernoulli',difficulty:1,badge:'PITS · BERNOULLI',prompt:`En ${m(T`y'+P(x)y=Q(x)y^{${n}}`)}, la sustitución estándar es:`,hint:'La potencia debe linealizarse.',explanation:d(T`v=y^{1-${n}}.`)},m(T`v=y^{1-${n}}`),[m(T`v=y^{${n}}`),m(T`v=y^{${n-1}}`),m(T`v=\ln y`),m(T`v=xy`),m(T`v=y'`)],rng);
      }else if(mode===5){
        const n=pick([2,3,4],rng);
        mcq(bank,{world:3,topic:'bernoulli',difficulty:2,badge:'PITS · DERIVADA DEL CAMBIO',prompt:`Si ${m(T`v=y^{1-${n}}`)}, entonces:`,hint:'Aplica la regla de la cadena.',explanation:d(T`v'=(1-${n})y^{-${n}}y'.`)},m(T`v'=(1-${n})y^{-${n}}y'`),[m(T`v'=${n}y^{${n-1}}y'`),m(T`v'=y^{1-${n}}y'`),m(T`v'=(1-${n})y^{${n}}y'`),m(T`v'=y'/${n}`),m(T`v'=(1+${n})y^{-${n}}`)],rng);
      }else if(mode===6){
        const a=pick([1,2,3],rng),b=pick([1,2,4],rng);
        mcq(bank,{world:3,topic:'lineales',difficulty:2,badge:'PITS · PRODUCTO EXACTO',prompt:`Al multiplicar ${m(T`y'+${a}y=${b}x`)} por ${m(T`e^{${a}x}`)}, el lado izquierdo se vuelve:`,hint:'Reconoce la derivada de un producto.',explanation:d(T`\dfrac{d}{dx}(e^{${a}x}y).`)},m(T`\dfrac{d}{dx}(e^{${a}x}y)`),[m(T`e^{${a}x}y'`),m(T`\dfrac{d}{dx}(e^xy)`),m(T`e^{${a}x}(y'+y)`),m(T`\dfrac{d}{dx}(e^{-${a}x}y)`),m(T`${a}e^{${a}x}y'`)],rng);
      }else if(mode===7){
        const a=pick([1,2,3],rng),n=pick([2,3],rng);
        mcq(bank,{world:3,topic:'bernoulli',difficulty:3,badge:'PITS · CLASIFICACIÓN BERNOULLI',prompt:`La ecuación ${m(T`y'+${a}y=x y^{${n}}`)} es:`,hint:'Compara con y′+Py=Qy^n.',explanation:`Es Bernoulli con ${m(T`n=${n}`)}.`},`Una ecuación de Bernoulli con ${m(T`n=${n}`)}.`,['Una ecuación lineal ordinaria.','Una ecuación exacta en forma inmediata.','Una ecuación homogénea de grado cero.','Una ecuación separable para cualquier P y Q.','Una ecuación de segundo orden.'],rng);
      }else if(mode===8){
        const a=pick([1,2,3],rng);
        numeric(bank,{world:3,topic:'lineales',difficulty:3,badge:'PITS · PVI SIN SOLUCIÓN GUIADA',prompt:`Resuelve el PVI ${m(T`y'+${a}y=0,\ y(0)=4`)} y calcula el valor exacto de ${m(T`y(1)`)}.`,hint:'Resuelve primero la ecuación homogénea y usa el dato inicial. Puedes escribir la respuesta con e.',explanation:d(T`y=4e^{-${a}x};\qquad y(1)=4e^{-${a}}.`)},4*Math.exp(-a));
      }else{
        mcq(bank,{world:3,topic:'lineales',difficulty:3,badge:'PITS · VERIFICACIÓN LINEAL',prompt:`Después de hallar una solución de un PVI lineal, la verificación completa consiste en:`,hint:'Hay dos condiciones que comprobar.',explanation:'Se sustituye la función en la ecuación diferencial y también en la condición inicial.'},'Comprobar la EDO y la condición inicial.',['Comprobar únicamente la condición inicial.','Comprobar únicamente la ecuación diferencial.','Derivar dos veces la solución.','Evaluar solo en x=0.','Eliminar la constante sin usar el dato inicial.'],rng);
      }
    }

    for(let i=0;i<25;i++){
      const mode=i%10;
      if(mode===0){
        const mPow=pick([2,3,4],rng);
        mcq(bank,{world:4,topic:'trayectorias',difficulty:2,badge:'PITS · TRAYECTORIAS ORTOGONALES',prompt:`Si una familia tiene pendiente ${m(T`y'=${mPow}y/x`)}, la pendiente de sus trayectorias ortogonales es:`,hint:'Las pendientes perpendiculares multiplican −1.',explanation:d(T`y'_{\perp}=-\dfrac{x}{${mPow}y}.`)},m(T`-\dfrac{x}{${mPow}y}`),[m(T`\dfrac{x}{${mPow}y}`),m(T`-\dfrac{${mPow}y}{x}`),m(T`\dfrac{${mPow}x}{y}`),m(T`-\dfrac{y}{${mPow}x}`),m(T`\dfrac{x}{y}`)],rng);
      }else if(mode===1){
        const rate=pick([2,3,4],rng),cin=pick([1,2,5],rng),V=pick([20,30,40],rng);
        mcq(bank,{world:4,topic:'mezclas',difficulty:2,badge:'PITS · BALANCE DE MEZCLA',prompt:`Un tanque de volumen constante ${V} L recibe ${rate} L/min con concentración ${cin} g/L y expulsa ${rate} L/min. Si ${m('Q(t)')} es la cantidad de sal, la ecuación es:`,hint:'Tasa de entrada menos tasa de salida.',explanation:d(T`Q'=${rate*cin}-\dfrac{${rate}}{${V}}Q.`)},m(T`Q'=${rate*cin}-\dfrac{${rate}}{${V}}Q`),[m(T`Q'=${rate*cin}+\dfrac{${rate}}{${V}}Q`),m(T`Q'=${cin}-\dfrac{Q}{${V}}`),m(T`Q'=${rate}Q-${cin}`),m(T`Q'=-\dfrac{${rate}}{${V}}Q`),m(T`Q'=${V}-${rate}Q`)],rng);
      }else if(mode===2){
        const k=pick([1,2,3],rng),P0=pick([10,20,50],rng);
        mcq(bank,{world:4,topic:'poblaciones',difficulty:1,badge:'PITS · CRECIMIENTO EXPONENCIAL',prompt:`Para ${m(T`P'=${k}P,\ P(0)=${P0}`)}, la población es:`,hint:'Modelo exponencial de tasa proporcional.',explanation:d(T`P(t)=${P0}e^{${k}t}.`)},m(T`P(t)=${P0}e^{${k}t}`),[m(T`P(t)=${k}e^{${P0}t}`),m(T`P(t)=${P0}+${k}t`),m(T`P(t)=${P0}e^{-${k}t}`),m(T`P(t)=e^{${k}t}+${P0}`),m(T`P(t)=${P0}t^{${k}}`)],rng);
      }else if(mode===3){
        mcq(bank,{world:4,topic:'poblaciones',difficulty:2,badge:'PITS · TIEMPO DE DUPLICACIÓN',prompt:`En el modelo ${m(T`P=P_0e^{kt}`)} con ${m(T`k>0`)}, el tiempo de duplicación es:`,hint:'Impón P=2P0.',explanation:d(T`2=e^{kt}\Rightarrow t=\dfrac{\ln2}{k}.`)},m(T`\dfrac{\ln2}{k}`),[m(T`\dfrac{k}{\ln2}`),m(T`2k`),m(T`\ln(2k)`),m(T`\dfrac{2}{k}`),m(T`k\ln2`)],rng);
      }else if(mode===4){
        const K=pick([100,200,500],rng),r=pick([1,2,3],rng);
        mcq(bank,{world:4,topic:'logistico',difficulty:1,badge:'PITS · MODELO LOGÍSTICO',prompt:`En ${m(T`P'=rP(1-P/${K})`)}, la capacidad de carga es:`,hint:'Es el equilibrio positivo.',explanation:d(T`P=0\ \text{y}\ P=${K};\quad K=${K}.`)},m(String(K)),[m(String(K/2)),m(String(r)),m(String(r*K)),m('0'),m(String(K+r))],rng);
      }else if(mode===5){
        const K=pick([100,200,400],rng);
        mcq(bank,{world:4,topic:'logistico',difficulty:2,badge:'PITS · MÁXIMO CRECIMIENTO',prompt:`En un modelo logístico con capacidad ${m(T`K=${K}`)}, la tasa de crecimiento es máxima cuando:`,hint:'El punto de inflexión está en la mitad de K.',explanation:d(T`P=K/2=${K/2}.`)},m(T`P=${K/2}`),[m(T`P=${K}`),m(T`P=0`),m(T`P=${K/4}`),m(T`P=${3*K/4}`),m(T`P=${K+1}`)],rng);
      }else if(mode===6){
        const K=pick([100,200,500],rng),A=pick([1,3,4],rng),r=pick([1,2],rng);
        mcq(bank,{world:4,topic:'logistico',difficulty:3,badge:'PITS · SOLUCIÓN LOGÍSTICA',prompt:`Una forma estándar de la solución de ${m(T`P'=rP(1-P/K)`)} es:`,hint:'La constante aparece multiplicando e^{-rt} en el denominador.',explanation:d(T`P(t)=\dfrac{K}{1+Ae^{-rt}}.`)},m(T`P(t)=\dfrac{K}{1+Ae^{-rt}}`),[m(T`P(t)=Ke^{rt}`),m(T`P(t)=\dfrac{K}{1-Ae^{rt}}`),m(T`P(t)=K(1+Ae^{-rt})`),m(T`P(t)=\dfrac{A}{1+Ke^{-rt}}`),m(T`P(t)=K-Ae^{-rt}`)],rng);
      }else if(mode===7){
        const V=pick([20,30,50],rng),Q=pick([10,20,40],rng);
        mcq(bank,{world:4,topic:'mezclas',difficulty:2,badge:'PITS · CONCENTRACIÓN DE SALIDA',prompt:`Si un tanque contiene ${Q} g de sal en ${V} L, la concentración instantánea de salida es:`,hint:'Concentración = cantidad/volumen.',explanation:d(T`\dfrac{Q}{V}=\dfrac{${Q}}{${V}}\ \text{g/L}.`)},m(T`\dfrac{${Q}}{${V}}\ \text{g/L}`),[m(T`\dfrac{${V}}{${Q}}\ \text{g/L}`),m(T`${Q+V}\ \text{g/L}`),m(T`${Q*V}\ \text{g/L}`),m(T`${Q}\ \text{g/L}`),m(T`${V}\ \text{g/L}`)],rng);
      }else if(mode===8){
        const K=pick([100,200,400],rng);
        mcq(bank,{world:4,topic:'logistico',difficulty:2,badge:'PITS · EQUILIBRIOS LOGÍSTICOS',prompt:`Las poblaciones de equilibrio de ${m(T`P'=rP(1-P/${K})`)} son:`,hint:'Iguala a cero el producto.',explanation:d(T`P=0\ \text{y}\ P=${K}.`)},m(T`P=0\ \text{y}\ P=${K}`),[m(T`P=${K}/2`),m(T`P=${K}`),m(T`P=0`),m(T`P=-${K}\ \text{y}\ P=${K}`),m(T`P=r\ \text{y}\ P=${K}`)],rng);
      }else{
        mcq(bank,{world:4,topic:'aplicaciones',difficulty:3,badge:'PITS · CONSTRUCCIÓN DEL MODELO',prompt:'En un problema aplicado de ecuaciones diferenciales, el orden correcto de trabajo es:',hint:'Primero se definen magnitudes y balances; al final se interpreta.',explanation:'Se definen variables y unidades, se formula el balance o ley, se resuelve el PVI y se interpreta el resultado.'},'Definir variables → formular el modelo → resolver el PVI → interpretar.',['Resolver una ecuación cualquiera → elegir variables → interpretar.','Graficar primero → imponer una ecuación después.','Usar una fórmula memorizada sin comprobar unidades.','Eliminar las condiciones iniciales → resolver → estimar.','Derivar los datos → ignorar el dominio → concluir.'],rng);
      }
    }
    appendRigorousPits(bank,rng);
    return replaceDuplicateQuestions(bank,rng);
  }

  function buildAnomalies(seed=2026){
    const rng=mulberry32(seed^0xA110A11),bank=[];
    const addA=(q,c,ds)=>mcq(bank,q,c,ds,rng,'anomaly');
    const addN=(q,value,tolerance=1e-8)=>add(bank,{...q,type:'numeric',answerValue:value,tolerance},'anomaly');

    // VUELTA 1 · FUNDAMENTOS, PVI, EXISTENCIA Y SEPARABLES (10)
    addN({world:1,topic:'separables',difficulty:6,badge:'PIT TURBO ×3 · PVI EXPONENCIAL',prompt:`Resuelve el PVI ${m(T`y'=2xy,\ y(0)=3`)} y calcula el valor exacto de ${m(T`y(1)`)}.`,hint:'Separa variables e integra; usa el dato inicial solo después de obtener la familia general.',explanation:d(T`\frac{dy}{y}=2x\,dx\Rightarrow \ln|y|=x^2+C.\quad y(0)=3\Rightarrow y=3e^{x^2}.\quad y(1)=3e.`)},3*Math.E);
    addN({world:1,topic:'separables',difficulty:6,badge:'PIT TURBO ×3 · RAMA POSITIVA',prompt:`Resuelve ${m(T`y'=\dfrac{x}{y},\ y(0)=2`)} tomando la rama positiva y calcula ${m(T`y(2)`)}.`,hint:'Multiplica por y, integra y determina la constante con el PVI.',explanation:d(T`y\,dy=x\,dx\Rightarrow y^2=x^2+C.\quad C=4.\quad y(2)=\sqrt{8}=2\sqrt2.`)},2*Math.sqrt(2));
    addN({world:1,topic:'separables',difficulty:6,badge:'PIT TURBO ×3 · CAMBIO DE VARIABLE',prompt:`Resuelve ${m(T`y'=3x^2(1+y),\ y(0)=0`)} y calcula ${m(T`y(1)`)}.`,hint:'Separa con \\(dy/(1+y)=3x^2dx\\).',explanation:d(T`\ln(1+y)=x^3+C.\quad y(0)=0\Rightarrow C=0.\quad y(1)=e-1.`)},Math.E-1);
    addN({world:1,topic:'separables',difficulty:6,badge:'PIT TURBO ×3 · ECUACIÓN IMPLÍCITA',prompt:`La solución del PVI ${m(T`y'=\dfrac{1+x^2}{1+y^2},\ y(0)=0`)} es creciente cerca de cero. Calcula ${m(T`y(1)`)}.`,hint:'Integra ambos lados; no intentes despejar y antes de usar el valor solicitado.',explanation:d(T`(1+y^2)dy=(1+x^2)dx\Rightarrow y+\frac{y^3}{3}=x+\frac{x^3}{3}.\quad x=1\Rightarrow y=1.`)},1);
    addN({world:1,topic:'separables',difficulty:6,badge:'PIT TURBO ×3 · CONSTANTE LOGÍSTICA',prompt:`Al resolver ${m(T`y'=y(4-y),\ y(0)=1`)}, la solución puede escribirse como ${m(T`y=\dfrac{4}{1+Ae^{-4x}}`)}. Determina ${m('A')}.`,hint:'Usa únicamente el dato inicial después de obtener la forma logística.',explanation:d(T`1=\frac{4}{1+A}\Rightarrow 1+A=4\Rightarrow A=3.`)},3);
    addA({world:1,topic:'pvi-inverso',difficulty:6,badge:'PIT TURBO ×3 · SOLUCIÓN → EDO',prompt:`La familia ${m(T`y=Ce^{x^2}`)} contiene una constante arbitraria. ¿Qué EDO de primer orden satisface toda la familia?`,hint:'Deriva y elimina C usando la propia expresión de y.',explanation:d(T`y'=2xCe^{x^2}=2xy.`)},m(T`y'=2xy`),[m(T`y'=x^2y`),m(T`y'=2xe^y`),m(T`y'=2x+y`),m(T`y'=y^2`),m(T`y'=2y/x`)],rng);
    addA({world:1,topic:'pvi-inverso',difficulty:6,badge:'PIT TURBO ×3 · FAMILIA IMPLÍCITA',prompt:`La familia ${m(T`y^2=x^2+C`)} define ramas diferenciables donde ${m(T`y\ne0`)}. ¿Qué EDO satisface?`,hint:'Deriva implícitamente y elimina C.',explanation:d(T`2yy'=2x\Rightarrow y'=\frac{x}{y}.`)},m(T`y'=\dfrac{x}{y}`),[m(T`y'=\dfrac{y}{x}`),m(T`y'=2x`),m(T`y'=x+y`),m(T`y'=\dfrac{x}{y^2}`),m(T`y'=\dfrac{2x}{y}`)],rng);
    addA({world:1,topic:'existencia-unicidad',difficulty:6,badge:'PIT TURBO ×3 · UNICIDAD',prompt:`Para el PVI ${m(T`y'=\sqrt{|y|},\ y(0)=0`)}, ¿cuál es la razón esencial por la que el teorema estándar de unicidad no se aplica alrededor del dato inicial?`,hint:'Analiza la regularidad de la función respecto de y en cero.',explanation:`Aunque ${m(T`f(y)=\sqrt{|y|}`)} es continua, no es localmente Lipschitz respecto de ${m('y')} en ${m('0')}.`},`La función no es localmente Lipschitz respecto de ${m('y')} en ${m('0')}.`,['La función no es continua respecto de x.','La ecuación es de segundo orden.','La condición inicial no pertenece al dominio.','La derivada respecto de x es nula.','Toda solución debe ser negativa cerca de cero.'],rng);
    addA({world:1,topic:'existencia-unicidad',difficulty:6,badge:'PIT TURBO ×3 · INTERVALO MÁXIMO',prompt:`Para ${m(T`y'=\dfrac{y}{x-2},\ y(3)=1`)}, ¿cuál es el intervalo máximo natural que contiene el dato inicial?`,hint:'La única singularidad del campo está en x=2.',explanation:`La ecuación está definida en ${m(T`(-\infty,2)`)} y ${m(T`(2,\infty)`)}; el dato ${m(T`x_0=3`)} pertenece al segundo intervalo.`},m(T`(2,\infty)`),[m(T`(-\infty,2)`),m(T`(-\infty,\infty)`),m(T`[2,\infty)`),m(T`(1,3)`),m(T`(0,2)`) ],rng);
    addN({world:1,topic:'separables',difficulty:6,badge:'PIT TURBO ×3 · VALOR EXACTO',prompt:`Resuelve ${m(T`y'=\dfrac{e^x}{y},\ y(0)=1`)} tomando la rama positiva y calcula ${m(T`y(\ln 2)`)}.`,hint:'Integra y usa que \\(e^{\ln2}=2\\).',explanation:d(T`y\,dy=e^x dx\Rightarrow y^2=2e^x+C.\quad y(0)=1\Rightarrow C=-1.\quad y(\ln2)=\sqrt3.`)},Math.sqrt(3));

    // VUELTA 2 · HOMOGÉNEAS, EXACTAS Y FACTOR INTEGRANTE (10)
    addN({world:2,topic:'exactas',difficulty:6,badge:'PIT TURBO ×3 · POTENCIAL Y CONSTANTE',prompt:`Resuelve implícitamente ${m(T`(2x+y)dx+(x+2y)dy=0`)} y determina la constante de la curva que pasa por ${m(T`(1,0)`)}.`,hint:'Construye primero una función potencial Φ y luego evalúala en el punto.',explanation:d(T`\Phi=x^2+xy+y^2.\quad \Phi(1,0)=1.\quad x^2+xy+y^2=1.`)},1);
    addN({world:2,topic:'exactas',difficulty:6,badge:'PIT TURBO ×3 · EXACTA POLINÓMICA',prompt:`Para ${m(T`(3x^2+2y)dx+(2x+4y^3)dy=0`)}, determina la constante de la solución que pasa por ${m(T`(1,1)`)}.`,hint:'Integra M respecto de x y ajusta la función restante con N.',explanation:d(T`\Phi=x^3+2xy+y^4.\quad C=\Phi(1,1)=1+2+1=4.`)},4);
    addN({world:2,topic:'homogeneas',difficulty:6,badge:'PIT TURBO ×3 · HOMOGÉNEA CON PVI',prompt:`Resuelve ${m(T`y'=1+\dfrac{y}{x},\ y(1)=0`)}, con ${m(T`x>0`)}, y calcula ${m(T`y(e)`)}.`,hint:'Usa y=vx; después aplica el dato inicial.',explanation:d(T`y=x(\ln x+C).\quad y(1)=0\Rightarrow C=0.\quad y(e)=e.`)},Math.E);
    addN({world:2,topic:'homogeneas',difficulty:7,badge:'PIT TURBO ×3 · HOMOGÉNEA NO LINEAL',prompt:`Resuelve ${m(T`y'=\dfrac{y}{x}+\dfrac{x}{y},\ y(1)=1`)}, tomando la rama positiva, y calcula ${m(T`y(e)`)}.`,hint:"Con y=vx se obtiene \\(xv'=1/v\\).",explanation:d(T`v\,dv=\frac{dx}{x}\Rightarrow v^2=2\ln x+C.\quad C=1.\quad y=x\sqrt{2\ln x+1}.\quad y(e)=e\sqrt3.`)},Math.E*Math.sqrt(3));
    addA({world:2,topic:'factor-integrante',difficulty:6,badge:'PIT TURBO ×3 · FACTOR INTEGRANTE EN x',prompt:`Para la ecuación no exacta ${m(T`y\,dx+x(1+x)\,dy=0`)}, ¿qué factor integrante dependiente solo de ${m('x')} la vuelve exacta?`,hint:'Calcula \\((M_y-N_x)/N\\) e integra respecto de x.',explanation:d(T`\frac{M_y-N_x}{N}=\frac{1-(1+2x)}{x(1+x)}=-\frac{2}{1+x}.\quad \mu(x)=e^{\int -2/(1+x)dx}=\frac{1}{(1+x)^2}.`)},m(T`\mu(x)=\dfrac{1}{(1+x)^2}`),[m(T`\mu(x)=1+x`),m(T`\mu(x)=e^{2x}`),m(T`\mu(x)=\dfrac1x`),m(T`\mu(x)=(1+x)^2`),m(T`\mu(x)=e^{-x}`)],rng);
    addA({world:2,topic:'exactas-inverso',difficulty:6,badge:'PIT TURBO ×3 · POTENCIAL → EDO',prompt:`Si las curvas solución están dadas por ${m(T`x^2+xy+y^2=C`)}, ¿qué ecuación diferencial exacta generan?`,hint:'Diferencia la función potencial.',explanation:d(T`d(x^2+xy+y^2)=(2x+y)dx+(x+2y)dy=0.`)},m(T`(2x+y)dx+(x+2y)dy=0`),[m(T`(x+y)dx+(x+y)dy=0`),m(T`(2x+y)dx+(2x+y)dy=0`),m(T`(x^2+y)dx+(x+y^2)dy=0`),m(T`(2x-y)dx+(x-2y)dy=0`),m(T`(x+2y)dx+(2x+y)dy=0`)],rng);
    addA({world:2,topic:'homogeneas-inverso',difficulty:6,badge:'PIT TURBO ×3 · SOLUCIÓN → HOMOGÉNEA',prompt:`La familia ${m(T`y=x(\ln|x|+C)`)} está definida para ${m(T`x\ne0`)}. ¿Qué EDO satisface?`,hint:'Deriva y elimina C usando y/x.',explanation:d(T`y'=\ln|x|+C+1=\frac{y}{x}+1.`)},m(T`y'=1+\dfrac{y}{x}`),[m(T`y'=\dfrac{y}{x}`),m(T`y'=x+y`),m(T`y'=1+\dfrac{x}{y}`),m(T`y'=\ln|x|+y`),m(T`y'=\dfrac{1+y}{x}`)],rng);
    addA({world:2,topic:'factor-integrante',difficulty:7,badge:'PIT TURBO ×3 · FACTOR INTEGRANTE EN y',prompt:`Para ${m(T`y(1+y)\,dx+x\,dy=0`)}, ¿qué factor integrante dependiente solo de ${m('y')} vuelve exacta la ecuación?`,hint:'Usa \\((N_x-M_y)/M\\) como función de y.',explanation:d(T`\frac{N_x-M_y}{M}=\frac{1-(1+2y)}{y(1+y)}=-\frac{2}{1+y}.\quad \mu(y)=\frac{1}{(1+y)^2}.`)},m(T`\mu(y)=\dfrac{1}{(1+y)^2}`),[m(T`\mu(y)=1+y`),m(T`\mu(y)=e^{2y}`),m(T`\mu(y)=\dfrac1y`),m(T`\mu(y)=(1+y)^2`),m(T`\mu(y)=e^{-y}`)],rng);
    addN({world:2,topic:'exactas',difficulty:6,badge:'PIT TURBO ×3 · EXACTA EXPONENCIAL',prompt:`Resuelve ${m(T`(e^x+y)dx+(x+2y)dy=0`)} y determina la constante de la curva que pasa por ${m(T`(0,1)`)}.`,hint:'Integra M respecto de x y verifica con N.',explanation:d(T`\Phi=e^x+xy+y^2.\quad C=\Phi(0,1)=1+0+1=2.`)},2);
    addA({world:2,topic:'homogeneas',difficulty:7,badge:'PIT TURBO ×3 · REDUCCIÓN HOMOGÉNEA',prompt:`Con la sustitución ${m(T`y=vx`)}, ¿en qué ecuación para ${m('v')} se transforma ${m(T`y'=\dfrac{x+y}{x-y}`)}?`,hint:'Sustituye y/x=v y y′=v+xv′.',explanation:d(T`v+xv'=\frac{1+v}{1-v}\Rightarrow xv'=\frac{1+v^2}{1-v}.`)},m(T`x\dfrac{dv}{dx}=\dfrac{1+v^2}{1-v}`),[m(T`x\dfrac{dv}{dx}=\dfrac{1+v}{1-v}`),m(T`x\dfrac{dv}{dx}=1+v^2`),m(T`\dfrac{dv}{dx}=\dfrac{1-v}{x(1+v^2)}`),m(T`x\dfrac{dv}{dx}=\dfrac{1-v^2}{1+v}`),m(T`x\dfrac{dv}{dx}=\dfrac{v^2-1}{1-v}`)],rng);

    // VUELTA 3 · LINEALES Y BERNOULLI (10)
    addN({world:3,topic:'lineales',difficulty:6,badge:'PIT TURBO ×3 · LINEAL CON VALOR EXACTO',prompt:`Resuelve ${m(T`y'+2y=4,\ y(0)=1`)} y calcula ${m(T`y(\ln2)`)}.`,hint:'La solución es la suma de un equilibrio y un transitorio; determina la constante.',explanation:d(T`y=2+Ce^{-2x}.\quad C=-1.\quad y(\ln2)=2-e^{-2\ln2}=2-\frac14=\frac74.`)},7/4);
    addN({world:3,topic:'lineales',difficulty:6,badge:'PIT TURBO ×3 · FORZAMIENTO EXPONENCIAL',prompt:`Resuelve ${m(T`y'-y=e^{2x},\ y(0)=0`)} y calcula ${m(T`y(\ln2)`)}.`,hint:'Usa el factor integrante e^{-x}.',explanation:d(T`(e^{-x}y)'=e^x.\quad y=e^{2x}-e^x.\quad y(\ln2)=4-2=2.`)},2);
    addN({world:3,topic:'lineales',difficulty:6,badge:'PIT TURBO ×3 · FORZAMIENTO POLINÓMICO',prompt:`Resuelve ${m(T`y'+y=x,\ y(0)=1`)} y calcula ${m(T`y(1)`)}.`,hint:'Usa μ=e^x e integra xe^x.',explanation:d(T`y=x-1+2e^{-x}.\quad y(1)=\frac{2}{e}.`)},2/Math.E);
    addN({world:3,topic:'lineales',difficulty:7,badge:'PIT TURBO ×3 · COEFICIENTE VARIABLE',prompt:`Para ${m(T`x>0`)}, resuelve ${m(T`y'+\dfrac{1}{x}y=x^2,\ y(1)=0`)} y calcula ${m(T`y(2)`)}.`,hint:'El factor integrante es μ=x.',explanation:d(T`(xy)'=x^3.\quad xy=\frac{x^4}{4}-\frac14.\quad y(2)=2-\frac18=\frac{15}{8}.`)},15/8);
    addN({world:3,topic:'bernoulli',difficulty:7,badge:'PIT TURBO ×3 · BERNOULLI COMPLETA',prompt:`Resuelve ${m(T`y'+y=xy^2,\ y(0)=1`)} y calcula ${m(T`y(1)`)}.`,hint:'Usa v=y^{-1}; la ecuación lineal resultante es v′−v=−x.',explanation:d(T`v=x+1+Ce^x.\quad v(0)=1\Rightarrow C=0.\quad y=\frac1{x+1}.\quad y(1)=\frac12.`)},1/2);
    addN({world:3,topic:'bernoulli',difficulty:7,badge:'PIT TURBO ×3 · BERNOULLI Y TIEMPO ESPECIAL',prompt:`Resuelve ${m(T`y'-y=y^2,\ y(0)=1`)} y calcula ${m(T`y(\ln(4/3))`)}.`,hint:'Con v=y^{-1} se obtiene v′+v=−1.',explanation:d(T`v=2e^{-x}-1.\quad x=\ln(4/3)\Rightarrow e^{-x}=\frac34.\quad v=\frac12,\ y=2.`)},2);
    addA({world:3,topic:'lineales-inverso',difficulty:6,badge:'PIT TURBO ×3 · SOLUCIÓN → LINEAL',prompt:`¿Qué EDO satisface toda la familia ${m(T`y=2+Ce^{-2x}`)}?`,hint:'Deriva y elimina C usando y−2.',explanation:d(T`y'=-2Ce^{-2x}=-2(y-2)\Rightarrow y'+2y=4.`)},m(T`y'+2y=4`),[m(T`y'-2y=4`),m(T`y'+2y=2`),m(T`y'=2y+4`),m(T`y'+y=4`),m(T`y'=4e^{-2x}`)],rng);
    addA({world:3,topic:'lineales-inverso',difficulty:6,badge:'PIT TURBO ×3 · FAMILIA FORZADA',prompt:`La familia ${m(T`y=e^{2x}+Ce^x`)} satisface una EDO lineal. ¿Cuál?`,hint:'Calcula y′−y.',explanation:d(T`y'=2e^{2x}+Ce^x\Rightarrow y'-y=e^{2x}.`)},m(T`y'-y=e^{2x}`),[m(T`y'+y=e^{2x}`),m(T`y'-2y=e^x`),m(T`y'-y=e^x`),m(T`y'+2y=e^{2x}`),m(T`y'=e^{2x}y`)],rng);
    addA({world:3,topic:'lineales',difficulty:6,badge:'PIT TURBO ×3 · FACTOR INTEGRANTE',prompt:`Para ${m(T`x>0`)}, ¿cuál es el factor integrante de ${m(T`y'+\dfrac{3}{x}y=x^2`)}?`,hint:'Integra P(x)=3/x.',explanation:d(T`\mu(x)=e^{\int 3/x\,dx}=e^{3\ln x}=x^3.`)},m(T`\mu(x)=x^3`),[m(T`\mu(x)=3x`),m(T`\mu(x)=x^{-3}`),m(T`\mu(x)=e^{3x}`),m(T`\mu(x)=\ln(x^3)`),m(T`\mu(x)=x^2/3`)],rng);
    addA({world:3,topic:'bernoulli-inverso',difficulty:7,badge:'PIT TURBO ×3 · SOLUCIÓN RACIONAL → EDO',prompt:`La familia ${m(T`y=\dfrac{1}{x+C}`)} está definida donde el denominador no se anula. ¿Qué EDO satisface?`,hint:'Deriva y expresa el resultado solo en función de y.',explanation:d(T`y'=-\frac{1}{(x+C)^2}=-y^2.`)},m(T`y'=-y^2`),[m(T`y'=y^2`),m(T`y'=-2y`),m(T`y'=-1/y^2`),m(T`y'=x-y`),m(T`y'=-xy`) ],rng);

    // VUELTA 4 · TRAYECTORIAS, MEZCLAS, POBLACIONES Y LOGÍSTICA (10)
    addN({world:4,topic:'mezclas',difficulty:7,badge:'PIT TURBO ×3 · MEZCLA CON TIEMPO EXACTO',prompt:`Un tanque de 100 L contiene inicialmente agua pura. Entran y salen 5 L/min; la concentración de entrada es 2 g/L. Calcula la cantidad de sal ${m(T`Q(20\ln2)`)}.`,hint:'Formula Q′=entrada−salida y resuelve el PVI.',explanation:d(T`Q'=10-\frac{Q}{20},\quad Q(0)=0.\quad Q=200(1-e^{-t/20}).\quad Q(20\ln2)=100\ \text{g}.`)},100);
    addN({world:4,topic:'mezclas',difficulty:7,badge:'PIT TURBO ×3 · LAVADO DE TANQUE',prompt:`Un tanque de 100 L contiene 50 g de sal. Entra agua pura y salen 4 L/min, manteniéndose el volumen constante. Calcula ${m(T`Q(25\ln2)`)}.`,hint:'La ecuación es de decaimiento con constante 4/100.',explanation:d(T`Q'=-\frac{Q}{25},\quad Q=50e^{-t/25}.\quad Q(25\ln2)=25\ \text{g}.`)},25);
    addN({world:4,topic:'logistico',difficulty:7,badge:'PIT TURBO ×3 · CONSTANTE LOGÍSTICA',prompt:`La población satisface ${m(T`P'=0.3P(1-P/600),\ P(0)=200`)} y se escribe como ${m(T`P=\dfrac{600}{1+Ae^{-0.3t}}`)}. Determina ${m('A')}.`,hint:'Evalúa la forma logística en t=0.',explanation:d(T`200=\frac{600}{1+A}\Rightarrow A=2.`)},2);
    addN({world:4,topic:'logistico',difficulty:7,badge:'PIT TURBO ×3 · VALOR LOGÍSTICO',prompt:`Para ${m(T`P'=0.3P(1-P/600),\ P(0)=200`)}, calcula ${m(T`P(\ln2/0.3)`)}.`,hint:'Primero determina A en la solución logística.',explanation:d(T`P=\frac{600}{1+2e^{-0.3t}}.\quad t=\frac{\ln2}{0.3}\Rightarrow e^{-0.3t}=\frac12.\quad P=300.`)},300);
    addN({world:4,topic:'poblaciones',difficulty:6,badge:'PIT TURBO ×3 · DECAIMIENTO EXPONENCIAL',prompt:`Una población satisface ${m(T`N'=-0.2N,\ N(0)=500`)}. Calcula ${m(T`N(5\ln2)`)}.`,hint:'Resuelve el PVI y usa e^{-ln2}=1/2.',explanation:d(T`N=500e^{-0.2t}.\quad N(5\ln2)=500e^{-\ln2}=250.`)},250);
    addN({world:4,topic:'enfriamiento',difficulty:7,badge:'PIT TURBO ×3 · LEY DE ENFRIAMIENTO',prompt:`La temperatura satisface ${m(T`T'=-0.1(T-20),\ T(0)=80`)}. Calcula ${m(T`T(10\ln3)`)}.`,hint:'Trabaja con la diferencia T−20.',explanation:d(T`T-20=60e^{-0.1t}.\quad T(10\ln3)=20+60e^{-\ln3}=40.`)},40);
    addA({world:4,topic:'trayectorias',difficulty:6,badge:'PIT TURBO ×3 · ORTOGONALES',prompt:`La familia ${m(T`y=Cx^2`)} tiene pendiente ${m(T`y'=2y/x`)}. ¿Qué EDO determina sus trayectorias ortogonales?`,hint:'La pendiente ortogonal es el recíproco negativo.',explanation:d(T`m_\perp=-\frac{1}{2y/x}=-\frac{x}{2y}.`)},m(T`y'=-\dfrac{x}{2y}`),[m(T`y'=\dfrac{x}{2y}`),m(T`y'=-\dfrac{2y}{x}`),m(T`y'=\dfrac{2y}{x}`),m(T`y'=-\dfrac{y}{2x}`),m(T`y'=\dfrac{2x}{y}`)],rng);
    addA({world:4,topic:'trayectorias',difficulty:7,badge:'PIT TURBO ×3 · FAMILIA ORTOGONAL',prompt:`Resuelve la EDO ortogonal ${m(T`y'=-\dfrac{x}{2y}`)}. ¿Qué familia se obtiene?`,hint:'Separa y dy=−x dx/2.',explanation:d(T`2y\,dy=-x\,dx\Rightarrow y^2=-\frac{x^2}{2}+C\Rightarrow x^2+2y^2=C.`)},m(T`x^2+2y^2=C`),[m(T`2x^2+y^2=C`),m(T`x^2-2y^2=C`),m(T`xy=C`),m(T`x^2+y^2=C`),m(T`2x+y=C`)],rng);
    addA({world:4,topic:'logistico-inverso',difficulty:7,badge:'PIT TURBO ×3 · SOLUCIÓN → MODELO',prompt:`La función ${m(T`P(t)=\dfrac{600}{1+2e^{-0.3t}}`)} satisface un modelo logístico. ¿Cuál EDO y condición inicial corresponden?`,hint:'Identifica K, r y evalúa P(0).',explanation:d(T`K=600,\ r=0.3,\ P(0)=\frac{600}{3}=200.`)},m(T`P'=0.3P\left(1-\dfrac{P}{600}\right),\quad P(0)=200`),[m(T`P'=0.3P\left(1-\dfrac{P}{200}\right),\ P(0)=600`),m(T`P'=-0.3P,\ P(0)=200`),m(T`P'=600P(1-0.3P),\ P(0)=2`),m(T`P'=0.3(600-P),\ P(0)=200`),m(T`P'=0.3P\left(1-\dfrac{P}{600}\right),\ P(0)=300`)],rng);
    addN({world:4,topic:'mezclas',difficulty:6,badge:'PIT TURBO ×3 · ESTADO ESTACIONARIO',prompt:`Un tanque de 100 L recibe y expulsa 5 L/min con concentración de entrada 2 g/L. Sin resolver explícitamente la función, determina la cantidad estacionaria de sal.`,hint:'Iguala a cero la ecuación de balance Q′=10−Q/20.',explanation:d(T`0=10-\frac{Q_*}{20}\Rightarrow Q_*=200\ \text{g}.`)},200);

    return bank;
  }

  function buildBosses(seed=2026){
    const rng=mulberry32(seed^0xB055ED0),bank=[];
    const addB=(q,c,ds)=>mcq(bank,q,c,ds,rng,'boss');
    for(let world=1;world<=4;world++){
      const source=buildAnomalies(seed+world*17).filter(q=>q.world===world);
      source.forEach((q,index)=>add(bank,{...q,id:undefined,badge:`F1 ESPECIAL · ${WORLD_CATALOG[world-1].short}`,difficulty:5,event:'boss'},'boss'));
      if(world===1)addB({world,topic:'pvi',difficulty:5,badge:'F1 ESPECIAL · PVI',prompt:`Resuelve ${m(T`y'=3x^2,\ y(1)=2`)}.`,hint:'Integra y usa el dato inicial.',explanation:d(T`y=x^3+1.`)},m(T`y=x^3+1`),[m(T`y=x^3+2`),m(T`y=3x+1`),m(T`y=x^2+1`),m(T`y=x^3-1`),m(T`y=3x^2+2`)]);
      if(world===2)addB({world,topic:'exactas',difficulty:5,badge:'F1 ESPECIAL · EXACTA',prompt:`Para ${m(T`(3x^2+2y)dx+(2x+4y^3)dy=0`)}, una integral primera es:`,hint:'Integra M respecto de x.',explanation:d(T`x^3+2xy+y^4=C.`)},m(T`x^3+2xy+y^4=C`),[m(T`3x^2+2y+4y^3=C`),m(T`x^3+xy+y^4=C`),m(T`x^3+2xy+4y^4=C`),m(T`x^2+2xy+y^3=C`),m(T`x^3+y^4=C`)]);
      if(world===3)addB({world,topic:'lineales',difficulty:5,badge:'F1 ESPECIAL · LINEAL',prompt:`Resuelve ${m(T`y'-y=e^{2x}`)}.`,hint:'μ=e^{-x}.',explanation:d(T`y=e^{2x}+Ce^x.`)},m(T`y=e^{2x}+Ce^x`),[m(T`y=e^{2x}+C`),m(T`y=2e^{2x}+Ce^x`),m(T`y=e^x+Ce^{2x}`),m(T`y=e^{-2x}+Ce^x`),m(T`y=xe^{2x}`)]);
      if(world===4)addB({world,topic:'logistico',difficulty:5,badge:'F1 ESPECIAL · LOGÍSTICO',prompt:`En ${m(T`P'=0.4P(1-P/800)`)}, ¿cuáles son los equilibrios?`,hint:'Iguala a cero el lado derecho.',explanation:d(T`P=0\ \text{y}\ P=800.`)},m(T`P=0\ \text{y}\ P=800`),[m(T`P=400`),m(T`P=0\ \text{y}\ P=400`),m(T`P=0.4\ \text{y}\ P=800`),m(T`P=-800\ \text{y}\ P=800`),m(T`P=800`)]);
    }
    return bank;
  }

  function buildCombatChecks(seed=2026){
    const rng=mulberry32(seed^0xC0AB471),bank=[];
    const addC=(q,c,ds)=>mcq(bank,q,c,ds,rng,'combat');
    addC({world:1,topic:'separables',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · SEPARABLES',prompt:`Resuelve ${m(T`y'=x/y,\ y(0)=2`)}, tomando la rama positiva.`,hint:'y dy=x dx.',explanation:d(T`y=\sqrt{x^2+4}.`)},m(T`y=\sqrt{x^2+4}`),[m(T`y=x^2+4`),m(T`y=\sqrt{2x+4}`),m(T`y=x+2`),m(T`y=\sqrt{x^2+2}`),m(T`y=-\sqrt{x^2+4}`)]);
    addC({world:1,topic:'existencia-unicidad',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · TEOREMA LOCAL',prompt:`Si ${m(T`f(x,y)=x+y^2`)}, alrededor de cualquier punto finito el PVI ${m(T`y'=f(x,y)`) } tiene solución local única porque:`,hint:'f y f_y son continuas.',explanation:d(T`f_y=2y\ \text{es continua}.`)},`${m('f')} y ${m(T`f_y=2y`)} son continuas.`,['f no depende de y.','f es acotada en todo el plano.','f_y es cero.','La ecuación es lineal.','Toda EDO tiene solución global única.']);
    addC({world:2,topic:'exactas',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · EXACTITUD',prompt:`¿Es exacta ${m(T`(2xy+1)dx+(x^2+3y^2)dy=0`)}?`,hint:'M_y=2x y N_x=2x.',explanation:'Sí, porque las derivadas cruzadas coinciden.'},'Sí, porque '+m(T`M_y=N_x=2x`)+'.',['No, porque '+m(T`M_x\ne N_y`)+'.','No, porque contiene xy.','Sí, porque es separable.','No, porque es de primer orden.','Sí, porque M=N.']);
    addC({world:2,topic:'homogeneas',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · HOMOGÉNEA',prompt:`Con ${m(T`y=vx`)}, la ecuación ${m(T`y'=y/x+x/y`)} se reduce a:`,hint:'v+xv′=v+1/v.',explanation:d(T`x\dfrac{dv}{dx}=\dfrac1v.`)},m(T`x\dfrac{dv}{dx}=\dfrac1v`),[m(T`x\dfrac{dv}{dx}=v+1/v`),m(T`\dfrac{dv}{dx}=x/v`),m(T`x\dfrac{dv}{dx}=v`),m(T`v\dfrac{dv}{dx}=x`),m(T`x\dfrac{dv}{dx}=-1/v`)]);
    addC({world:3,topic:'lineales',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · LINEAL',prompt:`Resuelve ${m(T`y'+y=x,\ y(0)=1`)}.`,hint:'μ=e^x.',explanation:d(T`y=x-1+2e^{-x}.`)},m(T`y=x-1+2e^{-x}`),[m(T`y=x+1+2e^{-x}`),m(T`y=x-1+e^{-x}`),m(T`y=x+e^{-x}`),m(T`y=xe^{-x}+1`),m(T`y=x-1+2e^x`)]);
    addC({world:3,topic:'bernoulli',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · BERNOULLI',prompt:`Para ${m(T`y'+P(x)y=Q(x)y^3`)}, la variable linealizante es:`,hint:'v=y^{1-n}.',explanation:d(T`v=y^{-2}.`)},m(T`v=y^{-2}`),[m(T`v=y^2`),m(T`v=y^{-3}`),m(T`v=y^3`),m(T`v=\ln y`),m(T`v=xy`)]);
    addC({world:4,topic:'mezclas',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · MEZCLAS',prompt:`Un tanque de 60 L recibe 3 L/min con 4 g/L y expulsa 3 L/min. La ecuación para ${m('Q')} es:`,hint:'Entrada=12; salida=3Q/60.',explanation:d(T`Q'=12-Q/20.`)},m(T`Q'=12-Q/20`),[m(T`Q'=12+Q/20`),m(T`Q'=4-Q/60`),m(T`Q'=3Q-12`),m(T`Q'=-Q/20`),m(T`Q'=60-3Q`)]);
    addC({world:4,topic:'trayectorias',difficulty:5,badge:'CONTROL DE MEDIA CARRERA · ORTOGONALES',prompt:`La familia ${m(T`y=Cx^2`)} tiene pendiente ${m(T`y'=2y/x`)}. Su familia ortogonal satisface:`,hint:'Pendiente perpendicular = −1/(2y/x).',explanation:d(T`y'=-x/(2y).`)},m(T`y'=-x/(2y)`),[m(T`y'=2y/x`),m(T`y'=x/(2y)`),m(T`y'=-2y/x`),m(T`y'=-y/(2x)`),m(T`y'=2x/y`)]);
    return bank;
  }

  function buildFinalChallenges(seed=2026){
    const rng=mulberry32(seed^0xF1AA11),bank=[];
    const addF=(q,c,ds)=>mcq(bank,q,c,ds,rng,'final');
    addF({world:1,topic:'pvi',difficulty:7,badge:'F1 META FINAL · PVI SEPARABLE',prompt:`Resuelve ${m(T`y'=x(1+y^2),\ y(0)=0`)}.`,hint:'arctan y=x²/2.',explanation:d(T`y=\tan(x^2/2).`)},m(T`y=\tan(x^2/2)`),[m(T`y=\tan x^2`),m(T`y=\arctan(x^2/2)`),m(T`y=e^{x^2/2}`),m(T`y=x^2/2`),m(T`y=\tan(x/2)`)]);
    addF({world:1,topic:'existencia-unicidad',difficulty:7,badge:'F1 META FINAL · DOMINIO',prompt:`Para ${m(T`y'=1/(x-y),\ y(0)=1`)}, el teorema local se aplica en rectángulos que no intersecten:`,hint:'Busca la singularidad de f.',explanation:d(T`x-y=0.`)},m(T`x=y`),[m(T`x=0`),m(T`y=0`),m(T`x+y=0`),m(T`x=1`),m(T`y=1`)]);
    addF({world:2,topic:'exactas',difficulty:7,badge:'F1 META FINAL · EXACTA',prompt:`Resuelve implícitamente ${m(T`(e^x+y)dx+(x+2y)dy=0`)}.`,hint:'M_y=1=N_x.',explanation:d(T`e^x+xy+y^2=C.`)},m(T`e^x+xy+y^2=C`),[m(T`e^x+y^2=C`),m(T`xe^x+xy+y^2=C`),m(T`e^x+x+y=C`),m(T`e^x+2xy+y^2=C`),m(T`e^x+xy+2y^2=C`)]);
    addF({world:2,topic:'homogeneas',difficulty:7,badge:'F1 META FINAL · HOMOGÉNEA',prompt:`Para ${m(T`y'=y/x+x/y`)}, con ${m(T`y=vx`)}, integra la ecuación reducida.`,hint:'v+xv′=v+1/v.',explanation:d(T`v\,dv=dx/x\Rightarrow v^2=2\ln|x|+C.`)},m(T`v^2=2\ln|x|+C`),[m(T`v=2\ln|x|+C`),m(T`v^2=\ln|x|+C`),m(T`v^2=2x+C`),m(T`\ln|v|=2\ln|x|+C`),m(T`v^2=-2\ln|x|+C`)]);
    addF({world:3,topic:'lineales',difficulty:7,badge:'F1 META FINAL · LINEAL',prompt:`Resuelve ${m(T`y'+2y=e^{-x}`)}.`,hint:'μ=e^{2x}.',explanation:d(T`y=e^{-x}+Ce^{-2x}.`)},m(T`y=e^{-x}+Ce^{-2x}`),[m(T`y=e^{-x}+Ce^{2x}`),m(T`y=2e^{-x}+Ce^{-2x}`),m(T`y=e^{-2x}+Ce^{-x}`),m(T`y=xe^{-x}`),m(T`y=e^x+Ce^{-2x}`)]);
    addF({world:3,topic:'bernoulli',difficulty:7,badge:'F1 META FINAL · BERNOULLI',prompt:`En ${m(T`y'-y=xy^2`)}, al usar ${m(T`v=y^{-1}`)}, la ecuación lineal resultante es:`,hint:'v′=−y^{-2}y′.',explanation:d(T`v'+v=-x.`)},m(T`v'+v=-x`),[m(T`v'-v=x`),m(T`v'+v=x`),m(T`v'-v=-x`),m(T`v'+2v=-x`),m(T`v'=xv`)]);
    addF({world:4,topic:'mezclas',difficulty:7,badge:'F1 META FINAL · MEZCLAS',prompt:`Un tanque de 100 L recibe y expulsa 4 L/min. Entra agua pura y hay inicialmente 50 g de sal. La cantidad de sal es:`,hint:'Q′=−Q/25.',explanation:d(T`Q(t)=50e^{-t/25}.`)},m(T`Q(t)=50e^{-t/25}`),[m(T`Q(t)=50e^{-4t}`),m(T`Q(t)=50e^{t/25}`),m(T`Q(t)=50-4t`),m(T`Q(t)=100e^{-t/50}`),m(T`Q(t)=50/(1+t)`)]);
    addF({world:4,topic:'logistico',difficulty:7,badge:'F1 META FINAL · LOGÍSTICO',prompt:`Si ${m(T`P'=0.3P(1-P/600),\ P(0)=200`)}, la constante ${m('A')} en ${m(T`P=600/(1+Ae^{-0.3t})`)} es:`,hint:'Usa el dato inicial.',explanation:d(T`200=600/(1+A)\Rightarrow A=2.`)},m('2'),[m('1'),m('3'),m('200'),m('400'),m('600')]);
    return bank;
  }

  function dedupeQuestionBank(bank){
    const seen=new Set();return bank.filter(q=>{const key=`${q.world}|${canonicalOptionKey(q.prompt)}`;if(seen.has(key))return false;seen.add(key);return true;});
  }

  global.FCQuestions={version:'6.0.0-EDO-10-PITS-TURBO-POR-VUELTA',catalog:WORLD_CATALOG,build,buildAnomalies,buildBosses,buildCombatChecks,buildFinalChallenges,helpers:{mulberry32,shuffle,canonicalOptionKey,rationalLatex,dedupeQuestionBank}};
})(window);
