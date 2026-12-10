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
