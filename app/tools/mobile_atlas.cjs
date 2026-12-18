// Build browser delivery copies with the same Canvas sampler as the game.
// Run with Node + Playwright Chromium. The original artwork stays in design/.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const app=path.resolve(__dirname,'..');

async function build(){
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    async function encode(src,dest,options={}){
      const bytes=fs.readFileSync(path.resolve(app,src)).toString('base64');
      const data=await page.evaluate(async ({bytes,options})=>{
        const image=new Image();
        image.src='data:image/'+options.type+';base64,'+bytes;await image.decode();
        const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
        c.width=options.width||image.width;c.height=options.height||image.height;
        ctx.imageSmoothingQuality='high';
        const parts=options.parts||[[0,0,image.width,image.height]];
        for(const [i,rect] of parts.entries()){
          ctx.drawImage(image,...rect,i*c.width/parts.length,0,c.width/parts.length,c.height);
        }
        if(options.alpha){
          // Bake the old Meadow.cell alpha cutoff once instead of reading
          // pixels from the GPU every time a phone first encounters a sprite.
          const pixels=ctx.getImageData(0,0,c.width,c.height),data=pixels.data;
          for(let i=3;i<data.length;i+=4)if(data[i]<options.alpha)data[i]=0;
          ctx.putImageData(pixels,0,0);
        }
        return c.toDataURL('image/webp',.88).split(',')[1];
      },{bytes,options:{...options,type:src.endsWith('.png')?'png':'webp'}});
      fs.writeFileSync(path.join(app,'light',dest+'.webp'),Buffer.from(data,'base64'));
    }
    for(const name of ['goods','animals','models','details','outdoors','workshops']){
      const alpha=name==='goods'?235:['workshops','outdoors'].includes(name)?0:48;
      await encode(`../design/meadow/meadow-${name}.png`,'meadow-'+name,{alpha});
    }
    await encode('light/rank3.webp','tile-world',{parts:[[720,720,180,180]],width:180,height:180});
    await encode('light/paw-ages.webp','tile-pets',{parts:[[30,97,245,173],[32,661,226,161]],width:288,height:102});
  }finally{await browser.close();}
}
build().catch(e=>{console.error(e);process.exitCode=1});
