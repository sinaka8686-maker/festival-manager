// 作業ログ画面の制御JavaScript

document.addEventListener("DOMContentLoaded", () => {
  // 共通ヘッダーの挿入
  insertCommonHeader("log");

  // 画面データの表示更新
  renderLogs();
});

function renderLogs() {
  const data = getFestivalData();
  const logs = data.logs || [];

  // --- 1. 作業ログ一覧の描画 ---
  const logListContainer = document.getElementById("log-list-container");
  logListContainer.innerHTML = "";

  if (logs.length === 0) {
    logListContainer.innerHTML = `
      <div class="bg-white p-12 rounded-2xl border border-slate-100 text-center text-slate-400">
        <span class="text-5xl block mb-4">📝</span>
        <p class="font-medium">まだ作業ログが投稿されていません。</p>
        <p class="text-sm mt-1">委員専用ページから最初のログを投稿しましょう！</p>
      </div>
    `;
  } else {
    // 日付の新しい順に並び替え
    const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date));

    sortedLogs.forEach(log => {
      const card = document.createElement("article");
      card.className = "bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100 flex flex-col gap-4";

      // 日付とタイトルのフォーマット
      const [year, month, day] = log.date.split("-");
      const formattedDate = `${year}年${month}月${day}日`;

      // 画像表示用のHTML
      let imageHtml = "";
      if (log.image) {
        // Base64またはURL画像
        imageHtml = `
          <div class="mt-4 rounded-xl overflow-hidden border border-slate-100 max-h-[400px]">
            <img src="${log.image}" alt="作業の様子" class="w-full h-full object-cover">
          </div>
        `;
      }

      // 次回予定のHTML
      let nextScheduleHtml = "";
      if (log.nextSchedule) {
        nextScheduleHtml = `
          <div class="mt-4 bg-amber-50/70 border border-amber-100 p-4 rounded-xl text-amber-800 text-sm">
            <span class="font-bold flex items-center gap-1.5 mb-1">
              🚀 次回作業予定：
            </span>
            <p>${log.nextSchedule}</p>
          </div>
        `;
      }

      card.innerHTML = `
        <div>
          <span class="text-xs font-bold text-slate-400 block">${formattedDate}</span>
          <h2 class="text-2xl font-bold text-slate-900 mt-1">${log.title}</h2>
        </div>
        
        <p class="text-slate-600 whitespace-pre-wrap leading-relaxed">${log.content}</p>
        
        ${imageHtml}
        
        ${nextScheduleHtml}
      `;

      logListContainer.appendChild(card);
    });
  }

  // --- 2. サイドバー: 次回予定の自動表示 ---
  const sidebarNextSchedule = document.getElementById("log-sidebar-next-schedule");
  if (logs.length > 0) {
    // 日付の最新ログを取得
    const latestLogWithNextSchedule = [...logs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .find(l => l.nextSchedule && l.nextSchedule.trim() !== "");

    if (latestLogWithNextSchedule) {
      sidebarNextSchedule.innerHTML = `
        <p class="text-sm font-bold mb-1">📢 最新ログより抜粋：</p>
        <p class="text-sm leading-relaxed">${latestLogWithNextSchedule.nextSchedule}</p>
      `;
    } else {
      sidebarNextSchedule.innerHTML = `<p class="text-sm text-slate-400 italic">最新のログに次回予定は記載されていません。</p>`;
    }
  } else {
    sidebarNextSchedule.innerHTML = `<p class="text-sm text-slate-400 italic">まだログが投稿されていません。</p>`;
  }

  // --- 3. サイドバー: 準備の進み具合 ---
  // A. スケジュール消化率
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const baseDateStr = today.getFullYear() === 2026 ? todayStr : "2026-07-24"; // 2026年想定

  const schedules = data.schedules || [];
  if (schedules.length > 0) {
    const completedCount = schedules.filter(s => s.date < baseDateStr).length;
    const schedulePercent = Math.round((completedCount / schedules.length) * 100);
    
    document.getElementById("progress-schedules-percent").textContent = `${schedulePercent}%`;
    document.getElementById("progress-schedules-bar").style.width = `${schedulePercent}%`;
  }

  // B. 資材調達率
  const materials = data.materials || [];
  if (materials.length > 0) {
    let totalNeeded = 0;
    let totalCurrent = 0;
    
    materials.forEach(m => {
      totalNeeded += m.needed;
      totalCurrent += Math.min(m.needed, m.current); // 必要数以上のオーバー分は調達率100%に丸める
    });

    const materialPercent = totalNeeded > 0 ? Math.round((totalCurrent / totalNeeded) * 100) : 0;
    
    document.getElementById("progress-materials-percent").textContent = `${materialPercent}%`;
    document.getElementById("progress-materials-bar").style.width = `${materialPercent}%`;
  }
}
