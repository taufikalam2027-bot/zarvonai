import{useEffect,useState}from'react';import{supabase}from'./lib/supabase.js';import{NavLink,Route,Routes,useNavigate}from'react-router-dom';import{Aperture,ArrowRight,Box,Bot,Clapperboard,Copy,FileImage,Film,FolderOpen,Gauge,Image,Lightbulb,LockKeyhole,LogOut,Menu,MessageSquareText,Plus,Send,Settings2,Share2,Sparkles,WandSparkles,X,Zap}from'lucide-react';
const nav=[['AI Chat','/',MessageSquareText],['Overview','/overview',Gauge],['Self Model Lab','/lab',Sparkles],['Image Studio','/image',Image],['3D Studio','/3d',Box],['Video Studio','/video',Film],['Story & Prompts','/story',MessageSquareText],['Human Studio','/human',Aperture],['My Creations','/creations',FolderOpen],['Social Connect','/social',Share2],['Settings','/settings',Settings2]];
function Sidebar({close,open,isAdmin}){const visibleNav=nav.filter(([name])=>isAdmin||!['Self Model Lab','Settings'].includes(name));return <aside className={'sidebar '+(open?'shown':'')}><div className="brand"><div className="brandicon"><Sparkles/></div><div><b>ZARVON <i>AI</i></b><small>CREATIVE INTELLIGENCE</small></div><button className="mobileClose" onClick={close}><X/></button></div><div className="workspace"><b>Z</b><span>Personal workspace<small>Free workspace</small></span></div>{['WORKSPACE','CREATE','LIBRARY','PUBLISH','SYSTEM'].map((g,i)=><section className="navgroup" key={g}><label>{g}</label>{visibleNav.filter((n)=>[[0,1],[2,3,4,5,6,7],[8],[9],[10]].some((group)=>group.some((j)=>nav[j][0]===n[0]))).map(([name,to,Icon])=><NavLink end={to==='/'} onClick={close} className={({isActive})=>'navlink '+(isActive?'active':'')} to={to} key={to}><Icon size={17}/>{name}</NavLink>)}</section>)}<div className="sidebarfoot"><b>✧ Unlock your creativity</b><p>Connect AI providers to power real generations.</p><NavLink to="/settings">Configure providers →</NavLink></div></aside>}
function Title({tag,title,desc,action}){return <div className="pagetitle"><div><label>{tag}</label><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
const studios=[['Image generation','Create visual concepts from text prompts.',Image,'/image'],['Text to 3D','Turn an idea into a 3D asset workflow.',Box,'/3d'],['AI video','Plan cinematic clips from a prompt.',Clapperboard,'/video'],['Story & prompts','Build stronger creative directions.',WandSparkles,'/story']];

function SelfModelLab(){
  const [fileName,setFileName]=useState('');
  const [rows,setRows]=useState([]);
  const [headers,setHeaders]=useState([]);
  const [target,setTarget]=useState('');
  const [status,setStatus]=useState('Upload a CSV dataset to begin.');
  const [model,setModel]=useState(null);
  const [epochs,setEpochs]=useState(100);
  const [sample,setSample]=useState('');
  const [prediction,setPrediction]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{try{const saved=localStorage.getItem('zarvon-self-model');if(saved){const parsed=JSON.parse(saved);if(parsed?.name==='ZARVON Neural Classifier'&&Array.isArray(parsed.w1))setModel(parsed);}}catch{localStorage.removeItem('zarvon-self-model');}},[]);
  function parseCSV(text){
    const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());
    const parseLine=line=>{const out=[];let cur='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'&&quoted){cur+='"';i++;}else if(c==='"'){quoted=!quoted;}else if(c===','&&!quoted){out.push(cur.trim());cur='';}else cur+=c;}out.push(cur.trim());return out;};
    if(lines.length<6)throw new Error('At least 5 data rows plus a header are required.');
    const head=parseLine(lines[0]);const data=lines.slice(1).map(parseLine).filter(r=>r.length===head.length);
    if(head.length<2||data.length<5)throw new Error('CSV needs at least one feature column and one target column.');
    return {head,data};
  }
  async function loadFile(e){
    const f=e.target.files?.[0];if(!f)return;
    try{const parsed=parseCSV(await f.text());setHeaders(parsed.head);setRows(parsed.data);setTarget(parsed.head[parsed.head.length-1]);setFileName(f.name);setModel(null);setPrediction('');setStatus(parsed.data.length+' rows loaded. Choose the column to predict, then train your model.');}
    catch(err){setStatus(err.message||'Could not read this CSV file.');setRows([]);}
  }
  function train(){
    if(!rows.length||!target){setStatus('Upload a CSV and select a target column first.');return;}
    setBusy(true);setStatus('Preparing a separate training worker…');setPrediction('');
    const worker=new Worker(new URL('./train-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=(event)=>{worker.terminate();setBusy(false);if(event.data.error){setStatus(event.data.error);return;}const trained=event.data.model;setModel(trained);try{localStorage.setItem('zarvon-self-model',JSON.stringify(trained));}catch{setStatus('Model trained, but browser storage is full. Export a JSON backup.');return;}setStatus('Training complete. Holdout validation accuracy: '+trained.validationAccuracy+'%. This is an estimate on rows not used for training.');};
    worker.onerror=()=>{worker.terminate();setBusy(false);setStatus('Training worker failed. Check the CSV and try a smaller dataset.');};
    worker.postMessage({rows,headers,target,epochs});
  }
  function predict(){
    if(!model){setPrediction('Train a model first.');return;}
    const vals=sample.split(',').map(v=>Number(v.trim()));
    if(vals.length!==model.features.length||vals.some(v=>!Number.isFinite(v))){setPrediction('Enter '+model.features.length+' numeric values in this order: '+model.features.join(', '));return;}
    const x=vals.map((v,i)=>(v-model.means[i])/model.scales[i]),h=model.b1.length,hidden=Array(h).fill(0);
    for(let j=0;j<h;j++){let z=model.b1[j];for(let i=0;i<x.length;i++)z+=x[i]*model.w1[i][j];hidden[j]=Math.tanh(z);}
    const scores=model.labels.map((_,c)=>{let z=model.b2[c];for(let j=0;j<h;j++)z+=hidden[j]*model.w2[j][c];return z;});
    const mx=Math.max(...scores),p=scores.map(v=>Math.exp(v-mx)),sum=p.reduce((a,v)=>a+v,0),best=p.indexOf(Math.max(...p));
    setPrediction(model.labels[best]+' · '+(p[best]/sum*100).toFixed(1)+'% confidence (model estimate)');
  }
  function exportModel(){if(!model)return;const blob=new Blob([JSON.stringify(model,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='zarvon-neural-model.json';a.click();URL.revokeObjectURL(url);}
  return <><Title tag="ZARVON INTELLIGENCE LAB" title={<>Build your own <em>AI model.</em></>} desc="Train a small neural network on your own numeric dataset, test predictions and export the model weights. Training runs locally in your browser."/>
    <div className="labgrid"><section className="panel"><label>01 / DATASET</label><h3>Upload training data</h3><p className="labdesc">CSV format: first row contains column names. Use numeric feature columns and one category/label column.</p><label className="labupload"><FileImage size={18}/> Choose CSV dataset<input type="file" accept=".csv,text/csv" onChange={loadFile}/></label>{fileName&&<div className="labmeta"><b>{fileName}</b><span>{rows.length} rows · {headers.length} columns</span></div>}{headers.length>0&&<><label className="labfield">TARGET COLUMN<select value={target} onChange={e=>setTarget(e.target.value)}>{headers.map(h=><option key={h}>{h}</option>)}</select></label><div className="labchips"><b>Input features</b>{headers.filter(h=>h!==target).map(h=><span key={h}>{h}</span>)}</div></>}<div className="labfield"><label>TRAINING EPOCHS</label><select value={epochs} onChange={e=>setEpochs(Number(e.target.value))}><option value={50}>50 · quick</option><option value={100}>100 · balanced</option><option value={200}>200 · extended</option></select></div><button className="primary wide" onClick={train} disabled={busy||!rows.length}><Sparkles size={15}/>{busy?'Training model…':'Train ZARVON model'}</button><div className="notice labnotice">{status}</div></section>
    <section className="panel"><label>02 / MODEL WORKSPACE</label><h3>Your neural model</h3><div className="modelbadge"><div className="modelpulse"><Sparkles size={25}/></div><b>{model?.name||'No trained model yet'}</b><small>{model?'TRAINED · '+model.labels.length+' CLASSES':'WAITING FOR DATASET'}</small></div>{model?<><div className="labstats"><div><b>{model.validationAccuracy}%</b><small>Holdout validation</small></div><div><b>{model.trainingRows}/{model.rows}</b><small>Train / total rows</small></div><div><b>{model.epochs}</b><small>Epochs</small></div></div><label className="labfield">TEST INPUT <small>Comma-separated numeric values in this order: {model.features.join(', ')}</small><input value={sample} onChange={e=>setSample(e.target.value)} placeholder="e.g. 1.2, 3.4, 5.6"/></label><button className="secondary wide" onClick={predict}>Run prediction</button>{prediction&&<div className="prediction">{prediction}</div>}<button className="primary wide" onClick={exportModel}><FolderOpen size={15}/> Export model JSON</button></>:<p className="labdesc">After training, model weights and settings will appear here. You can test predictions and export the trained model as a JSON file.</p>}<div className="labfoot">ENGINE · FEED-FORWARD NEURAL NETWORK · LOCAL BROWSER COMPUTE</div></section></div>
    <div className="panel labcaution"><b>What this first version can do</b><p>This is a small classification model, not a text, image, 3D or video generator. Training runs in a background worker so the page remains responsive. A separate holdout set is used for a more honest validation estimate; results still depend on dataset quality and size. Large generative models require GPU training, much larger curated datasets and substantial compute.</p></div>
  </>;
}

function Home(){return <><Title tag="YOUR CREATIVE HQ" title={<>Create beyond <em>imagination.</em></>} desc="One workspace for images, 3D assets, videos and creative ideas." action={<NavLink className="primary" to="/image"><Plus size={16}/> New creation</NavLink>}/><div className="hero"><div className="herotext"><label>✧ YOUR CREATIVE SPACE</label><h2>Ideas into extraordinary.<br/><em>All in one place.</em></h2><p>Choose a studio and start shaping your next creation.</p><NavLink to="/story">Explore creative tools <ArrowRight size={15}/></NavLink></div><div className="heroorb"><Sparkles size={42}/></div></div><div className="sectionhead"><div><label>CREATIVE SUITE</label><h2>Choose your canvas</h2></div></div><div className="toolgrid">{studios.map(([t,d,I,to],i)=><NavLink className="tool" to={to} key={t}><div className="toolicon"><I/></div><span className="toolnum">0{i+1} / STUDIO ↗</span><h3>{t}</h3><p>{d}</p></NavLink>)}</div><div className="sectionhead"><div><label>YOUR LIBRARY</label><h2>Recent creations</h2></div><NavLink to="/creations">View all →</NavLink></div><div className="emptyline"><FolderOpen/><div><b>Your creative journey starts here</b><p>Generated work will be saved here after a provider is connected.</p></div></div></>}
function Studio({kind}){const[prompt,setPrompt]=useState('');const[style,setStyle]=useState('Cinematic');const[ratio,setRatio]=useState('1:1');const[msg,setMsg]=useState('');const[modelFile,setModelFile]=useState(null);const[modelUrl,setModelUrl]=useState('');const[busy,setBusy]=useState(false);const names={image:'Image',three:'3D model',video:'video',human:'character'};useEffect(()=>{if(!modelFile)return;const url=URL.createObjectURL(modelFile);setModelUrl(url);return()=>URL.revokeObjectURL(url);},[modelFile]);useEffect(()=>{if(kind==='three')import('@google/model-viewer').catch(()=>setMsg('The 3D viewer could not be loaded. Refresh the page and try again.'));},[kind]);function startGeneration(){if(kind==='three'&&!modelUrl){setMsg('Upload a GLB or GLTF file to preview it. Native 3D generation is not available yet because ZARVON needs its own trained generative model and GPU inference service.');return;}if(kind!=='three'){setMsg('This studio is a preparation workspace. Native '+names[kind]+' generation is not available until its model is trained and deployed.');return;}setMsg('Your uploaded model is ready in the interactive 360° viewer.');}return <><Title tag={kind.toUpperCase()+' STUDIO'} title={kind==='three'?<>Build in <em>another dimension.</em></>:<>Imagine it. <em>Make it.</em></>} desc="Compose your creative direction and prepare generation settings."/><div className="studio"><section className="panel"><label>01 / PROMPT</label><h3>Describe your {names[kind]}</h3><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Describe what you want to create in detail..."/><div className="under"><span>{prompt.length} characters</span><button onClick={()=>setPrompt('A beautifully composed, highly detailed creative scene, balanced lighting, rich textures and a professional finish.')}><WandSparkles size={14}/> Improve prompt</button></div>{kind==='three'&&<label className="upload">＋ Choose a 3D model (GLB / GLTF)<input type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" onChange={e=>{setModelFile(e.target.files?.[0]||null);setMsg('')}}/></label>}<div className="selects"><label>STYLE<select value={style} onChange={e=>setStyle(e.target.value)}>{['Cinematic','Photorealistic','3D Render','Illustration','Minimal'].map(x=><option>{x}</option>)}</select></label><label>ASPECT RATIO<select value={ratio} onChange={e=>setRatio(e.target.value)}>{['1:1','16:9','9:16','4:3','3:2'].map(x=><option>{x}</option>)}</select></label></div><button className="primary wide" onClick={startGeneration} disabled={busy}><Sparkles size={16}/> {busy?'Please wait…':'Generate '+names[kind]} <ArrowRight size={16}/></button>{msg&&<div className="notice">{msg}</div>}</section><section className="panel"><label>02 / CANVAS</label><h3>Preview workspace</h3><div className="canvas">{kind==='three'&&modelUrl?<model-viewer className="modelviewer" src={modelUrl} alt="Interactive 3D model preview" camera-controls auto-rotate shadow-intensity="1" exposure="1" interaction-prompt="auto"/>:<div><div className="canvasicon">{kind==='three'?<Box size={38}/>:kind==='video'?<Film size={38}/>:<Image size={38}/>}</div><b>{kind==='three'?'Upload a GLB or GLTF file to preview it':'Your creation will appear here'}</b><p>{kind==='three'?'Drag to rotate · Scroll to zoom':'Write a prompt to prepare your first generation.'}</p><small>{style} · {ratio}</small></div>}</div><div className="canvasfoot">◷ Waiting for prompt <span>READY</span></div></section></div>{kind==='three'&&<div className="panel note"><Box/><div><b>Interactive 360° model viewer</b><p>Upload a GLB or GLTF file above. Drag the model to rotate and scroll to zoom. GLB is recommended for a self-contained model.</p></div></div>}</>}
function Story(){const[idea,setIdea]=useState('A young inventor discovers a hidden world beneath a village library');const[out,setOut]=useState('');return <><Title tag="IDEATION LAB" title={<>Words become <em>wonder.</em></>} desc="Turn rough ideas into story concepts and clear creative prompts."/><section className="panel story"><label>YOUR IDEA</label><textarea value={idea} onChange={e=>setIdea(e.target.value)}/><button className="primary" onClick={()=>setOut('Title: The Library Beneath the Banyan\n\nA curious young inventor finds a tiny brass key inside an old science book. It opens a forgotten room beneath the village library, where forgotten inventions and a mysterious map reveal a story waiting to be told.\n\nTone: wonder, discovery, friendship and a hopeful ending.\n\nPrompt direction: '+idea)}> <Sparkles size={15}/> Generate story idea</button>{out&&<div className="result"><button onClick={()=>navigator.clipboard?.writeText(out)}><Copy size={14}/> Copy</button><pre>{out}</pre></div>}<p className="hint">Built-in starter utility. A connected AI text provider can replace this in a later step.</p></section></>}
function Creations(){return <><Title tag="YOUR LIBRARY" title={<>Made by <em>you.</em></>} desc="A home for your generated images, 3D models, videos and ideas."/><div className="empty"><FolderOpen size={30}/><h3>No creations yet</h3><p>Your saved projects will appear here after generation is connected.</p><NavLink className="primary" to="/image">Start creating</NavLink></div></>}
function Social(){return <><Title tag="PUBLISHING HUB" title={<>Share your <em>work.</em></>} desc="Prepare your social channels for an authorized publishing workflow."/><div className="notice">Secure account connection required. Publishing needs official OAuth, platform permissions and server-side token storage. No account is connected yet.</div><div className="socialgrid">{['YouTube','Facebook','TikTok'].map((x,i)=><div className="panel social"><div className="socialmark">{['▶','f','♪'][i]}</div><h3>{x}</h3><p>Publishing integration</p><small>Not connected</small><button disabled>Connection setup required</button></div>)}</div></>}
function Settings(){return <><Title tag="WORKSPACE CONFIGURATION" title={<>Your studio, <em>your setup.</em></>} desc="Manage your private workspace and generation services securely."/><div className="settings"><section className="panel"><label>AI SERVICES</label><h3>Generation providers</h3><p>ZARVON is being developed toward its own models. No third-party generation API is configured.</p>{['ZARVON Self Model Lab','Native 3D generation','Image generation','Video generation'].map((x,i)=><div className="provider"><Sparkles size={16}/><b>{x}</b><small>{i===0?'Browser training MVP available':'Research / model training required'}</small></div>)}</section><section className="panel"><label>SECURITY</label><h3>API key safety</h3><p>Keep private API keys on a backend server. Never paste secret keys into public frontend code or GitHub.</p><div className="notice"><Zap size={16}/> Keep ZARVON_ADMIN_PASSWORD and ZARVON_SESSION_SECRET in Vercel. No Tripo API key is used by the Self Model Lab.</div></section></div></>}
function WorkspaceApp({onLogout,onRename,user,accessToken}){const[open,setOpen]=useState(false);const displayName=user?.user_metadata?.display_name||user?.email?.split('@')[0]||'Member';return <div className="app"><Sidebar open={open} close={()=>setOpen(false)} isAdmin={false}/><main><header><button className="menubtn" onClick={()=>setOpen(!open)}>☰</button><span>Workspace <i>/</i> <b>ZARVON AI</b></span><small>● MEMBER · {displayName}</small><button className="logout" onClick={onRename}>Edit name</button><button className="logout" onClick={onLogout}><LogOut size={14}/> Sign out</button></header><div className="content"><Routes><Route path="/" element={<Chat accessToken={accessToken}/>}/><Route path="/overview" element={<Home/>}/><Route path="/chat" element={<Chat accessToken={accessToken}/>}/><Route path="/lab" element={<Home/>}/><Route path="/image" element={<Studio kind="image"/>}/><Route path="/3d" element={<Studio kind="three"/>}/><Route path="/video" element={<Studio kind="video"/>}/><Route path="/human" element={<Studio kind="human"/>}/><Route path="/story" element={<Story/>}/><Route path="/creations" element={<Creations/>}/><Route path="/social" element={<Social/>}/><Route path="/settings" element={<Settings/>}/></Routes><footer>© 2026 ZARVON AI <span>CREATIVE INTELLIGENCE WORKSPACE · BUILT TO EXPLORE</span></footer></div></main>{open&&<div className="mobileoverlay" onClick={()=>setOpen(false)}/>}</div>}


const createActions=[
  ['Create Image','/image',Image,'Prepare an image prompt'],
  ['Create Video','/video',Film,'Plan a video concept'],
  ['Create 3D Model','/3d',Box,'Preview or plan a 3D asset'],
  ['Create Character','/human',Aperture,'Design a character concept'],
  ['Story & Prompt','/story',WandSparkles,'Develop a story or prompt'],
  ['Train My AI','/lab',Sparkles,'Train a small CSV classifier'],
  ['My Creations','/creations',FolderOpen,'Open your creations library']
];
function runBuiltInUtility(raw){
  const q=raw.trim();
  const lower=q.toLowerCase();
  const mathInput=q.replace(/^(calculate|what is|solve|হিসাব করো|কত)\\s*/i,'').replace(/[?=]$/,'').trim();
  if(/^(calculate|what is|solve|হিসাব করো|কত)\\s*/i.test(q)){
    const result=calculateLocalExpression(mathInput);
    if(result!==null)return /[\\u0980-\\u09ff]/.test(q)?'হিসাবের ফল: '+result:'Result: '+result;
  }
  if(/^(word count|শব্দ গণনা)[:：]\\s*/i.test(q)){
    const content=q.replace(/^(word count|শব্দ গণনা)[:：]\\s*/i,'').trim();
    const words=content?content.split(/\\s+/).length:0;
    const chars=[...content].length;
    return 'শব্দ: '+words+' · অক্ষর: '+chars+' · লাইন: '+(content?content.split(/\\n/).length:0);
  }
  const convert=q.match(/^(convert|রূপান্তর)\s+(-?\d+(?:\.\d+)?)\s*(km|kilometers?|কিমি|m|meters?|মিটার|cm|centimeters?|সেমি|kg|kilograms?|কেজি|g|grams?|গ্রাম|c|°c|fahrenheit|f|°f)\s+(?:to|into|থেকে)\s*(km|kilometers?|কিমি|m|meters?|মিটার|cm|centimeters?|সেমি|kg|kilograms?|কেজি|g|grams?|গ্রাম|c|°c|fahrenheit|f|°f)$/i);
  if(convert){
    const n=Number(convert[2]),a=convert[3].toLowerCase(),b=convert[4].toLowerCase();
    const group=u=>/^(km|kilometer|kilometers|কিমি)$/.test(u)?'distance-km':/^(m|meter|meters|মিটার)$/.test(u)?'distance-m':/^(cm|centimeter|centimeters|সেমি)$/.test(u)?'distance-cm':/^(kg|kilogram|kilograms|কেজি)$/.test(u)?'mass-kg':/^(g|gram|grams|গ্রাম)$/.test(u)?'mass-g':/^(c|°c)$/.test(u)?'temp-c':'temp-f';
    const ga=group(a),gb=group(b);
    let value;
    if(ga===gb)value=n;
    else if(ga.startsWith('distance')&&gb.startsWith('distance')){
      const meters=n*(ga==='distance-km'?1000:ga==='distance-cm'?0.01:1);
      value=meters/(gb==='distance-km'?1000:gb==='distance-cm'?0.01:1);
    }else if(ga.startsWith('mass')&&gb.startsWith('mass')){
      const grams=n*(ga==='mass-kg'?1000:1);
      value=grams/(gb==='mass-kg'?1000:1);
    }else if(ga==='temp-c'&&gb==='temp-f')value=n*9/5+32;
    else if(ga==='temp-f'&&gb==='temp-c')value=(n-32)*5/9;
    else return 'এই দুই এককের মধ্যে রূপান্তর সমর্থিত নয়।';
    return 'রূপান্তরের ফল: '+Number(value.toFixed(6))+' '+b;
  }
  return null;
}

function calculateLocalExpression(raw){
  const text=raw.replace(/,/g,'').trim();
  if(text.length>120||!/[0-9]/.test(text)||!/^[0-9+*/().%\s^-]+$/.test(text))return null;
  const tokens=text.match(/\d+(?:\.\d+)?|[()+*/%^\-]/g)||[];
  if(tokens.join('')!==text.replace(/\s/g,''))return null;
  let pos=0;
  function primary(){
    const token=tokens[pos++];
    if(token==='+'||token==='-'){const v=primary();return token==='-'?-v:v;}
    if(token==='('){const v=expression();if(tokens[pos++]!==')')throw Error('bracket');return v;}
    const v=Number(token);if(!Number.isFinite(v))throw Error('number');return v;
  }
  function power(){let v=primary();if(tokens[pos]==='^'){pos++;v=Math.pow(v,power());}return v;}
  function term(){let v=power();while(['*','/','%'].includes(tokens[pos])){const op=tokens[pos++],r=power();if((op==='/'||op==='%')&&r===0)throw Error('zero');v=op==='*'?v*r:op==='/'?v/r:v%r;}return v;}
  function expression(){let v=term();while(tokens[pos]==='+'||tokens[pos]==='-'){const op=tokens[pos++],r=term();v=op==='+'?v+r:v-r;}return v;}
  try{const result=expression();if(pos!==tokens.length||!Number.isFinite(result)||Math.abs(result)>1e15)return null;return Number(result.toPrecision(12)).toString();}catch{return null;}
}
function makeLocalReply(raw){
  const q=raw.toLowerCase();
  const bangla=/[\u0980-\u09ff]/.test(raw);
  const mathInput=raw.replace(/^(what is|calculate|solve|কত|হিসাব করো|যোগ করো)\s*/i,'').replace(/[?=]$/,'').trim();
  const mathResult=calculateLocalExpression(mathInput);
  if(mathResult!==null)return bangla?'হিসাবের ফল: '+mathResult:'Result: '+mathResult;
  if(/^(hi|hello|hey|assalamu|সালাম|হ্যালো|হাই)/i.test(raw.trim()))return bangla?'হ্যালো! আমি ZARVON AI-এর প্রাথমিক সহকারী। তুমি কী তৈরি করতে চাও বা কোন বিষয়ে আইডিয়া দরকার, বলো।':'Hello! I am the early ZARVON AI assistant. Tell me what you want to create or what you need ideas for.';
  if(/capabilit|কি পার|কী পার|করতে পার|features|tools/.test(q))return 'ZARVON AI-এর বর্তমান টুলগুলো:\n• Image Studio — prompt ও image concept প্রস্তুত (native image generation এখনো নেই)\n• Video Studio — ভিডিওর ধারণা ও পরিকল্পনা (native video generation নেই)\n• 3D Studio — GLB/GLTF upload করে 360° preview\n• Character Studio — character concept প্রস্তুতি\n• Story & Prompts — গল্প ও prompt idea\n• Self Model Lab — CSV থেকে ছোট classification model train\n• My Creations — library workspace (cloud save এখনো নেই)\n\nআমি এখন local starter assistant; পূর্ণাঙ্গ LLM এখনো train/deploy করা হয়নি।';
  if(/image|ছবি|পোস্টার|logo|লোগো/.test(q))return 'ছবির জন্য ৩টি আইডিয়া:\n1. Cinematic realistic scene — natural lighting, detailed textures, professional composition.\n2. Premium editorial poster — strong headline hierarchy, clean typography, balanced negative space.\n3. Concept art — distinctive subject, atmospheric background, cohesive colour palette.\n\nPrompt-এ subject, location, mood, lighting, camera angle ও aspect ratio উল্লেখ করো। চাইলে Image Studio-তে গিয়ে prompt তৈরি করতে পারো।';
  if(/video|ভিডিও|রিল|reel|shorts/.test(q))return 'ভিডিওর জন্য একটি কার্যকর কাঠামো:\n1. প্রথম ৩ সেকেন্ডে আকর্ষণীয় opening shot.\n2. পরের অংশে ৩–৫টি ছোট scene.\n3. প্রতিটি scene-এ camera movement, lighting ও transition নির্দিষ্ট করো.\n4. শেষে clear ending frame রাখো.\n\nআমি এখন storyboard ও prompt সাজাতে পারি; native video render engine এখনো নেই।';
  if(/3d|মডেল|model|glb|gltf/.test(q))return '3D asset-এর জন্য আগে ঠিক করো: object-এর shape ও dimensions, material/texture, realistic বা stylized look, front/side/back details, এবং GLB export. ZARVON-এর 3D Studio-তে GLB/GLTF upload করে 360° preview করা যায়; নিজস্ব 3D generation model এখনো তৈরি হয়নি।';
  if(/story|গল্প|কাহিনি/.test(q))return 'গল্পের আইডিয়া: একজন তরুণ উদ্ভাবক পুরোনো একটি মানচিত্র খুঁজে পায়, যা নিজের এলাকার অজানা ইতিহাসের দিকে নিয়ে যায়। গল্পে discovery, friendship, science ও একটি hopeful ending রাখা যায়। Story & Prompt-এ গিয়ে আইডিয়াটি আরও সাজাতে পারো।';
  if(/train|প্রশিক্ষণ|শেখা|শিখা|dataset|ডেটা/.test(q))return 'ZARVON-এর Self Model Lab-এ CSV dataset দিয়ে numeric input থেকে category predict করার ছোট neural classifier train করা যায়। এটি ChatGPT-এর মতো ভাষা শেখে না। কথোপকথন শেখাতে আলাদা text dataset, tokenizer, language-model architecture, GPU training, evaluation ও inference server লাগবে।';
  if(/idea|আইডিয়া|ধারণা|suggest|পরামর্শ/.test(q))return 'কিছু creative idea:\n• একটি cinematic Bangladesh village mini-film.\n• একটি realistic 3D bus বা truck asset showcase.\n• Science learning-এর জন্য animated explainer.\n• একটি original game character ও তার backstory.\n• একটি educational poster series.\n\nযেকোনো একটি বেছে নিলে আমি সেটির concept, scene breakdown ও prompt সাজিয়ে দিতে পারি।';
  return 'তোমার কথাটা বুঝতে চেষ্টা করছি। আমি এখন প্রাথমিক local assistant—সাধারণ creative idea, story structure, image/video/3D prompt এবং ZARVON-এর টুল সম্পর্কে সাহায্য করতে পারি। আরও ভালো উত্তর পেতে কী তৈরি করতে চাও, বিষয়টি একটু নির্দিষ্ট করে বলো।\n\nমনে রেখো: এখনো আমার পেছনে পূর্ণাঙ্গ language model বা online learning system যুক্ত হয়নি।';
}
function Chat({accessToken}){
  const navigate=useNavigate();
  const [messages,setMessages]=useState([{role:'assistant',text:'হ্যালো! আমি ZARVON AI। বাংলা বা English—যেভাবে স্বচ্ছন্দ, সেভাবেই লিখো। তোমার প্রশ্ন বা কাজটি বলো, আমি সাহায্য করার চেষ্টা করব।'}]);
  const [input,setInput]=useState('');
  const [menu,setMenu]=useState(false);
  const [busy,setBusy]=useState(false);
  const [chatError,setChatError]=useState('');
  async function send(text=input){
    const value=text.trim();
    if(!value||busy)return;
    const next=[...messages,{role:'user',text:value}];
    setMessages(next);
    setInput('');
    setChatError('');
    setBusy(true);
    const utilityReply=runBuiltInUtility(value);
    if(utilityReply){
      setMessages(current=>[...current,{role:'assistant',text:utilityReply}]);
      setBusy(false);
      return;
    }
    try{
      const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},body:JSON.stringify({messages:next.slice(-14).map(({role,text})=>({role,content:text}))})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'AI service is temporarily unavailable. Please try again.');
      if(typeof data.reply!=='string'||!data.reply.trim())throw new Error('The AI returned an empty response. Please try again.');
      setMessages(current=>[...current,{role:'assistant',text:data.reply.trim()}]);
    }catch(error){
      const localReply=makeLocalReply(value);
      setChatError('External AI unavailable — answering with ZARVON local mode.');
      setMessages(current=>[...current,{role:'assistant',text:'[ZARVON LOCAL MODE — no external AI used]\\n\\n'+localReply+'\\n\\nনোট: এটি ZARVON-এর নিজস্ব নিয়মভিত্তিক সহকারী; বড় ভাষা-মডেলের বিকল্প নয়।'}]);
    }finally{setBusy(false);}
  }
  function newChat(){if(busy)return;setMessages([{role:'assistant',text:'নতুন কথোপকথন শুরু হয়েছে। কী নিয়ে কথা বলতে চাও?'}]);setChatError('');}
  return <div className="chatpage">
    <div className="chathead"><div className="chatavatar"><Bot size={20}/></div><div><b>ZARVON AI</b><small><span/> ZARVON assistant · creative & productivity tools</small></div><button className="chatnew" onClick={newChat} disabled={busy}>New chat</button></div>
    <div className="chatmessages">{messages.map((m,i)=><div className={'chatrow '+m.role} key={i}><div className="msgavatar">{m.role==='assistant'?<Sparkles size={15}/>:<span>Y</span>}</div><div className="msgbody"><b>{m.role==='assistant'?'ZARVON AI':'You'}</b><p>{m.text}</p></div></div>)}{busy&&<div className="chatrow assistant"><div className="msgavatar"><Sparkles size={15}/></div><div className="msgbody"><b>ZARVON AI</b><p>ভাবছি…</p></div></div>}{messages.length===1&&!busy&&<div className="chatideas"><span>TRY ASKING</span>{['আমাকে ৫টি creative idea দাও','একটি realistic 3D bus-এর prompt বানাও','একটি ১ মিনিটের ভিডিওর storyboard দাও','তুমি কী কী করতে পারো?'].map(x=><button key={x} onClick={()=>send(x)}><Lightbulb size={14}/>{x}</button>)}</div>}</div>
    <div className="chatcomposer"><div className="chatcomposebox"><div className="chatpluswrap"><button className={'chatplus '+(menu?'selected':'')} aria-label="Open create tools" onClick={()=>setMenu(v=>!v)}><Plus size={20}/></button>{menu&&<><button className="menudismiss" aria-label="Close menu" onClick={()=>setMenu(false)}/><div className="createmenu"><b>Create & tools</b>{createActions.map(([label,path,Icon,desc])=><button key={path} onClick={()=>{setMenu(false);navigate(path);}}><span><Icon size={17}/></span><div>{label}<small>{desc}</small></div><ArrowRight size={14}/></button>)}</div></>}</div><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}}} placeholder="Message ZARVON AI..." rows={1} disabled={busy}/><button className="chatsend" onClick={()=>send()} disabled={!input.trim()||busy} aria-label="Send message"><Send size={17}/></button></div><small>{chatError?'Check your AI provider configuration if this keeps happening.':'ZARVON uses its configured AI service for conversational replies. Built-in utilities can work locally. Never share passwords or private keys.'}</small></div>
  </div>;
}
function AuthGate(){
  const [checking,setChecking]=useState(true);
  const [session,setSession]=useState(null);
  const [mode,setMode]=useState('signin');
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{let active=true;supabase.auth.getSession().then(({data,error})=>{if(!active)return;if(error)setError(error.message);setSession(data.session);setChecking(false);});const{data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{if(active){setSession(next);setChecking(false);}});return()=>{active=false;subscription.unsubscribe();};},[]);
  async function submit(event){event.preventDefault();setBusy(true);setError('');setNotice('');try{if(mode==='signup'){const{data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{display_name:name.trim()}}});if(error)throw error;if(data.session){setSession(data.session);}else{setNotice('Account created. Check your email to confirm the address, then sign in.');setMode('signin');}}else{const{data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;setSession(data.session);}}catch(err){setError(err.message||'Authentication failed.');}finally{setBusy(false);}}
  async function logout(){setBusy(true);const{error}=await supabase.auth.signOut();if(error)setError(error.message);setSession(null);setBusy(false);}
  async function rename(){const current=session?.user?.user_metadata?.display_name||'';const next=window.prompt('Enter your display name:',current);if(next===null||!next.trim())return;const{data,error}=await supabase.auth.updateUser({data:{display_name:next.trim().slice(0,50)}});if(error)setError(error.message);else setSession(s=>s?{...s,user:data.user}:s);}
  if(checking)return <div className="authscreen"><div className="authcard"><div className="brandicon"><Sparkles/></div><h1>ZARVON <em>AI</em></h1><p>Preparing your workspace…</p></div></div>;
  if(session?.user)return <WorkspaceApp user={session.user} accessToken={session.access_token} onLogout={logout} onRename={rename}/>;
  return <div className="authscreen"><form className="authcard" onSubmit={submit}><div className="brandicon"><Sparkles/></div><label>{mode==='signup'?'CREATE YOUR ACCOUNT':'WELCOME BACK'}</label><h1>ZARVON <em>AI</em></h1><p>{mode==='signup'?'Create an account to use ZARVON on your devices.':'Sign in to continue to your ZARVON workspace.'}</p>{mode==='signup'&&<input type="text" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" autoComplete="name" minLength={2} maxLength={50} required/>}<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" autoComplete="email" required/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password (at least 6 characters)" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={6} required/><button type="submit" className="primary wide" disabled={busy||!email.trim()||password.length<6||(mode==='signup'&&name.trim().length<2)}>{busy?'Please wait…':mode==='signup'?'Create account':'Sign in'} <ArrowRight size={15}/></button>{error&&<div className="notice autherror">{error}</div>}{notice&&<div className="notice">{notice}</div>}<button type="button" className="admin-toggle" onClick={()=>{setMode(mode==='signup'?'signin':'signup');setError('');setNotice('');}}>{mode==='signup'?'Already have an account? Sign in':'New to ZARVON? Create an account'}</button><small>Your account is secured by Supabase authentication. Never share your password or verification codes.</small></form></div>;
}
export default function App(){return <AuthGate/>;}
