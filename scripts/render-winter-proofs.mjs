import { chromium } from "playwright-core";
import { mkdir, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { shop } from "../src/modules/wallet/config.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root,"outputs/冬日新道具与Binky验收");
await mkdir(output,{recursive:true});
const temp = await mkdtemp(path.join(tmpdir(),"futari-binky-"));
const browser = await chromium.launch({channel:process.env.PROOF_BROWSER || "chrome",headless:true});
try {
  const page = await browser.newPage({viewport:{width:1200,height:760},deviceScaleFactor:1});
  const errors = [];
  page.on("pageerror",e => errors.push(String(e)));
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://proof.local") return route.abort();
    if (url.pathname === "/") return route.fulfill({contentType:"text/html",body:'<meta charset="utf-8"><style>*{margin:0}canvas{display:block}</style><canvas id="room" style="width:1200px;height:760px"></canvas>'});
    let asset = url.pathname.slice("/app/rabbit/".length);
    if (!asset.endsWith(".webp") && !asset.endsWith(".client.js")) {
      if (["action-layout.js","layout.js"].includes(asset)) asset = "art/"+asset;
      asset = asset.replace(/\.js$/,".client.js");
    }
    await route.fulfill({body:await readFile(path.join(root,"src/modules/rabbit",asset)),
      contentType:asset.endsWith(".webp")?"image/webp":"text/javascript"});
  });
  await page.goto("http://proof.local/");
  await page.exposeFunction("savePrint",async (name,data) => {
    const dir = name.startsWith("frame-") ? temp : output;
    await writeFile(path.join(dir,name),Buffer.from(data.split(",")[1],"base64"));
  });
  await page.evaluate(async (shop) => {
    const base = "/app/rabbit/";
    const [{Puppet},{RabbitLife},{createPaper},{createScene,shadow},stationery,{default:layout},{default:actions}] =
      await Promise.all(["motion.js","movement.js","packs.js","scene.js","stationery.js","layout.js","action-layout.js"].map(s=>import(base+s)));
    const [atlas,limbs,wardrobe,accessories,icons] = await Promise.all(
      ["caramel","actions","wardrobe-actions","accessories","stationery"].map(async name=>{
        const im = new Image(); im.src=base+"art/"+name+".webp"; await im.decode(); return im;
      }));
    await stationery.loadGoods().decode();
    const rig = new Puppet(atlas,layout,{...actions,image:limbs,extensionImage:wardrobe,accessoriesImage:accessories});
    const life = new RabbitLife(createPaper());
    function paper(w,h) {
      const canvas = document.createElement("canvas"); canvas.width=w; canvas.height=h;
      const c=canvas.getContext("2d"); c.fillStyle="#f8f3e7"; c.fillRect(0,0,w,h); return c;
    }
    function label(c,s,x,y,px=22,center=false) {
      c.fillStyle="#514737";c.textAlign=center?"center":"left";
      c.font=px+'px "Microsoft YaHei", sans-serif';c.fillText(s,x,y);
    }
    const save=(name,c)=>window.savePrint(name,c.canvas.toDataURL());
    function rabbit(c,x,y,size,worn,face="front",key="idle",age=0) {
      life.stay(); life.face={view:face,dir:-1};
      if (key !== "idle") {life.finishTurn(key);life.state.age=age;}
      life.clock=age;life.breathPhase=age*2.1;
      const p=life.pose(); rig.dress(worn);shadow(c,x,y,size,p);
      rig.draw(c,x,y,size,life.face,p,p.turn);
      return p;
    }
    const ids=["xmastree","giftbox","rockinghorse","openbook","gingerbread","collar","scarf","headapple","kiwitag","glasses","clover"];
    const g=paper(1440,1100);
    label(g,"冬日小铺",47,69,42);
    ids.forEach((id,i)=>{
      const x=180+i%4*360,y=227+Math.floor(i/4)*331;
      stationery.paintIcon(g,icons,id,x,y,254);label(g,shop[id].name,x,y+158,24,true);
    });
    await save("goods-new.png",g);
    const sets=[
      ["朋克铆钉颈饰",["collar"]],["红白格纹围巾 · 小红苹果",["scarf","headapple"]],
      ["黄金奇异果贴纸",["kiwitag"]],["酒红框大眼镜 · 绘本",["glasses"],"book"],
      ["幸运四叶草 · 绘本",["clover"],"book"],["兔耳连帽绒衣 · 大眼镜",["bunnyhoodie","glasses"]],
      ["正面",["glasses","scarf","headapple"]],["侧面",["glasses","scarf","headapple"],"side"],
      ["背面",["glasses","scarf","headapple"],"back"]
    ];
    const w=paper(1350,1450);label(w,"焦糖兔的冬日衣橱",45,67,40);
    sets.forEach(([title,items,view],i)=>{
      const x=225+(i%3)*450,y=368+Math.floor(i/3)*466;
      if(view==="book") stationery.paintIcon(w,icons,"openbook",x,y+10,195);
      rabbit(w,x,y,260,items,view==="side"||view==="back"?view:"front",view==="book"?"read":"idle",.7);
      label(w,title,x,y+104,22,true);
    });
    await save("wearables-showcase.png",w);
    const b=paper(1680,675);label(b,"开心扭身跳",45,60,38);
    const times=[0,.15,.31,.48,.67,.87,1.02,1.24];
    for(let row=0;row<2;row++) for(let i=0;i<times.length;i++) {
      const x=107+209*i,y=311+287*row;
      rabbit(b,x,y,166,row?["scarf","headapple","glasses"]:[],"side","binky",times[i]);
      label(b,times[i].toFixed(2)+" s",x,y+42,18,true);
    }
    await save("binky-frames.png",b);
    for(let i=0;i<50;i++) {
      const c=paper(750,445), t=i*.025;
      rabbit(c,190,356,217,[],"side","binky",t);
      rabbit(c,553,356,217,["scarf","headapple","glasses"],"side","binky",t);
      await save("frame-"+String(i).padStart(3,"0")+".png",c);
    }
    // Advance the production scene's requestAnimationFrame loop at fixed virtual times.
    const callbacks=new Map();let serial=0,time=0;
    window.requestAnimationFrame=fn=>{callbacks.set(++serial,fn);return serial};
    window.cancelAnimationFrame=id=>callbacks.delete(id);
    function step() {time+=1000/60;const pending=[...callbacks.values()];callbacks.clear();pending.forEach(fn=>fn(time));}
    const canvas=document.querySelector("#room"), controller=new AbortController();
    const engine=await createScene(canvas,controller.signal,()=>{});
    const items=["xmastree","giftbox","rockinghorse","openbook","scarf","headapple"];
    for(const [pack,light,file] of [["paper","day","christmas-paper-day.png"],["snow","night","christmas-snow-night.png"]]) {
      await engine.setPack(pack);engine.decorate(items,light,false,70,shop);engine.act("openbook");
      for(let i=0;canvas.dataset.action!=="read" && i<1400;i++) step();
      if(canvas.dataset.action!=="read") throw Error("Book trip did not reach its reading pose");
      for(let i=0;i<15;i++)step();
      await window.savePrint(file,canvas.toDataURL());
    }
    await engine.setPack("paper");
    engine.decorate(["rockinghorse"],"day",false,70,shop);
    engine.decorate([],"day",false,70,shop);
    engine.decorate(["rockinghorse"],"day",false,70,shop);
    for(let i=0;canvas.dataset.action!=="chin" && i<1400;i++)step();
    if(canvas.dataset.action!=="chin")throw Error("First placement did not lead to chin");
    const chin=paper(1500,760);label(chin,"蹭下巴",45,59,38);
    let elapsed=0;
    for(const [i,at] of [0,.22,.54,.79,1.05,1.49].entries()) {
      while(elapsed+1/60<=at){step();elapsed+=1/60;}
      const x=i%3*500,y=77+Math.floor(i/3)*337;
      // Frame the same ground contact throughout the two rubs.
      chin.drawImage(canvas,490,160,700,423,x,y,500,302);
      label(chin,at.toFixed(2)+" s",x+22,y+312,18);
    }
    await save("chin-frames.png",chin);
    controller.abort();
  }, shop);
  if(errors.length) throw Error(errors.join("\n"));
  execFileSync(process.env.PYTHON || "python",["-c",
    "from PIL import Image\nimport sys,pathlib\nframes=[Image.open(p).convert('RGB') for p in sorted(pathlib.Path(sys.argv[1]).glob('frame-*.png'))]\nframes[0].save(sys.argv[2],save_all=True,append_images=frames[1:],duration=25,loop=0,lossless=True,method=4)",temp,path.join(output,"binky-实速.webp")],{stdio:"inherit"});
} finally {
  await browser.close(); await rm(temp,{recursive:true,force:true});
}
