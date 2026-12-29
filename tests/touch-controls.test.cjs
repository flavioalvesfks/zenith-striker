/* Run: node --test tests/touch-controls.test.cjs
   Browser APIs are simulated; no real scores are sent. */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto').webcrypto;
const root = path.join(__dirname,'..');
const touchCode = fs.readFileSync(path.join(root,'js/touch-controls.js'),'utf8');
const gameCode = fs.readFileSync(path.join(root,'js/game.js'),'utf8');
function setup({touch=true,online=true,savedSettings} = {}) {
    const nodes = new Map(), timers = new Map(), rafs = new Map(), api = [];
    const storage = new Map([['zenithPlayer',JSON.stringify({nickname:'TESTE',server_nickname:'TESTE',player_id:'test',player_secret:'test'})]]);
    if (savedSettings !== undefined) storage.set('zenithTouchSettings', savedSettings);
    const ctx = new Proxy({}, {get: (a,k) => a[k] || (()=>{}), set:(a,k,v)=>(a[k]=v,true)});
    let nextId = 0, focused=null;
    function element(id) {
        if (nodes.has(id)) return nodes.get(id);
        const classes = new Set(['profile-screen','game-over-screen','modal-ranking','modal-instructions','modal-settings','champion-display'].includes(id)?['hidden']:[]);
        const handlers = {}, attrs={}, captures=new Set();
        const el = {
            id, style:{}, dataset:{view:'menu'}, children:[], textContent:'',value:'', disabled:false,
            classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:(k,v)=>v===undefined?(classes.has(k)?(classes.delete(k),false):(classes.add(k),true)):(v?(classes.add(k),true):(classes.delete(k),false))},
            addEventListener:(k,cb)=>(handlers[k]??=[]).push(cb),
            emit:(k,e={})=>{e={preventDefault(){},stopPropagation(){},target:el,...e};for(const fn of handlers[k]??[])fn(e)},
            setAttribute:(k,v)=>attrs[k]=v,getAttribute:k=>attrs[k],
            setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),
            getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),
            getContext:()=>ctx,focus:()=>{focused=el},appendChild:n=>el.children.push(n),append:(...n)=>el.children.push(...n),replaceChildren:()=>{el.children=[]},
            querySelector:()=>element(id+'-close'),querySelectorAll:()=>[element(id+'-close')]
        };
        nodes.set(id, el);return el;
    }
    const win=element('window');win.matchMedia=()=>({matches:touch,addEventListener(){}});win.scrollTo=()=>{};win.confirm=()=>true;
    const doc=element('document');doc.getElementById=element;doc.createElement=()=>element(Symbol());doc.body=element('body');Object.defineProperty(doc,'activeElement',{get:()=>focused});
    const scope={console,window:win,document:doc,navigator:{maxTouchPoints:touch?5:0,onLine:online},Image:class{},Audio:class{play(){return Promise.resolve()}pause(){}},crypto,AbortController,
      localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
      setTimeout:(cb,ms)=>{let id=++nextId;timers.set(id,{cb,ms});return id},clearTimeout:id=>timers.delete(id),
      requestAnimationFrame:cb=>{let id=++nextId;rafs.set(id,cb);return id},cancelAnimationFrame:id=>rafs.delete(id),
      fetch:async(_,opts)=>{const body=JSON.parse(opts.body);api.push(body);return {ok:true,status:200,json:async()=>body.action==='leaderboard'?{leaderboard:[{nickname:'TESTE',kills:3,distance:10}]}:body.action==='submit_score'?{saved:true}:{nickname:body.nickname,player_id:'test',player_secret:'test'}}}
    };
    const sandbox=vm.createContext(scope);
    vm.runInContext(touchCode, sandbox);vm.runInContext(gameCode,sandbox);
    const run=expr=>vm.runInContext(expr,sandbox);
    const tick=(time)=>{const current=[...rafs.entries()];rafs.clear();for (const [,cb] of current) cb(time)};
    const pointer=(id,x=50,y=50)=>({pointerId:id,pointerType:'touch',button:0,clientX:x,clientY:y});
    return {scope,element,run,tick,rafs,timers,pointer,storage,api};
}
const flush=()=>new Promise(r=>setImmediate(r));

test('touch and keyboard layouts detect input type and preserve initial menu', async()=>{
    const a=setup();await flush();
    assert(a.element('body').classList.contains('touch-device'));
    assert(a.element('body').classList.contains('responsive-layout'));
    assert.equal(a.element('body').dataset.view,'menu');
    assert.equal(a.element('champ-name').textContent,'TESTE');
    const b=setup({touch:false});await flush();
    assert(!b.element('body').classList.contains('touch-device'));
});

