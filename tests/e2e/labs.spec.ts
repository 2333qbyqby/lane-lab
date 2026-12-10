import { test, expect } from '@playwright/test';

test('deterministic Wave Lab playback, edit, and local restoration', async ({page})=>{
 const errors: string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./');
 await page.getByRole('navigation',{name:'实验室导航'}).getByRole('link',{name:'Wave Lab',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Wave Lab',exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'兵线地图'}).locator('canvas')).toBeVisible();
 const slider=page.getByRole('slider',{name:'回放时间',exact:true});
 await page.getByRole('button',{name:'步进 0.25 秒',exact:true}).click();
 await expect(slider).toHaveValue('0.25');
 await page.getByRole('button',{name:'停止攻击 / 移动',exact:true}).click();
 await expect(page.getByRole('heading',{name:'计划操作（1）'})).toBeVisible();
 await page.getByRole('button',{name:'保存场景',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'场景已保存'})).toBeVisible();
 await page.reload();
 await page.getByLabel('恢复本地场景').selectOption({index:1});
 await page.getByRole('button',{name:'加载场景',exact:true}).click();
 await expect(page.getByRole('heading',{name:'计划操作（1）'})).toBeVisible();
 expect(errors).toEqual([]);
});

test('decision outcomes and Gank visibility are computed',async({page})=>{
 await page.goto('./');
 await page.getByRole('navigation',{name:'实验室导航'}).getByRole('link',{name:'Decision Lab',exact:true}).click();
 await page.getByRole('button',{name:'运行方案对比',exact:true}).click();
 await expect(page.getByRole('heading',{name:'终局数据',exact:true})).toBeVisible();
 await expect(page.getByRole('table').locator('tbody tr')).not.toHaveCount(0);
 await expect(page.getByRole('slider',{name:'分支回放时间'})).toBeVisible();
 await page.getByRole('navigation',{name:'实验室导航'}).getByRole('link',{name:'Gank Analysis',exact:true}).click();
 await page.getByRole('button',{name:'计算路径',exact:true}).click();
 await expect(page.getByText('首次曝光：',{exact:false})).toBeVisible();
});

test('all eight labs are navigable in a narrow layout',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('./');
 for(const name of ['Wave Lab','Decision Lab','Champion Lab','Map Lab','Gank Analysis','Version Center','Validation Center','Dashboard']){
  await page.getByRole('navigation',{name:'实验室导航'}).getByRole('link',{name,exact:true}).click();
  await expect(page.getByRole('heading',{name,exact:true}).first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(392);
 }
});

test('first-time player can find the map, change one condition, and see its effect', async ({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('./');
 await page.getByRole('link',{name:'开始第一波实验'}).click();
 const map=page.getByRole('region',{name:'兵线地图'});
 const replay=page.getByRole('region',{name:'推演时间轴'});
 const play=replay.getByRole('button',{name:'播放推演',exact:true});
 const step=replay.getByRole('button',{name:'步进 0.25 秒',exact:true});
 await expect(map.locator('canvas')).toBeInViewport();
 await expect(play).toBeInViewport();
 await expect(step).toHaveText('');
 await expect(map.locator('.team-entry.blue')).toContainText('6 兵');
 await expect(map.locator('.team-entry.red')).toContainText('6 兵');
 await page.getByLabel('初始兵线').selectOption('blue-extra');
 await expect(map.locator('.team-entry.blue')).toContainText('7 兵');
 await expect(map.locator('.team-entry.red')).toContainText('6 兵');
 await play.click();
 await replay.getByRole('button',{name:'暂停推演',exact:true}).click();
 await replay.getByRole('button',{name:'回到起点',exact:true}).click();
 await expect(replay.getByRole('slider',{name:'回放时间'})).toHaveValue('0');
 await page.getByRole('button',{name:'恢复默认场景',exact:true}).click();
 await expect(map.locator('.team-entry.blue')).toContainText('6 兵');
});

test('map tools accept pointer placement instead of coordinate fields', async ({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('./#wave');
 const map=page.getByRole('img',{name:/召唤师峡谷原创示意/});
 const atlas=map.getByTestId('rift-atlas');
 await expect(atlas).toBeVisible();
 await expect.poll(()=>atlas.evaluate((node)=>(node as HTMLImageElement).naturalWidth)).toBe(1000);
 await expect(page.getByRole('link',{name:/应用版本/})).toHaveCount(1);
 await expect(page.getByLabel('目标 X')).toHaveCount(0);
 await expect(page.getByLabel('目标 Y')).toHaveCount(0);
 const bounds=await atlas.boundingBox();
 if(!bounds) throw Error('Missing image bounds');
 await page.getByRole('button',{name:'移动至目标',exact:true}).click();
 await page.mouse.click(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5);
 await expect(page.getByRole('heading',{name:'计划操作（1）'})).toBeVisible();
 await expect(page.getByText('开始按空间路径移动',{exact:true})).toBeVisible();

 await page.getByRole('navigation',{name:'实验室导航'}).getByRole('link',{name:'Gank Analysis',exact:true}).click();
 await page.getByRole('button',{name:'添加途经点',exact:true}).click();
 const gankAtlas=page.getByTestId('rift-atlas');
 await expect(gankAtlas).toBeVisible();
 const bounds2=await gankAtlas.boundingBox();
 if(!bounds2) throw Error('Missing Gank image bounds');
 await page.mouse.click(bounds2.x+bounds2.width*.53,bounds2.y+bounds2.height*.47);
 await expect(page.getByRole('button',{name:'清空途经点',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'计算路径',exact:true}).click();
 await expect(page.getByText('首次曝光：',{exact:true})).toBeVisible();
});
