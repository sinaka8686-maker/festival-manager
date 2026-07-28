// ホーム画面の制御JavaScript (Cloud Firestore リアルタイム同期対応)

document.addEventListener("DOMContentLoaded", () => {
  // 共通ヘッダーの挿入
  insertCommonHeader("home");

  // 画面データの表示更新
  renderHome();

  // クイックユーザー登録ボタンのイベント（未設定時のみ有効）
  const setupBtn = document.getElementById("home-setup-user-btn");
  if (setupBtn) {
    setupBtn.addEventListener("click", () => {
      const name = prompt("あなたの名前を入力してください（例：山田太郎）:");
      if (name && name.trim()) {
        setCurrentUser(name);
        location.reload();
      }
    });
  }
});

function renderHome() {
  const data = getFestivalData();
  const currentUser = getCurrentUser();
  
  // 今日の日付を取得 (YYYY-MM-DD フォーマット)
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  // 開発テスト用に、もし2026年より前なら、モックデータに合わせて2026-07-24を基準日として扱うようにフォールバックさせるとテストしやすいです。
  const baseDateStr = today.getFullYear() === 2026 ? todayStr : "2026-07-24";

  // --- 1. ユーザー情報（未設定時のアラート）の制御 ---
  const alertBar = document.getElementById("home-user-alert");
  const loggedInDiv = document.getElementById("user-logged-in");
  const loggedOutDiv = document.getElementById("user-logged-out");

  if (currentUser) {
    if (alertBar) alertBar.classList.add("hidden");
    if (loggedInDiv) loggedInDiv.classList.remove("hidden");
    if (loggedOutDiv) loggedOutDiv.classList.add("hidden");
  } else {
    if (alertBar) alertBar.classList.remove("hidden");
    if (loggedInDiv) loggedInDiv.classList.add("hidden");
    if (loggedOutDiv) loggedOutDiv.classList.remove("hidden");
  }

  // --- 2. スケジュール（参加回数・次回予定）の Cloud Firestore リアルタイム監視 ---
  if (typeof db !== "undefined" && db) {
    db.collection("schedules").onSnapshot((snapshot) => {
      const schedules = [];
      snapshot.forEach((doc) => {
        schedules.push({ id: doc.id, ...doc.data() });
      });
      // 取得したスケジュールデータをもとにUIを描画
      updateScheduleUI(schedules, currentUser, baseDateStr);
    }, (error) => {
      console.error("Firestore schedules read error:", error);
      // エラー時はLocalStorageでフォールバック
      updateScheduleUI(data.schedules || [], currentUser, baseDateStr);
    });
  } else {
    // Firebase未接続時はLocalStorage
    updateScheduleUI(data.schedules || [], currentUser, baseDateStr);
  }

  // --- 3. 出席日数ランキングの集計と描画 ---
  const rankingContainer = document.getElementById("attendance-ranking-content");
  const attendanceData = data.attendance || {};
  const counts = {};

  // 全出席記録を走査してカウント
  for (const date in attendanceData) {
    const attendees = attendanceData[date] || [];
    attendees.forEach(name => {
      counts[name] = (counts[name] || 0) + 1;
    });
  }

  // 配列に変換してソート
  const rankingList = Object.keys(counts).map(name => {
    return { name: name, count: counts[name] };
  }).sort((a, b) => b.count - a.count); // 出席回数が多い順

  if (rankingList.length > 0) {
    // 1位から5位までスライス
    const top5 = rankingList.slice(0, 5);

    rankingContainer.innerHTML = top5.map((item, index) => {
      const rank = index + 1;
      
      // 順位に応じたメダル風バッジ色
      let rankBadgeClass = "bg-slate-100 text-slate-800";
      let rankSign = `No.${rank}`;
      if (rank === 1) {
        rankBadgeClass = "bg-amber-100 text-amber-800 border-amber-300 font-extrabold";
        rankSign = "🥇 1位";
      } else if (rank === 2) {
        rankBadgeClass = "bg-slate-200 text-slate-800 border-slate-300 font-extrabold";
        rankSign = "🥈 2位";
      } else if (rank === 3) {
        rankBadgeClass = "bg-orange-100 text-orange-800 border-orange-300 font-extrabold";
        rankSign = "🥉 3位";
      }

      const isMe = currentUser && item.name === currentUser;
      const meHighlightClass = isMe ? "bg-blue-50/70 border-blue-200 ring-2 ring-blue-400 ring-offset-1" : "bg-white border-slate-100";

      return `
        <div class="flex items-center justify-between p-2.5 rounded-xl border ${meHighlightClass} transition-all">
          <div class="flex items-center gap-2.5">
            <span class="text-xs px-2 py-0.5 rounded-full border ${rankBadgeClass}">${rankSign}</span>
            <span class="font-bold text-sm text-slate-800">${item.name} ${isMe ? '<span class="text-xxs text-blue-600 font-medium">(あなた)</span>' : ''}</span>
          </div>
          <span class="text-sm font-black text-slate-700">${item.count}回出席</span>
        </div>
      `;
    }).join("");
  } else {
    rankingContainer.innerHTML = `<p class="text-slate-400 text-sm italic py-2">まだ出席記録がありません。委員専用ページの「出席確認」から記録を開始しましょう！</p>`;
  }

  // --- 4. お知らせの表示 (Cloud Firestore からリアルタイム読み込み) ---
  const announcementsContainer = document.getElementById("home-announcements");

  // dbオブジェクト（Firestore）が利用可能かチェック
  if (typeof db !== "undefined" && db) {
    // Firestoreからリアルタイム（onSnapshot）でお知らせ一覧を取得し、日付の新しい順に表示
    db.collection("announcements").orderBy("date", "desc").onSnapshot((snapshot) => {
      const announcements = [];
      snapshot.forEach((doc) => {
        announcements.push({ id: doc.id, ...doc.data() });
      });
      displayAnnouncements(announcements);
    }, (error) => {
      console.error("Firestore announcements read error:", error);
      // 万が一読み込みエラーが発生した場合は、既存のLocalStorageデータでフォールバック表示
      displayAnnouncements(data.announcements || []);
    });
  } else {
    // Firebaseが初期化されていない場合はLocalStorageのデータを使用
    displayAnnouncements(data.announcements || []);
  }

  // --- 5. 必要資材の表示 ---
  const materialsContainer = document.getElementById("home-materials");
  if (data.materials && data.materials.length > 0) {
    materialsContainer.innerHTML = data.materials.map(mat => {
      const isShort = mat.status === "不足";
      const statusBadge = isShort
        ? `<span class="bg-rose-100 text-rose-800 text-xs font-bold px-2.5 py-1 rounded-full border border-rose-200">⚠️ 不足 (${mat.needed - mat.current}個)</span>`
        : `<span class="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200">✓ 十分</span>`;
      
      const textClass = isShort ? "text-slate-800" : "text-slate-600";
      const borderClass = isShort ? "border-rose-100" : "border-slate-100";

      return `
        <div class="p-3 rounded-xl border ${borderClass} flex items-center justify-between gap-4">
          <div>
            <h4 class="font-bold text-sm ${textClass}">${mat.name}</h4>
            <p class="text-xs text-slate-400 mt-0.5">現在: ${mat.current} / 必要数: ${mat.needed} （担当: ${mat.assignedTo || '未定'}）</p>
          </div>
          <div>
            ${statusBadge}
          </div>
        </div>
      `;
    }).join("");
  } else {
    materialsContainer.innerHTML = `<p class="text-slate-400 text-sm text-center py-8">資材データはありません。</p>`;
  }
}

