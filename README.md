# LANE LAB

**独立的英雄联盟兵线与战术研究实验室。** 这是一个浏览器端确定性模拟器，不是游戏攻略、实时对局助手、客户端复刻或自动操作工具。地图、回放和图表由模拟状态计算；不连接游戏客户端，不需要 Riot API 密钥或后端。

## 启动

下载包若包含 `dist/`，解压后可直接运行 `node tools/preview.mjs`，再打开 `http://127.0.0.1:4173/`，无需安装依赖。

从源代码开发需要 Node.js 24 和 npm。锁文件已固定依赖。

```sh
npm ci
npm run dev
```

在终端显示的 URL 打开。初次使用建议从 **Wave Lab** 选择“兵线交汇”或“塔下”，播放、暂停和拖动游标；在指定时刻调血量、移动、普攻、施法或停止，重新检查事件。保存到当前浏览器，或使用 JSON 导出。到 **Decision Lab** 复制同一个初始场景，比较快推、慢推、冻结和停手的计算结果。操作时间以模拟开始为 0；选择游戏时钟模式才从空线开始等待计时出兵。

| 实验室 | 能做什么 |
| --- | --- |
| Dashboard | 查看规则、实验导航和本地实验 |
| Wave Lab | 逐单位兵线、塔与英雄推演；地图选择、时间轴、回放和导入/导出 |
| Decision Lab | 同初始状态的独立策略分支；曲线、终局数据、分支回放与导出 |
| Champion Lab | Data Dragon 全名单；六个可运行的示范机制和证据记录 |
| Map Lab | 原创三线地形、墙体和草丛；坐标与路径/距离/视野 |
| Gank Analysis | 计算路线、行程时间、视野首次接触、撤退；不输出概率 |
| Version Center | 分开显示引擎版本、上游数据版本、研究规则与参数差异 |
| Validation Center | 可运行的标准实验、已知误差与机制支持状态 |

## 技术与可复现性

- React / Vite 页面，PixiJS 地图，Zustand 本地保存，Recharts 图表，Zod 导入验证。
- `src/engine/` 不依赖 React、浏览器 UI 或渲染帧率。输入是版本化的场景、规则 ID、随机种子和指令。50 ms 固定步长执行，回放从快照读取。签名用于比较当前引擎下的相同实验，不是密码学证明。
- 引擎可独立打包：`npm run build:engine`。公开接口在 `src/engine/index.ts`。这不等于已发布 npm 包。
- 地图是一张原创的峡谷战术图，参考 [Riot 的峡谷地形说明](https://www.leagueoflegends.com/en-us/news/dev/dev-season-2024-map-changes/) 表达蓝红基地、三条兵线、斜向河道、大龙坑与小龙坑。地图仍使用 1000×1000 研究坐标；美术层新增细节不改变模拟碰撞、已有场景或 Gank 路径，也不是客户端导航网格。Gank 用点代理和采样视野计算，不处理英雄体宽、服务器雾区和隐身规则。
- `lab-v1` 和炮车频率对照都是**研究规则**；不冒充两个真实补丁。参照 [Riot 26.1 补丁说明](https://www.leagueoflegends.com/en-au/news/game-updates/patch-26-1-notes/) 的早期出兵及部分公开基础数值，其他单位数值、伤害、仇恨、碰撞、时序、速度和塔互动按显式研究近似处理。无真实客户端校准、不含晚局刷兵与成长、完整塔伤害成长或经济。
- 英雄名单及可执行切片的数据版本独立于兵线规则：[来源和机制覆盖](src/data/champion-evidence.md)。公开数据的出处明确，并不等于记录已实机验证。未支持的技能不生成假结果。
- 用户场景与实验仅在当前浏览器中，清除站点数据或换设备前请导出 JSON。旧场景须保留对应规则实现；只有当前场景 schema v1 和仓库内置研究包可在本版重放。

## 验证

```sh
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
```

Playwright 默认验证生产构建的 Vite 预览。也可设置 `PREVIEW_URL` 指定已部署页面（项目站点 URL 保留末尾斜线）。本机已有 Chromium 时可通过 `CHROMIUM_PATH` 指定可执行文件。视窗缩放测试不是移动端真机验收。

“自动化测试通过”只代表实现满足测试契约。只有附带特定客户端版本、实测输入与观测误差的机制才能标为 **VERIFIED**。其他状态按 **APPROXIMATE / UNVERIFIED / UNSUPPORTED** 区分。上线前应独立抽样对照关键时序、首波交汇、英雄引仇恨、塔攻击切换和选定英雄的技能命中；不要从实验曲线推导实战胜率。

## GitHub Pages

1. 在目标仓库中选择 **Settings → Pages → Build and deployment → Source → GitHub Actions**。
2. 推送 `main`；若 workflow 早于 Pages 配置启动，配置完成后从 **Actions → Verify and deploy GitHub Pages → Run workflow** 重新运行。
3. CI 先跑单测、类型检查、构建和浏览器测试，再上传并部署 `dist/`。仓库子目录使用相对资源路径和哈希导航。以 Actions deployment 中的实际 URL 为准，在该 URL 打开并检查 Wave Lab 和 Decision Lab，而非仅看构建绿勾。

## 版权与使用说明

本项目原创代码使用 MIT 许可证；不授予对 Riot Games 数据、商标或其他知识产权的再许可。项目未捆绑 Riot 图片、模型、语音或地图资源。LANE LAB 不受 Riot Games 背书，不代表 Riot Games 或其产品管理人员的观点。League of Legends 与 Riot Games 是 Riot Games, Inc. 的商标。本项目未获得 Riot 审核或认证。开放给玩家前请核对 [Riot 第三方产品政策](https://developer.riotgames.com/docs/lol)，包括产品登记和公开声明要求。
