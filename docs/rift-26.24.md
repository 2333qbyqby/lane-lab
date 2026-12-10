# 26.24 召唤师峡谷全图
入口：`rift.html`。Three.js 地形独立于原 Map Lab 模拟；不替换其碰撞或规则。

- [Riot 26.24 补丁公告](https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-26-24-notes/)。[26.23 公告](https://www.leagueoflegends.com/en-au/news/game-updates/league-of-legends-patch-26-23-notes/)确认带回冬季外观。
- 平面底图：[Data Dragon 16.24.1 Map 11](https://ddragon.leagueoflegends.com/cdn/16.24.1/img/map/map11.png)，512×512；SHA-256: `5b446777c3e8491c1ab1860bc8fd448ad58f46cf3630d909f74dd3dc3dda8cd1`。地表分类存为 256×256 网格，保留两座基地、三条线和对角河道。小地图可在页面直接切换查看。
- [12 月 9 日 Thebausffs 补丁日实战片段](https://www.twitch.tv/thebausffs/clip/AstuteOnerousBarracudaDerp-mAAGKceOk1b3J29L)，实际检查约 00:05：青灰色岩石、积雪、暗色针叶树、草丛和路径。仅作该视域的材质参考。直播日期和标题支持补丁日归属，片段内没有显示客户端版本号。
- [12 月 8 日 B 站录像](https://www.bilibili.com/video/BV1fdChz7EUV/?t=42)，检查约 00:27、00:42：完整小地图确认对角基地和河道、坑区的相对分布，主画面用于对照冬季铺路和树石外观。无法确认国服该局的补丁号。
- [OP.GG 对局详情](https://help.op.gg/hc/en-us/articles/31091817743129-Viewing-detailed-match-data)侧重路线与位置记录；[回放](https://help.op.gg/hc/en-us/articles/30991916694297-guide-to-using-the-replay-feature)依赖客户端，未用作地形来源。

原游戏模型、贴图和录像均未打包。本页的高度、树石、标记位置和部分路径为重建，不代表游戏碰撞、草丛边界、眼位或视野；未核对全图的每个点，也未覆盖元素峡谷变化。

## 3D 兵线视图
- 主界面是常规外观的 3D 全图。冬季开关仅改变地表/树石颜色；小地图可点击平移主视图，兵线模型与路径不随季节更改。
- [游戏文件转换的普通 3D 参考](https://runegrove.com/models/league-of-legends/maps/summoners-rift)标注 16.22，仅链接。未在本站分发 Riot 或 RuneGrove 的 3D 模型。可以本地打开有授权的自包含 GLB；它不联网、不上传，绘制在单独预览中，不自动叠加小兵。
- 三路独立兵线是原创建模与近似仿真，不是客户端回放，也没有以截图推断可走区域。墙、草丛、塔位和野区陈设在战术校准前都不用于验证走位。元素峡谷、特殊男爵坑、动态视野仍未验证，未实现。

### 兵线口径
- 26.1 公告给出首波 0:30、基础移速 350、14:00 后约 25 秒一波、30:00 后约 20 秒一波，以及这两阶段的兵种数量变化。参考：[Riot 26.1 · Minions](https://www.leagueoflegends.com/en-us/news/game-updates/patch-26-1-notes/#minions)。
- 近战持盾挥击、远程杖弹和炮车炮弹是原创动画；仿真独立逐步计算行进、锁定敌方小兵、命中、掉血和离场。交战点和时间由页面的路线和仿真推算，绝非客户端实测值。
- 现有 Wave Lab 的练习规则未被改写。新 3D 兵线不模拟英雄引仇恨、防御塔攻击或攻速、补刀金币和超级兵；不能用它核算精确抢二、卡线、推塔时机。