// お知らせを描画する補助関数 (Firestoreからのリアルタイムデータ／LocalStorageフォールバック兼用)
function displayAnnouncements(announcements) {
  const announcementsContainer = document.getElementById("home-announcements");
  if (!announcementsContainer) return;

  if (announcements && announcements.length > 0) {
    announcementsContainer.innerHTML = announcements.map(item => {
      const importantBadge = item.important 
        ? `<span class="bg-red-100 text-red-800 text-xxs font-extrabold px-2 py-0.5 rounded uppercase border border-red-200">重要</span>` 
        : "";
      const bgClass = item.important ? "bg-red-50/50 border-red-100" : "bg-slate-50 border-slate-100";
      
      return `
        <div class="p-4 rounded-xl border ${bgClass} transition-all">
          <div class="flex items-center gap-2 mb-1.5">
            <span class="text-xs text-slate-400 font-semibold">${item.date}</span>
            ${importantBadge}
          </div>
          <h4 class="font-bold text-slate-800 text-sm">${item.title}</h4>
          <p class="text-xs text-slate-600 mt-1 whitespace-pre-wrap">${item.content}</p>
        </div>
      `;
    }).join("");
  } else {
    announcementsContainer.innerHTML = `<p class="text-slate-400 text-sm text-center py-8">お知らせはありません。</p>`;
  }
}

