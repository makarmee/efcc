const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {setTimeout: delay} = require("node:timers/promises");
async function connect(port) {
  let tab;
  for (let i=0; i<100 && !tab; i++) {
    const list = await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json()).catch(()=>[]);
    tab = list.find(t=>t.type==="page");
    if (!tab) await delay(125);
  }
  if (!tab) throw Error("No Edge target");
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let id=0;
  const pending=new Map(), events={};
  ws.onmessage=({data})=>{
    const m=JSON.parse(data);
    if (!m.id) { events[m.method]?.(m.params); return; }
    const {resolve,reject}=pending.get(m.id);
    pending.delete(m.id);
    if (m.error) reject(Error(JSON.stringify(m.error)));
    else resolve(m.result);
  };
  function send(method,params={}) {
    return new Promise((resolve,reject)=>{
      pending.set(++id,{resolve,reject});
      ws.send(JSON.stringify({id,method,params}));
    });
  }
  async function evalInBrowser(fn,...args) {
    const r=await send("Runtime.evaluate",{expression:`(${fn})(...${JSON.stringify(args)})`,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  async function waitFor(fn,...args) {
    for(let i=0;i<120;i++){ const value=await evalInBrowser(fn,...args); if(value) return value; await delay(125); }
    throw Error(`Timed out: ${fn}`);
  }
  return {ws,send,eval:evalInBrowser,waitFor,events};
}

const output = path.resolve(process.env.EFCC_QA_OUTPUT ?? "build/phase-13.3");
const origin = process.env.EFCC_QA_URL ?? "http://localhost:3000/editor";
const groups = {epic:[5,4],"big-time":[11,4],"show-time":[5,3],highlight:[7,2]};
const portrait = path.resolve("tests/fixtures/sample-portrait.png");

async function main() {
  fs.mkdirSync(output,{recursive:true});
  const c = await connect(Number(process.env.EFCC_QA_EDGE_PORT ?? 9313));
  const {send,eval:run,waitFor} = c;
  const errors = [];
  c.events["Runtime.exceptionThrown"] = ({exceptionDetails}) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
  const button = (name,scope="button") => run((name,scope) => {
    const element = [...document.querySelectorAll(scope)].find(item => item.getClientRects().length
      && (item.getAttribute("aria-label") || item.textContent.trim()) === name);
    if (!element || element.disabled) throw Error("Missing button " + name);
    element.click();
  },name,scope);
  const resize = (width,height,mobile,deviceScaleFactor=1) => send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor,mobile});
  async function moveRadioRight(value) {
    await run(value => document.querySelector(`[data-card-configuration] input[value="${value}"]`).focus(),value);
    const key = {key:"ArrowRight",code:"ArrowRight",windowsVirtualKeyCode:39};
    await send("Input.dispatchKeyEvent",{...key,type:"keyDown"});
    await send("Input.dispatchKeyEvent",{...key,type:"keyUp"});
  }
  async function accessibleRadio(value) {
    const {root} = await send("DOM.getDocument",{depth:0});
    const {nodeId} = await send("DOM.querySelector",{nodeId:root.nodeId,selector:`[data-card-configuration] input[value="${value}"]`});
    const {nodes} = await send("Accessibility.getPartialAXTree",{nodeId});
    const radio = nodes.find(node => node.role?.value === "radio");
    assert.equal(radio?.properties.find(prop => prop.name === "checked")?.value.value,"true");
    assert.equal(await run(() => document.activeElement.value),value);
    return radio;
  }
  const ready = () => waitFor(() => Boolean(document.querySelector("[data-card-configuration]")
    && document.querySelector("main")?.getAttribute("aria-busy")==="false"));
  const go = async (url) => {
    await send("Page.navigate",{url});
    await ready();
  };
  const selectType = type => run(type => document.querySelector(`[data-card-configuration] input[value="${type}"]`).click(),type);
  const selectTemplate = template => run(template => document.querySelector(`[data-card-configuration] input[value="${template}"]`).click(),template);
  const current = () => run(() => window.efccQaStore.getState().project);
  const action = (name,...args) => run((name,args) => window.efccQaStore.getState().actions[name](...args),name,args);
  async function attachStore() {
    const attached = await run(() => {
      const main = document.querySelector("main");
      const key = Object.keys(main).find(k => k.startsWith("__reactFiber$"));
      for (let fiber=main[key]; fiber; fiber=fiber.return) {
        const value = fiber.memoizedProps?.value;
        if (value?.getProjectEpoch && value.selectors) window.efccQaStore=value;
        if (value?.uploadState && value?.getVersion) window.efccQaImages=value;
      }
      return Boolean(window.efccQaStore && window.efccQaImages);
    });
    assert.ok(attached);
  }
  async function inspectGallery(type) {
    const [templateCount,frameCount] = groups[type];
    const metrics = await waitFor((templateCount,frameCount) => {
      const config = document.querySelector("[data-card-configuration]");
      const [types,templates,frames] = [...config.querySelectorAll("fieldset")];
      const tiles = [...templates.querySelectorAll("input")];
      const frameTiles = [...frames.querySelectorAll("input")];
      if (tiles.length!==templateCount || frameTiles.length!==frameCount) return;
      const dimensions = tiles.map(tile => tile.closest("label").querySelector("img").parentElement.getBoundingClientRect());
      return {
        types:[...types.querySelectorAll("input")].map(radio=>radio.value),
        series:config.querySelectorAll("select").length,
        labels:tiles.map(tile => {
          const label=document.getElementById(tile.getAttribute("aria-labelledby"));
          return {name:label.textContent,captionWidth:label.getBoundingClientRect().width};
        }),
        selected:tiles.filter(tile=>tile.checked).length,
        fit:tiles.every(tile=>getComputedStyle(tile.closest("label").querySelector("img")).objectFit==="contain"),
        lazy:tiles.filter(tile=>tile.closest("label").querySelector("img").loading==="lazy").length,
        equal:dimensions.every(({width,height}) => width===dimensions[0].width && height===dimensions[0].height),
        columns: new Set(dimensions.map(({x})=>x)).size,
        frameHeading:frames.querySelector("legend").innerText,
        frames:frameTiles.map(tile => {
          const labels = [tile.getAttribute("aria-labelledby"),tile.getAttribute("aria-describedby")].filter(Boolean);
          const choice = tile.closest("label");
          const image = choice.querySelector("img");
          const slot = choice.querySelector(".asset-checkerboard").getBoundingClientRect();
          const bounds = choice.getBoundingClientRect();
          return {
            captions:labels.map(id => {
              const caption = document.getElementById(id);
              return {text:caption.textContent,width:caption.getBoundingClientRect().width};
            }),
            fit:getComputedStyle(image).objectFit,
            height:slot.height,
            inset:[bounds.width-slot.width,bounds.height-slot.height],
            checked:tile.checked,
            checkmark:Boolean(choice.querySelector("svg")),
          };
        }),
        overflow:document.documentElement.scrollWidth>innerWidth,
      };
    },templateCount,frameCount);
    assert.deepEqual(metrics.types,Object.keys(groups));
    assert.equal(metrics.series,0);
    assert.equal(metrics.selected,1);
    assert.ok(metrics.labels.every(({name,captionWidth})=>name && captionWidth<=1));
    assert.ok(metrics.fit && metrics.equal && metrics.columns>1 && !metrics.overflow);
    assert.equal(metrics.lazy,templateCount-1);
    assert.equal(metrics.frameHeading,"Compatible frames");
    assert.equal(metrics.frames.filter(frame => frame.checked).length,1);
    for (const frame of metrics.frames) {
      assert.equal(frame.captions.length,2);
      assert.ok(frame.captions.every(caption => caption.text && caption.width <= 1));
      assert.equal(frame.fit,"contain");
      assert.equal(frame.height,112);
      assert.deepEqual(frame.inset,[14,14]);
      assert.equal(frame.checkmark,frame.checked);
    }
    return {type,templateCount,frameCount,columns:metrics.columns,frameThumbnailHeight:metrics.frames[0].height};
  }
  async function exportPng(type,scale) {
    const label = type+"-"+scale+"x";
    const name = label+".png";
    const destination = path.join(output,"exports-"+process.pid);
    fs.mkdirSync(destination,{recursive:true});
    await send("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:destination});
    await button("Export","header button");
    await waitFor(() => Boolean(document.querySelector("dialog[open] input[type=radio]")));
    await run((scale,name) => {
      const dialog=document.querySelector("dialog[open]");
      dialog.querySelector(`input[type=radio][value="${scale}"]`).click();
      const field=dialog.querySelector('input[type=text]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,name);
      field.dispatchEvent(new Event("input",{bubbles:true}));
    },scale,name);
    await button("Download PNG","dialog[open] button");
    await waitFor(()=>document.querySelector("dialog[open]")?.innerText.includes("Download requested"));
    const file=path.join(destination,name);
    for(let attempt=0;attempt<100 && !fs.existsSync(file);attempt++) await new Promise(resolve=>setTimeout(resolve,100));
    const bytes=fs.readFileSync(file);
    assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
    const metrics=await run(async (png,scale) => {
      const stage=window.Konva.stages.find(item=>item.findOne("#card-composition"));
      const image=await createImageBitmap(new Blob([Uint8Array.from(atob(png),ch=>ch.charCodeAt(0))],{type:"image/png"}));
      const canvas=document.createElement("canvas");
      canvas.width=image.width;
      canvas.height=image.height;
      const ctx=canvas.getContext("2d");
      ctx.drawImage(image,0,0);
      image.close();
      const layer=stage.findOne("#card-composition");
      const preview=layer.toCanvas({x:0,y:0,width:stage.width(),height:stage.height(),pixelRatio:scale});
      const digest=async (context,width,height)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",context.getImageData(0,0,width,height).data)))
        .map(byte=>byte.toString(16).padStart(2,"0")).join("");
      const width=canvas.width,height=canvas.height;
      return {
        width,height,expected:[stage.width()*scale,stage.height()*scale],
        exportHash:await digest(ctx,width,height),previewHash:await digest(preview.getContext("2d"),width,height),
      };
    },bytes.toString("base64"),scale);
    assert.deepEqual([metrics.width,metrics.height],metrics.expected);
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],metrics.expected);
    assert.equal(metrics.exportHash,metrics.previewHash,label);
    await button("Close","dialog[open] button");
    await waitFor(() => !document.querySelector("dialog[open]"));
    console.log(label,metrics.width,metrics.height,"pixel match");
    return {label,width:metrics.width,height:metrics.height,sha256:metrics.previewHash};
  }
  try {
    await send("Runtime.enable");
    await send("Page.addScriptToEvaluateOnNewDocument",{source:"localStorage.setItem('theme','light');"});
    await resize(1440,1200,false);
    await go(origin);
    await attachStore();
    const desktop=[],mobile=[];
    for(const type of Object.keys(groups)){
      await selectType(type);
      desktop.push(await inspectGallery(type));
    }
    await selectType("big-time");
    await moveRadioRight("supplied-big-time-art-2");
    const keyboard = (await current()).selection;
    assert.equal(keyboard.templateId,"supplied-big-time-art-3");
    assert.equal(keyboard.seriesId,"supplied-big-time-ballon-dor");
    assert.match((await accessibleRadio(keyboard.templateId)).name.value,/Big Time 3/);
    await moveRadioRight("epic-frame-single-blue");
    const keyboardFrame = (await current()).selection.frameId;
    assert.equal(keyboardFrame,"epic-frame-blue-blue");
    const frameRadio = await accessibleRadio(keyboardFrame);
    assert.equal(frameRadio.name.value,"Gold rim · Blue / Blue");
    assert.equal(frameRadio.description.value,"Two blue boosters");

    await resize(390,844,true);
    await waitFor(()=>Boolean(document.querySelector("[role=tablist]")));
    for(const type of Object.keys(groups)){
      await selectType(type);
      mobile.push(await inspectGallery(type));
    }
    // Use original-resolution artwork in the live canvas for the export pixel comparison.
    await resize(1440,1650,false,2);
    await waitFor(()=>Boolean(document.querySelector("aside details")));
    await selectType("epic");
    await run(()=>[...document.querySelectorAll("aside details")].find(d=>d.querySelector("summary").textContent.trim()==="Player Images").open=true);
    const documentNode=(await send("DOM.getDocument",{depth:0})).root.nodeId;
    const fileInput=(await send("DOM.querySelector",{nodeId:documentNode,selector:'aside input[type=file]'})).nodeId;
    assert.ok(fileInput);
    await send("DOM.setFileInputFiles",{nodeId:fileInput,files:[portrait]});
    await waitFor(()=>window.efccQaImages.uploadState().added===1);
    await action("setPlayerName","Phase 13.3");
    await action("setOverallRating",105);
    await action("setPlayerPosition","CF");
    assert.ok(await run(async()=>{const r=await fetch("/assets/clubs/local/club-england-arsenal-582ac4ca7e52fe78.svg");return r.ok;}));
    await run(()=>[...document.querySelectorAll("aside details")].find(d=>d.querySelector("summary").textContent.trim()==="Club / National Team").open=true);
    await button("Browse teams");
    await run(()=>{
      const field=document.querySelector("aside input[type=search]");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,"Arsenal");
      field.dispatchEvent(new Event("input",{bubbles:true}));
    });
    await waitFor(()=>[...document.querySelectorAll("aside [role=option]")].some(row=>row.textContent.includes("Arsenal") && row.textContent.includes("England")));
    await run(()=>[...document.querySelectorAll("aside [role=option]")].find(row=>row.textContent.includes("Arsenal") && row.textContent.includes("England")).click());

    const exports=[];
    const samples=[
      ["epic","supplied-epic-24","epic-frame-blue-orange"],
      ["highlight","supplied-highlight-1","highlight-frame-plain"],
      ["highlight-boosted","supplied-highlight-1","highlight-frame-single-blue"],
      ["show-time","supplied-show-time-25","show-time-frame-blue-yellow"],
      ["big-time","supplied-big-time-24","epic-frame-blue-blue"],
    ];
    for(const [label,template,frame] of samples){
      const type=label==="highlight-boosted"?"highlight":label;
      await selectType(type);
      await selectTemplate(template);
      assert.equal((await action("requestSelection",{kind:"frame",frameId:frame})).status, label==="highlight"?"noop":"applied");
      if(type==="big-time") await action("setCardDate","2026-06-23");
      const scene=await waitFor(expectsStars=>{
        const art=window.Konva?.stages.find(stage=>stage.findOne("#card-composition"));
        const frameImage=art?.findOne("#frame")?.image();
        const player=art?.findOne("#player-images");
        const mark=art?.findOne("#team-mark")?.image();
        const expected=window.efccQaStore.selectors.frame(window.efccQaStore.getState()).asset.path;
        if (!frameImage?.src.endsWith(expected) || !player?.getChildren().length || !mark?.src.includes("arsenal") ||
            Boolean(art.findOne("#stars")?.image())!==expectsStars ||
            ![...document.fonts].some(face=>face.status==="loaded"&&face.family === art.findOne("#rating")?.fontFamily().split(",")[0].trim())) return;
        return {frame:frameImage.src,crest:mark.src,hasSeparateStars:expectsStars};
      },label==="highlight");
      assert.match(scene.crest,/\/assets\/clubs\/local\/.*arsenal/i);
      for(const scale of [1,2,3]) exports.push(await exportPng(label,scale));
    }
    await action("selectNation","nation-fra");
    await waitFor(()=>window.Konva?.stages.some(stage=>stage.findOne("#team-mark")?.image()?.src.endsWith("/fr.svg")));
    const snapshot=await current();
    const legacy={...snapshot, selection:{cardType:"big-time",seriesId:"supplied-big-time-world-cup",
      templateId:"supplied-big-time-world-cup-26",frameId:"supplied-frame-blue-orange"},
      images:snapshot.images.map(image=>({...image,transform:{...image.transform,rotation:-12,flipped:true}})),
      typography:{rating:64,position:28,name:36,date:22}};
    await waitFor(()=>document.querySelector("[data-save-status]")?.dataset.saveStatus==="saved");
    await run(legacy=>new Promise((resolve,reject)=>{
      const req=indexedDB.open("efcc",1);
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        const tx=db.transaction("projects","readwrite");
        tx.objectStore("projects").put({id:"active",version:1,revision:101,commitId:"phase-13.2",savedAt:1,snapshot:legacy},"active");
        tx.oncomplete=()=>{db.close();resolve(true);};
        tx.onerror=()=>{db.close();reject(tx.error);};
      };
    }),legacy);
    await send("Page.reload");
    await ready();
    await attachStore();
    assert.deepEqual(await current(),legacy);
    await waitFor(()=>window.Konva?.stages.some(stage=>stage.findOne("#frame")?.image()?.src.endsWith("/frameblueorange.webp")
      && stage.findOne("#player-images")?.getChildren().length===1));
    await action("setPlayerName","Undo sample");
    await button("Undo","header button");
    assert.deepEqual(await current(),legacy);
    await button("Redo","header button");
    assert.equal((await current()).player.name,"Undo sample");
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(output,"browser-results.json"),JSON.stringify({
      browser:await run(()=>navigator.userAgent), desktop,mobile, keyboard, keyboardFrame, exports, savedProject:legacy,
      clubCrest:"Arsenal", nationalFlag:"France", undoRedo:true, exceptions:errors,
    },null,2)+"\n");
    console.log("Desktop and mobile galleries, keyboard and accessibility tree, crest and flag, saved version 1 project and Undo/Redo passed.");
  } finally {
    c.ws.close();
  }
}
module.exports = {connect};
if (require.main === module) main().catch(error=>{console.error(error);process.exitCode=1;});
