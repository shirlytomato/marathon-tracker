# 2027 赛季 · 17 场官网首页参考截图

- 抓取日期：**2026-12-14**（供改版做「清爽风」排版/配色参照，**仅作内部参考**：页面版权、赛事 logo、官方徽章归各赛事/世界田联所有，不上生产页面）
- 抓取方式：本机无头 Chrome（CDP），视口 1440×900，整页截取，PNG，高度上限 8000px
- 数量：17 张，覆盖国际 17 场（大满贯 8 + 候选 1 + 白金标 8）
- 注：部分站点因长连接/懒加载导致 load 事件超时，等待后仍正常整页截图；柏林、瓦伦西亚页面超过 8000px 上限，截到上限为止。

| # | 截图 | 赛事 | 官网 | 页面标题 | 尺寸 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | `01-tokyo.png` | 东京马拉松 | https://www.marathon.tokyo | トップページ \| 東京マラソン2027 | 1440×7112 | 2027 页面 |
| 02 | `02-boston.png` | 波士顿马拉松 | https://www.baa.org | Home - Boston Athletic Association | 1440×5426 | |
| 03 | `03-london.png` | 伦敦马拉松 | https://www.londonmarathonevents.co.uk/london-marathon | TCS London Marathon \| London Marathon Events | 1440×7328 | |
| 04 | `04-berlin.png` | 柏林马拉松 | https://www.generali-berlin-marathon.com/ | GENERALI BERLIN-MARATHON | 1440×8000 | 截到 8000px 上限 |
| 05 | `05-chicago.png` | 芝加哥马拉松 | https://www.chicagomarathon.com/ | Home - Bank of America Chicago Marathon | 1440×3766 | |
| 06 | `06-new-york.png` | 纽约马拉松 | https://www.nyrr.org/tcsnycmarathon/home | TCS New York City Marathon | 1440×4809 | 无头 Chrome 直接通过排队页 |
| 07 | `07-sydney.png` | 悉尼马拉松 | https://www.tcssydneymarathon.com | TCS Sydney Marathon \| Run Sydney’s Iconic Marathon | 1440×6306 | |
| 08 | `08-cape-town.png` | 开普敦马拉松 | https://www.capetownmarathon.com | Sanlam Cape Town Marathon \| Africa's 1st Major | 1440×4504 | 官网标题自称 Africa's 1st Major |
| 09 | `09-shanghai.png` | 上海马拉松 | https://www.shang-ma.com | 上马网 | 1440×2810 | |
| 10 | `10-dubai.png` | 迪拜马拉松 | https://dubaimarathon.org/ | HOMEPAGE - Dubai Marathon - Official Site | 1440×2280 | |
| 11 | `11-osaka-women.png` | 大阪国际女子马拉松 | https://www.osaka-marathon.jp | 第46回 大阪国際女子マラソン大会 \| 大阪国際女子マラソン - Osaka Women's Marathon | 1440×3019 | |
| 12 | `12-guadalajara.png` | 瓜达拉哈拉半程马拉松 | https://www.maratonguadalajara.org | maratonguadalajara.org \| 522: Connection timed out | 1440×1020 | **非正常页面：Cloudflare 522 超时错误页**（境内不可读），仅作不可达记录；待浏览器复核 |
| 13 | `13-sevilla.png` | 塞维利亚马拉松 | https://www.zurichmaratonsevilla.es | Zurich Maratón de Sevilla | 1440×6917 | |
| 14 | `14-nagoya-women.png` | 名古屋女子马拉松 | https://womens-marathon.nagoya | 名古屋ウィメンズマラソン 2027 | 1440×5303 | 2027 页面 |
| 15 | `15-seoul.png` | 首尔马拉松 | https://seoul-marathon.com/ | 서울마라톤 | 1440×4494 | JS 壳官网，页面结构可参考 |
| 16 | `16-rotterdam.png` | 鹿特丹马拉松 | https://www.nnmarathonrotterdam.nl/en/ | NN Marathon Rotterdam | 1440×5181 | |
| 17 | `17-valencia.png` | 瓦伦西亚马拉松 | https://www.valenciaciudaddelrunning.com/maraton/ | Maratón Valencia Trinidad Alfonso Zurich. | 1440×8000 | 截到 8000px 上限 |

原始截图（未压缩）与抓取结果 JSON 留在 `/tmp/ui-refs/`（临时目录，不作为仓库依据）。
