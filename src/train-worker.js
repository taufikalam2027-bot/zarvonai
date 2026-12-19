self.onmessage=(event)=>{
  const {rows,headers,target,epochs}=event.data||{};
  try{
    const ti=headers.indexOf(target),featureIdx=headers.map((_,i)=>i).filter(i=>i!==ti);
    if(ti<0||featureIdx.length<1)throw new Error('Choose one target column and at least one numeric feature column.');
    const parsed=rows.map(r=>({x:featureIdx.map(i=>Number(r[i])),y:String(r[ti]??'').trim()}));
    if(parsed.some(r=>r.x.some(v=>!Number.isFinite(v))||!r.y))throw new Error('All feature columns must contain numbers, and target values cannot be empty.');
    const labels=[...new Set(parsed.map(r=>r.y))];
    if(labels.length<2||labels.length>30)throw new Error('The target column must contain between 2 and 30 different classes.');
    if(parsed.length<Math.max(20,labels.length*4))throw new Error('At least 20 rows are required for a separate training/validation split.');
    const buckets=labels.map(label=>parsed.map((r,i)=>r.y===label?i:-1).filter(i=>i>=0));
    if(buckets.some(b=>b.length<2))throw new Error('Each class needs at least 2 rows for a separate validation check.');
    const trainIdx=[],validIdx=[];
    buckets.forEach(bucket=>{for(let i=bucket.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bucket[i],bucket[j]]=[bucket[j],bucket[i]];}const n=Math.max(1,Math.floor(bucket.length*.2));validIdx.push(...bucket.slice(0,n));trainIdx.push(...bucket.slice(n));});
    const n=featureIdx.length,h=12,k=labels.length,means=Array(n).fill(0),scales=Array(n).fill(0);
    trainIdx.forEach(idx=>parsed[idx].x.forEach((v,i)=>means[i]+=v/trainIdx.length));
    trainIdx.forEach(idx=>parsed[idx].x.forEach((v,i)=>scales[i]+=(v-means[i])**2/trainIdx.length));
    for(let i=0;i<n;i++)scales[i]=Math.sqrt(scales[i])||1;
    const xs=parsed.map(r=>r.x.map((v,i)=>(v-means[i])/scales[i])),ys=parsed.map(r=>labels.indexOf(r.y));
    const rand=(a,b)=>Array.from({length:a},()=>Array.from({length:b},()=>((Math.random()-.5)*.2)));
    const w1=rand(n,h),b1=Array(h).fill(0),w2=rand(h,k),b2=Array(k).fill(0),lr=.025,passes=Math.min(250,Math.max(30,Number(epochs)||100));
    for(let ep=0;ep<passes;ep++){const order=[...trainIdx].sort(()=>Math.random()-.5);for(const idx of order){const x=xs[idx],hidden=Array(h).fill(0);for(let j=0;j<h;j++){let z=b1[j];for(let i=0;i<n;i++)z+=x[i]*w1[i][j];hidden[j]=Math.tanh(z);}const logits=Array(k).fill(0);for(let c=0;c<k;c++){logits[c]=b2[c];for(let j=0;j<h;j++)logits[c]+=hidden[j]*w2[j][c];}const mx=Math.max(...logits),ex=logits.map(v=>Math.exp(v-mx)),sum=ex.reduce((a,v)=>a+v,0),probs=ex.map(v=>v/sum),d2=probs.map((v,c)=>v-(c===ys[idx]?1:0)),d1=Array(h).fill(0);for(let j=0;j<h;j++)for(let c=0;c<k;c++)d1[j]+=d2[c]*w2[j][c];for(let j=0;j<h;j++)for(let c=0;c<k;c++)w2[j][c]-=lr*d2[c]*hidden[j];for(let c=0;c<k;c++)b2[c]-=lr*d2[c];for(let i=0;i<n;i++)for(let j=0;j<h;j++)w1[i][j]-=lr*d1[j]*(1-hidden[j]*hidden[j])*x[i];for(let j=0;j<h;j++)b1[j]-=lr*d1[j]*(1-hidden[j]*hidden[j]);}}
    function score(indices){let correct=0;indices.forEach(idx=>{const x=xs[idx],hidden=Array(h).fill(0);for(let j=0;j<h;j++){let z=b1[j];for(let q=0;q<n;q++)z+=x[q]*w1[q][j];hidden[j]=Math.tanh(z);}let best=0,high=-Infinity;for(let c=0;c<k;c++){let z=b2[c];for(let j=0;j<h;j++)z+=hidden[j]*w2[j][c];if(z>high){high=z;best=c;}}if(best===ys[idx])correct++;});return Number((correct/indices.length*100).toFixed(1));}
    const model={name:'ZARVON Neural Classifier',version:2,createdAt:new Date().toISOString(),features:featureIdx.map(i=>headers[i]),target,labels,means,scales,w1,b1,w2,b2,epochs:passes,rows:parsed.length,trainingRows:trainIdx.length,validationRows:validIdx.length,validationAccuracy:score(validIdx),trainingAccuracy:score(trainIdx),engine:'Browser Web Worker feed-forward neural network'};
    self.postMessage({model});
  }catch(error){self.postMessage({error:error.message||'Training failed.'});}
};