// スケジュールUI（参加回数・次回予定）をリアルタイムデータをもとに更新する補助関数
function updateScheduleUI(schedules, currentUser, baseDateStr) {
  // --- A. 今週の残り参加回数の計算 ---
  if (currentUser) {
    const baseDate = new Date(baseDateStr);
    const oneWeekLater = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    // 基準日から7日間の予定をフィルタリング
    const weeklySchedules = schedules.filter(s => {
      const sDate = new Date(s.date);
      return sDate >= baseDate && sDate <= oneWeekLater;
    });

    // 自分が参加予定の件数をカウント (出席番号／お名前)
    const myWeeklyAttendanceCount = weeklySchedules.filter(s => s.attendees && s.attendees.includes(currentUser)).length;
    
    const countElement = document.getElementById("user-weekly-count");
    if (countElement) {
      countElement.textContent = myWeeklyAttendanceCount;
    }
  }

  // --- B. 次回活動予定の表示 ---
  const nextActivityContent = document.getElementById("next-activity-content");
  if (!nextActivityContent) return;
  
  // 基準日以降の予定を日付が近い順にソートして取得
  const futureSchedules = schedules
    .filter(s => s.date >= baseDateStr)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (futureSchedules.length > 0) {
    const nextShed = futureSchedules[0];
    const [year, month, day] = nextShed.date.split("-");
    const attendeesList = nextShed.attendees || [];
    const isCurrentUserAttending = currentUser && attendeesList.includes(currentUser);

    nextActivityContent.innerHTML = `
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full">
            📅 ${year}年${month}月${day}日
          </span>
          ${isCurrentUserAttending 
            ? '<span class="text-xs font-bold bg-green-100 text-green-800 px-2.5 py-1 rounded-full flex items-center gap-1">✓ 参加予定</span>'
            : '<span class="text-xs font-bold bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">未参加</span>'
          }
        </div>
        <h3 class="text-lg font-bold text-slate-900">${nextShed.title}</h3>
        <p class="text-sm text-slate-500 line-clamp-2">${nextShed.description}</p>
        <div class="flex items-center justify-between text-xs text-slate-400 border-t pt-2 mt-2">
          <span>⏰ ${nextShed.time}</span>
          <span>👥 現在: ${attendeesList.length} / 目標: ${nextShed.targetAttendees}人</span>
        </div>
        <a href="schedule.html" class="block text-center text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 py-2 rounded-lg transition-colors mt-2">
          この予定の詳細 / 参加登録はこちら ➔
        </a>
      </div>
    `;
  } else {
    nextActivityContent.innerHTML = `
      <div class="text-center py-6 text-slate-400">
        <p class="text-sm font-medium">✨ 今後の予定は未定です</p>
        <p class="text-xs mt-1">追加されるのをお待ちください。</p>
      </div>
    `;
  }
}
