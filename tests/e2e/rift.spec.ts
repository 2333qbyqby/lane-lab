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
 await expect(page.getByRole('button',{name:'切换冬季外观'})).toHaveAttribute('aria-pressed','false');
 await page.getByRole('button',{name:'切换官方小地图'}).click();
 await expect(page.locator('#original-view')).toBeVisible();
 await page.getByRole('button',{name:'录像与来源'}).click();
 await expect(page.getByRole('link',{name:/补丁日实战/})).toBeVisible();
 expect(errors).toEqual([]);
});