test('two independently captured pointers move and shoot together; release one preserves the other', async()=>{
    const a=setup();await flush();
    a.run('startGame(); gameInstance.spawn=()=>{}; gameInstance.checkCollisions=()=>{};');
    const j=a.element('virtual-joystick'),f=a.element('fire-button');
    j.emit('pointerdown',a.pointer(11,100,100));
    f.emit('pointerdown',a.pointer(22));
    assert.equal(a.run('gameInstance.touch.movePointer'),11);
    assert.equal(a.run('gameInstance.touch.firePointer'),22);
    assert(Math.abs(a.run('Math.hypot(gameInstance.touch.x,gameInstance.touch.y)')-1)<1e-8);
    const x=a.run('gameInstance.player.x'),y=a.run('gameInstance.player.y');
    a.tick(0);a.tick(1000/60);
    assert(a.run('gameInstance.player.x')>x);
    assert(a.run('gameInstance.player.y')>y);
    assert(Math.hypot(a.run('gameInstance.player.x')-x,a.run('gameInstance.player.y')-y)<=6.0001);
    assert.equal(a.run('gameInstance.bullets.length'),1);
    j.emit('pointerup',a.pointer(11));
    assert.equal(a.run('gameInstance.touch.x'),0);
    assert.equal(a.run('gameInstance.touch.firing'),true);
    f.emit('pointercancel',a.pointer(22));
    assert.equal(a.run('gameInstance.touch.firing'),false);
    assert.equal(f.getAttribute('aria-pressed'),'false');
});

test('dead zone, bounded analog input, release outside, stale pointers and keyboard priority',async()=>{
    const a=setup();await flush();a.run('startGame(); gameInstance.spawn=()=>{}; gameInstance.checkCollisions=()=>{};');
    const j=a.element('virtual-joystick');j.emit('pointerdown',a.pointer(5));
    assert.equal(a.run('gameInstance.touch.x'),0);j.emit('pointermove',a.pointer(8,100,50));
    assert.equal(a.run('gameInstance.touch.x'),0);
    j.emit('pointermove',a.pointer(5,1000,50));assert.equal(a.run('gameInstance.touch.x'),1);
    a.run("gameInstance.keys['a']=true");
    const x=a.run('gameInstance.player.x');a.tick(0);a.tick(1000/60);
    assert.equal(a.run('gameInstance.player.x'),x-6);
    a.element('window').emit('pointerup',a.pointer(5,1000,50));assert.equal(a.run('gameInstance.touch.x'),0);
});

test('pause, blur and menu abandonment clear both inputs and do not mint extra animation loops', async()=>{
    const a=setup();await flush();a.run('startGame()');
    a.element('virtual-joystick').emit('pointerdown',a.pointer(1,80,50));
    a.element('fire-button').emit('pointerdown',a.pointer(2));
    a.run('togglePause()');assert.equal(a.run('gameInstance.isPaused'),true);
    assert.equal(a.run('gameInstance.touch.firing'),false);assert.equal(a.run('gameInstance.touch.x'),0);
    assert.equal(a.rafs.size,0);
    a.run('togglePause(); gameInstance.startLoop(); gameInstance.startLoop();');
    assert.equal(a.rafs.size,1);
    a.element('window').emit('blur');assert.equal(a.run('gameInstance.isPaused'),true);assert.equal(a.rafs.size,0);
    a.scope.window.confirm=()=>false;a.run('returnToMenu()');assert.equal(a.scope.document.body.dataset.view,'playing');
    a.scope.window.confirm=()=>true;a.run('returnToMenu()');assert.equal(a.scope.document.body.dataset.view,'menu');assert.equal(a.rafs.size,0);
    await flush();assert.equal(a.api.filter(x=>x.action==='submit_score').length,0);
});

test('30, 60 and 120 Hz have the same game-time progression and firing cadence',async()=>{
    async function simulate(hz) {
        const a=setup();await flush();
        a.run('startGame(); gameInstance.spawn=()=>{}; gameInstance.checkCollisions=()=>{}; gameInstance.sound.play=()=>{};');
        a.element('fire-button').emit('pointerdown',a.pointer(42));
        let shots=0;
        a.run('gameInstance.sound.play = () => { globalThis.shots=(globalThis.shots||0)+1; }');
        for(let i=0;i<=hz*3;i++)a.tick(i*1000/hz);
        shots=a.run('globalThis.shots');
        return {distance:a.run('gameInstance.distance'),speed:a.run('gameInstance.gameSpeed'),shots};
    }
    const a=await simulate(30),b=await simulate(60),c=await simulate(120);
    assert.deepEqual(a,b);assert.deepEqual(b,c);assert(a.distance>180);assert(a.shots>0);
});

