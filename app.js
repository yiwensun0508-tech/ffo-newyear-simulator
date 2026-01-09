// ========== 配置 ==========
const playerName = "你";         // 想显示名字就改这里，例如 "火冷雨"
const rareThreshold = 0.015;     // 概率 < 0.015 视为稀有
const costPerDraw = 4;           // 每次开启礼包花费

// ========== 奖品 + 概率 ==========
const prizes = [
  { name: "五级宠物法阵+全加", prob: 0.00002 },
  { name: "六级宠物法阵+全加", prob: 0.00001 },
  { name: "骐骥*2", prob: 0.216977 },
  { name: "千幻石*3", prob: 0.2 },
  { name: "千幻鉴定卷轴*2", prob: 0.15 },
  { name: "神兵武器碎片", prob: 0.0003 },
  { name: "VIP年卡", prob: 0.0002 },
  { name: "势不可挡时装包", prob: 0.0002 },
  { name: "上阵加持丹*3", prob: 0.03 },
  { name: "纪念日男套", prob: 0.000015 },
  { name: "纪念日女套", prob: 0.000015 },
  { name: "亚米亚米男套", prob: 0.0001 },
  { name: "亚米亚米女套", prob: 0.0001 },
  { name: "紫金蝎物", prob: 0.000015 },
  { name: "紫金蝎法", prob: 0.000015 },
  { name: "高级易经洗髓丸", prob: 0.00003 },
  { name: "千幻卡包·春衣*3", prob: 0.3 },
  { name: "五级宠物丸", prob: 0.001 },
  { name: "五级PK宠物丸", prob: 0.001 },
  { name: "1级千幻属性卡包*3", prob: 0.1 },
  { name: "[橙][J]方片3", prob: 0.000003 }
];

// ========== DOM ==========
const drawBtn = document.getElementById("drawBtn");
const resetBtn = document.getElementById("resetBtn");
const chatMessages = document.getElementById("chatMessages");
const inventoryList = document.getElementById("inventoryList");
const rareSummary = document.getElementById("rareSummary");
const drawCountEl = document.getElementById("drawCount");
const totalCostEl = document.getElementById("totalCost");
const autoScrollCheckbox = document.getElementById("autoScroll");

const autoCountInput = document.getElementById("autoCount");
const autoStartBtn = document.getElementById("autoStartBtn");
const autoStopBtn = document.getElementById("autoStopBtn");

// ========== 状态 ==========
let drawCount = 0;
let totalCost = 0;

// 物品累计：name -> count
let counts = Object.create(null);

// 稀有累计：name -> count
let rareCounts = Object.create(null);

// 自动抽取计时器
let autoTimer = null;
let autoRemaining = 0;

// ========== 入口检查 ==========
if (!drawBtn || !resetBtn || !chatMessages || !inventoryList || !rareSummary || !drawCountEl || !totalCostEl) {
  alert("页面元素没加载齐：请确认你打开的是最新的 index.html，并且已保存。");
} else {
  drawBtn.addEventListener("click", () => doDraw(1, true));
  resetBtn.addEventListener("click", resetAll);

  autoStartBtn.addEventListener("click", startAutoDraw);
  autoStopBtn.addEventListener("click", stopAutoDraw);

  appendMessage("系统已就绪：点击“开启礼包”或使用右侧“自动抽取”。", false);
  renderAll();
}

// ========== 核心：抽 N 次 ==========
function doDraw(n, writeMessages) {
  // n 次循环抽取
  for (let i = 0; i < n; i++) {
    const prize = weightedDraw(prizes);

    // 更新次数/花费
    drawCount += 1;
    totalCost += costPerDraw;

    // 累计所有物品
    counts[prize.name] = (counts[prize.name] || 0) + 1;

    // 稀有判断
    const isRare = prize.prob < rareThreshold;
    if (isRare) {
      rareCounts[prize.name] = (rareCounts[prize.name] || 0) + 1;
    }

    // 写系统消息
    if (writeMessages) {
      const msg = buildSystemMessage(prize, isRare);
      appendMessage(msg, isRare);
    }
  }

  renderAll();
}

