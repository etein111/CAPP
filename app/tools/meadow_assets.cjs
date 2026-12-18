// Build phone delivery atlases from the original artwork. Run with Node + Playwright Chromium.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..');
const sheets = [ // output, source, columns, pixels per cell
  ['animals','meadow-animals',4,224], ['goods','meadow-goods',5,160],
  ['details','meadow-details',4,200], ['models','meadow-models',4,288],
  ['relay','relay',4,192], ['town-facades','town-facades',3,288],
  ['home',null,1,240]
];
(async()=>{
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const [name,src,n,size] of sheets) {
      const source = src ? `../design/meadow/${src}.png` : 'market-art/rank3.webp';
      const bytes = fs.readFileSync(path.resolve(app,source)).toString('base64');
      const data = await page.evaluate(async ({bytes,n,size,home})=>{
        const image = new Image();
        image.src = `data:image/${home?'webp':'png'};base64,${bytes}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = n*size;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        // The courtyard uses only the last cell in the 5x5 market sheet.
        if (home) {
          const w = image.width/5;
          ctx.drawImage(image,4*w,4*w,w,w,0,0,size,size);
        } else ctx.drawImage(image,0,0,canvas.width,canvas.height);
        return canvas.toDataURL('image/webp',.87).split(',')[1];
      }, {bytes,n,size,home:!src});
      const out = Buffer.from(data,'base64');
      if (out.toString('ascii',8,12)!=='WEBP') throw Error(name);
      fs.writeFileSync(path.join(app,`light/meadow-${name}.webp`),out);
      console.log(name,n*size,out.length);
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