test('game over saves one result with existing ranking keys and synchronizes pending score',async()=>{
    const a=setup();await flush();
    a.run('startGame();gameInstance.kills=7;gameInstance.distance=699.3;gameInstance.gameOver();gameInstance.gameOver();');
    assert.equal(a.rafs.size,0);
    const end=[...a.timers.values()].find(t=>t.ms===1500);
    assert(end);end.cb();await flush();await flush();
    assert.equal(a.scope.document.body.dataset.view,'gameover');
    assert.equal(JSON.parse(a.storage.get('zenithV2Scores'))[0].kills,7);
    assert.equal(a.api.filter(x=>x.action==='submit_score').length,1);
    assert.equal(JSON.parse(a.storage.get('zenithPendingScores')).length,0);
    a.run('recordRun(gameInstance)');await flush();assert.equal(a.api.filter(x=>x.action==='submit_score').length,1);
});

test('offline game over saves a pending score and retry on reconnect',async()=>{
    const a=setup({online:false});await flush();
    a.run('startGame(); gameInstance.distance=75; gameInstance.kills=1;gameInstance.gameOver()');
    [...a.timers.values()].find(t=>t.ms===1500).cb();
    assert.equal(JSON.parse(a.storage.get('zenithPendingScores')).length,1);
    assert.match(a.element('record-status').textContent,/LOCALMENTE/);
    a.scope.navigator.onLine=true;a.element('window').emit('online');await flush();await flush();
    assert.equal(JSON.parse(a.storage.get('zenithPendingScores')).length,0);
});

test('HTML contains unique IDs for controls and existing ranking hooks',()=>{
    const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
    assert.equal(ids.length,new Set(ids).size);
    for(const id of ['gameCanvas','virtual-joystick','joystick-knob','fire-button','game-over-screen','ranking-list','current-player','profile-screen','ranking-indicator','modal-instructions','modal-settings','control-side','control-size','control-sensitivity','touch-settings-form']) assert(ids.includes(id),id);
    assert(html.indexOf('js/touch-controls.js')<html.indexOf('js/game.js'));
    assert.match(html,/width="580" height="650"/);
});


test('settings default, validate, persist, reload, cancel and restore', async()=>{
    const a=setup();await flush();
    const body=a.element('body'), side=a.element('control-side'), size=a.element('control-size'), sensitivity=a.element('control-sensitivity');
    assert.equal(body.dataset.controlSide,'left');
    assert.equal(body.dataset.controlSize,'normal');
    a.run('toggleSettings(true)');
    side.value='right';size.value='large';sensitivity.value='high';
    a.element('touch-settings-form').emit('submit');
    assert.equal(body.dataset.controlSide,'right');
    assert.equal(body.dataset.controlSize,'large');
    assert.equal(a.run('gameInstance.touch.sensitivity'),1.3);
    assert.equal(a.element('modal-settings').classList.contains('hidden'),true);
    const saved=a.storage.get('zenithTouchSettings');
    assert.deepEqual(JSON.parse(saved),{side:'right',size:'large',sensitivity:'high'});
    const b=setup({savedSettings:saved});await flush();
    assert.equal(b.element('body').dataset.controlSide,'right');
    assert.equal(b.run('gameInstance.touch.sensitivity'),1.3);
    b.run('toggleSettings(true);resetTouchSettings();toggleSettings(false)');
    assert.equal(b.element('body').dataset.controlSide,'right');
    b.run('toggleSettings(true);resetTouchSettings();saveTouchSettings()');
    assert.equal(b.element('body').dataset.controlSide,'left');
    assert.equal(b.run('gameInstance.touch.sensitivity'),1);
    const c=setup({savedSettings:'{malformed'});await flush();
    assert.equal(c.element('body').dataset.controlSide,'left');
    const d=setup({savedSettings:'{"side":"bad","size":"huge","sensitivity":99}'});await flush();
    assert.equal(d.element('body').dataset.controlSize,'normal');
    assert.equal(d.run('gameInstance.touch.sensitivity'),1);
});

test('sensitivity changes travel response but never increases max movement',async()=>{
    const values=[];
    for (const sensitivity of ['low','normal','high']) {
        const a=setup({savedSettings:JSON.stringify({sensitivity})});await flush();
        a.run('startGame()');
        const j=a.element('virtual-joystick');j.emit('pointerdown',a.pointer(5,70,50));
        values.push(a.run('gameInstance.touch.x'));
        j.emit('pointermove',a.pointer(5,1000,1000));
        assert(Math.abs(a.run('Math.hypot(gameInstance.touch.x,gameInstance.touch.y)')-1)<1e-8);
        a.run('toggleSettings(true)');
        assert(a.element('modal-settings').classList.contains('hidden'));
        a.run('applyTouchSettings({side:"right",size:"large",sensitivity:"normal"})');
        assert.equal(a.run('gameInstance.touch.movePointer'),null);
    }
    assert(values[0]<values[1] && values[1]<values[2]);
});