// ========== 自动抽取 ==========
function startAutoDraw() {
  if (autoTimer) return; // 已在运行

  let count = parseInt(autoCountInput.value, 10);
  if (Number.isNaN(count)) count = 1;
  count = clamp(count, 1, 999);
  autoCountInput.value = String(count);

  const mode = getAutoMode(); // "slow" | "fast"

  // 运行中按钮状态
  autoStartBtn.disabled = true;
  autoStopBtn.disabled = false;
  drawBtn.disabled = true;

  if (mode === "fast") {
    // 一次性抽取：直接显示结果（会快速写很多消息）
    doDraw(count, true);
    stopAutoDraw(true);
    return;
  }

  // slow：0.5s/次
  autoRemaining = count;

  // 建议开启滚动
  if (autoScrollCheckbox) autoScrollCheckbox.checked = true;

  autoTimer = setInterval(() => {
    if (autoRemaining <= 0) {
      stopAutoDraw(true);
      return;
    }
    doDraw(1, true);
    autoRemaining -= 1;
  }, 500);
}

function stopAutoDraw(silent = false) {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  autoRemaining = 0;

  // 恢复按钮状态
  autoStartBtn.disabled = false;
  autoStopBtn.disabled = true;
  drawBtn.disabled = false;

  if (!silent) {
    appendMessage("自动抽取已停止。", false);
  }
}

function getAutoMode() {
  const checked = document.querySelector('input[name="autoMode"]:checked');
  return checked ? checked.value : "slow";
}

// ========== 重置 ==========
function resetAll() {
  stopAutoDraw(true);

  drawCount = 0;
  totalCost = 0;
  counts = Object.create(null);
  rareCounts = Object.create(null);

  chatMessages.innerHTML = "";

  appendMessage("数据已重置，重新开始吧！", false);
  renderAll();
}

// ========== 渲染（次数/花费/列表/稀有） ==========
function renderAll() {
  drawCountEl.textContent = String(drawCount);
  totalCostEl.textContent = String(totalCost);

  renderInventory();
  renderRareSummary();
}

function renderInventory() {
  const entries = Object.entries(counts);

  if (entries.length === 0) {
    inventoryList.innerHTML = `<div class="empty">暂无记录</div>`;
    return;
  }

  // 按次数降序
  entries.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0], "zh-Hans-CN");
  });

  inventoryList.innerHTML = entries.map(([name, count]) => `
    <div class="item-row">
      <div class="item-name">${escapeHtml(name)}</div>
      <div class="item-count">×${count}</div>
    </div>
  `).join("");
}

function renderRareSummary() {
  const entries = Object.entries(rareCounts);

  if (entries.length === 0) {
    rareSummary.innerHTML = `<div class="empty">暂无稀有记录</div>`;
    return;
  }

  // 稀有总次数、稀有种类数
  let rareTotal = 0;
  for (const [, c] of entries) rareTotal += c;
  const rareKinds = entries.length;

  // 排序：次数降序
  entries.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0], "zh-Hans-CN");
  });

  const header = `
    <div class="item-row">
      <div class="item-name">稀有总次数：${rareTotal}</div>
      <div class="item-count">种类：${rareKinds}</div>
    </div>
  `;

  const list = entries.map(([name, count]) => `
    <div class="item-row">
      <div class="item-name">${escapeHtml(name)}</div>
      <div class="item-count">×${count}</div>
    </div>
  `).join("");

  rareSummary.innerHTML = header + list;
}

// ========== 系统消息 ==========
function buildSystemMessage(prize, isRare) {
  if (!isRare) {
    return `你得到了 ${prize.name}`;
  }
  return `恭喜<${playerName}>使用势不可挡抽奖券获得 ${prize.name}，神奇货架购买势不可挡新礼花包即可获得势不可挡抽奖券，丰富好礼等着你哦！`;
}

function appendMessage(text, isRare) {
  const div = document.createElement("div");
  div.className = `msg ${isRare ? "rare" : "normal"}`;
  div.innerHTML = `
    <span class="tag">【系统】</span>
    <span class="text">${escapeHtml(text)}</span>
  `;
  chatMessages.appendChild(div);

  // 自动滚动
  const canScroll = autoScrollCheckbox ? autoScrollCheckbox.checked : true;
  if (canScroll) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
}

// ========== 抽奖算法：按 prob 权重抽取（不要求总和=1） ==========
function weightedDraw(list) {
  let total = 0;
  for (const it of list) total += it.prob;

  let r = Math.random() * total;
  for (const it of list) {
    if (r < it.prob) return it;
    r -= it.prob;
  }
  return list[list.length - 1];
}

// ========== 工具 ==========
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
