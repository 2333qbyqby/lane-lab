import { expect, test } from '@playwright/test';

test('summoner’s rift opens the full scene and offers landmark and source comparison', async ({page}) => {
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('./rift.html');
 await expect(page.locator('canvas[data-rift=three]')).toBeVisible();
 await expect(page.locator('#viewport')).toHaveAttribute('data-ready','true');
 await expect(page.locator('.pin:visible')).toHaveCount(5);
 await page.getByRole('button',{name:'切换正俯视'}).click();
 await expect(page.getByRole('button',{name:'切换正俯视'})).toHaveAttribute('aria-pressed','true');
 await page.getByLabel('跳转地标').selectOption('dragon');
 await expect(page.locator('#notice')).toContainText('龙');
 await page.getByRole('button',{name:'重置全图'}).click();
 await expect(page.locator('.pin:visible')).toHaveCount(5);
 await page.getByRole('button',{name:'切换冬季外观'}).click();
 await expect(page.getByRole('button',{name:'切换冬季外观'})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'切换官方小地图'}).click();
 await expect(page.locator('#original-view')).toBeVisible();
 await page.getByRole('button',{name:'录像与来源'}).click();
 await expect(page.getByRole('link',{name:/补丁日实战/})).toBeVisible();
 expect(errors).toEqual([]);
});

test('3D view keeps minimap navigation separate and plays or pauses the first wave',async({page})=>{
 await page.goto('./rift.html');
 await expect(page.locator('canvas[data-rift=three]')).toBeVisible();
 await expect(page.locator('#mini')).toBeVisible();
 await expect(page.locator('#mini-image')).toHaveAttribute('src',/^data:image/);
 await page.locator('#mini').click({position:{x:24,y:30}});
 await expect(page.locator('#notice')).toHaveText('地图导航');
 await page.getByRole('button',{name:'前往首波交战'}).click();
 await expect(page.locator('#notice')).toContainText('首波兵线');
 await page.getByLabel('兵线速度').selectOption('4');
 const output=page.locator('#wave-clock');
 const first=await output.textContent();
 await expect(output).not.toHaveText(first??'',{timeout:12000});
 await page.getByRole('button',{name:'暂停兵线'}).click();
 const paused=await output.textContent();
 await page.waitForTimeout(1300);
 await expect(output).toHaveText(paused??'');
 await expect(page.getByRole('button',{name:'播放兵线'})).toBeVisible();
 await page.getByLabel('兵线场景').selectOption('siege');
 await expect(page.locator('#notice')).toContainText('炮车兵线');
});

function riftGlb(external=false){
 const triangle=Buffer.alloc(36);
 [0,0,0,0,0,8,12,0,0].forEach((v,i)=>triangle.writeFloatLE(v,i*4));
 const data={
  asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0}}]}],
  accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[12,0,8]}],
  bufferViews:[{buffer:0,byteOffset:0,byteLength:36,target:34962}],
  buffers:[external?{byteLength:36,uri:'https://example.com/map.bin'}:{byteLength:36}],
 };
 let json=JSON.stringify(data);json=json.padEnd(Math.ceil(json.length/4)*4,' ');
 const out=Buffer.alloc(28+json.length+triangle.length);
 out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
 out.writeUInt32LE(json.length,12);out.write('JSON',16);out.write(json,20);
 out.writeUInt32LE(triangle.length,20+json.length);out.writeUInt32LE(0x004e4942,24+json.length);
 triangle.copy(out,28+json.length);
 return out;
}

test('preview authorized local GLB without uploading or aligning minions to an unknown mesh',async({page})=>{
 const external:string[]=[];
 page.on('request',r=>{if(r.url().includes('example.com'))external.push(r.url());});
 await page.goto('./rift.html');
 await expect(page.locator('canvas[data-rift=three]')).toBeVisible();
 await page.getByRole('button',{name:'录像与来源'}).click();
 const input=page.locator('#local-glb');
 await input.setInputFiles({name:'external.glb', mimeType:'model/gltf-binary',buffer:riftGlb(true)});
 await expect(page.locator('#glb-status')).toContainText('同一个 GLB 内');
 expect(external).toEqual([]);
 await input.setInputFiles({name:'sample.glb',mimeType:'model/gltf-binary',buffer:riftGlb()});
 await expect(page.locator('#notice')).toHaveText('本地 GLB · 仅预览');
 await expect(page.locator('#wave')).toBeHidden();
 await page.getByRole('button',{name:'录像与来源'}).click();
 await page.getByRole('button',{name:'返回原创建模'}).click();
 await expect(page.locator('#wave')).toBeVisible();
});
