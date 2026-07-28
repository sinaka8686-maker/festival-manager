// スケジュール画面の制御JavaScript (Cloud Firestore リアルタイム同期対応)

let currentYear = 2026;
let currentMonth = 6; // 0=1月, 6=7月 (モックデータが2026年7月中心のため)
let selectedScheduleId = null;
let loadedSchedules = []; // Cloud Firestore から取得したスケジュール（活動予定）のキャッシュ用

// ページ読み込み時の処理
document.addEventListener("DOMContentLoaded", () => {
  // 共通ヘッダーの挿入
  insertCommonHeader("schedule");

  // Cloud Firestore からスケジュールデータをリアルタイム(onSnapshot)に監視・同期する
  if (typeof db !== "undefined" && db) {
    db.collection("schedules").onSnapshot((snapshot) => {
      loadedSchedules = [];
      snapshot.forEach((doc) => {
        loadedSchedules.push({ id: doc.id, ...doc.data() });
      });
      // データの更新があったら、カレンダーを再描画
      renderCalendar();
    }, (error) => {
      console.error("Firestore schedules onSnapshot error:", error);
      // エラー時はフォールバックとしてLocalStorageを使用
      const data = getFestivalData();
      loadedSchedules = data.schedules || [];
      renderCalendar();
    });
  } else {
    // Firebase未接続時はLocalStorage
    const data = getFestivalData();
    loadedSchedules = data.schedules || [];
    renderCalendar();
  }

  // 前月・翌月ボタンのイベント
  document.getElementById("prev-month").addEventListener("click", () => {
    changeMonth(-1);
  });
  document.getElementById("next-month").addEventListener("click", () => {
    changeMonth(1);
  });

  // 参加登録・キャンセルボタンのイベント
  document.getElementById("btn-toggle-attendance").addEventListener("click", handleAttendanceToggle);
});

// 月を変更する
function changeMonth(offset) {
  currentMonth += offset;
  if (currentMonth < 0) {
    currentMonth = 11;
    currentYear--;
  } else if (currentMonth > 11) {
    currentMonth = 0;
    currentYear++;
  }
  renderCalendar();
  
  // 月を切り替えたら、詳細表示をクリアする
  selectedScheduleId = null;
  showPlaceholder();
}

// カレンダーを描画する
function renderCalendar() {
  const currentUser = getCurrentUser(); // 現在設定されているユーザー（出席番号／名前）

  // 月・年の表示を更新
  document.getElementById("calendar-month-year").textContent = `${currentYear}年 ${currentMonth + 1}月`;

  const calendarDaysContainer = document.getElementById("calendar-days");
  calendarDaysContainer.innerHTML = "";

  // 月の最初の日と、月の日数を取得
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const lastDate = new Date(currentYear, currentMonth + 1, 0).getDate();

  // 前月の空枠を埋める
  for (let i = 0; i < firstDayIndex; i++) {
    const emptyDiv = document.createElement("div");
    emptyDiv.className = "p-3";
    calendarDaysContainer.appendChild(emptyDiv);
  }

  // 今月の日付を描画
  for (let date = 1; date <= lastDate; date++) {
    const dateButton = document.createElement("button");
    const dateString = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
    
    // 日付ボタンの標準デザイン
    dateButton.className = "p-3 rounded-xl font-semibold relative text-sm hover:bg-slate-100 transition-colors flex flex-col items-center justify-center h-12 w-full focus:outline-none";
    dateButton.innerText = date;

    // この日のスケジュールがあるか、Firestoreキャッシュから検索
    const schedule = loadedSchedules.find(s => s.date === dateString);

    if (schedule) {
      // 予定がある日は青枠＆薄い青背景
      dateButton.classList.add("bg-blue-50", "border", "border-blue-300", "text-blue-800", "hover:bg-blue-100");

      // 自分が参加予定かどうか（出席番号または登録名が配列に含まれているか）
      const isAttending = currentUser && schedule.attendees && schedule.attendees.includes(currentUser);
      if (isAttending) {
        // 参加予定ならインジケーター（緑の丸）を表示
        const dot = document.createElement("span");
        dot.className = "absolute bottom-1 w-2 h-2 bg-green-500 rounded-full";
        dateButton.appendChild(dot);
        dateButton.classList.add("ring-2", "ring-green-500", "ring-offset-1");
      } else {
        // 参加していないが予定がある日の目印（青の小さい丸）
        const dot = document.createElement("span");
        dot.className = "absolute bottom-1 w-1.5 h-1.5 bg-blue-400 rounded-full";
        dateButton.appendChild(dot);
      }

      // クリックしたら詳細を表示
      dateButton.addEventListener("click", () => {
        selectSchedule(schedule.id);
      });
    } else {
      // 予定がない通常の日
      dateButton.classList.add("text-slate-700");
    }

    calendarDaysContainer.appendChild(dateButton);
  }

  // 既に選択されている予定があれば再描画（データ更新時用）
  if (selectedScheduleId) {
    selectSchedule(selectedScheduleId);
  }
}

// 予定を選択して詳細エリアを表示する
function selectSchedule(id) {
  selectedScheduleId = id;
  const currentUser = getCurrentUser();

  // Firestoreキャッシュから該当するスケジュールを検索
  const schedule = loadedSchedules.find(s => s.id === id);

  if (!schedule) {
    showPlaceholder();
    return;
  }

  // プレースホルダーを非表示にして詳細コンテンツを表示
  document.getElementById("detail-placeholder").classList.add("hidden");
  const detailContent = document.getElementById("detail-content");
  detailContent.classList.remove("hidden");

  // 各テキストをセット
  const [year, month, day] = schedule.date.split("-");
  document.getElementById("detail-date").textContent = `${year}年${month}月${day}日`;
  document.getElementById("detail-title").textContent = schedule.title;
  document.getElementById("detail-time").textContent = schedule.time;
  document.getElementById("detail-description").textContent = schedule.description;
  document.getElementById("detail-target-count").textContent = schedule.targetAttendees;
  
  const attendeesList = schedule.attendees || [];
  const currentCount = attendeesList.length;
  document.getElementById("detail-current-count").textContent = currentCount;

  // 進捗率の計算とゲージ更新
  const percent = Math.min(100, Math.round((currentCount / schedule.targetAttendees) * 100));
  const progressBar = document.getElementById("detail-progress-bar");
  progressBar.style.width = `${percent}%`;
  
  // 100%以上の場合は緑、それ以外は青
  if (percent >= 100) {
    progressBar.className = "bg-green-500 h-2 rounded-full transition-all duration-300";
  } else {
    progressBar.className = "bg-blue-600 h-2 rounded-full transition-all duration-300";
  }

  // 参加者バッジの生成 (出席番号ごと・名前ごとにバッジを並べる)
  const attendeesContainer = document.getElementById("detail-attendees");
  attendeesContainer.innerHTML = "";

  if (attendeesList.length === 0) {
    attendeesContainer.innerHTML = `<span class="text-sm text-slate-400 italic">まだ参加登録はありません。最初の参加者になろう！</span>`;
  } else {
    attendeesList.forEach(userKey => {
      const badge = document.createElement("span");
      badge.className = "inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-sm font-medium px-2.5 py-1 rounded-full border border-slate-200";
      
      // 自分の場合は緑色の目立つバッジ
      if (currentUser && userKey === currentUser) {
        badge.className = "inline-flex items-center gap-1 bg-green-100 text-green-800 text-sm font-semibold px-2.5 py-1 rounded-full border border-green-300";
        badge.innerHTML = `👤 ${userKey} (あなた)`;
      } else {
        badge.innerHTML = `👤 ${userKey}`;
      }
      
      attendeesContainer.appendChild(badge);
    });
  }

  // 参加ボタンの制御
  const btn = document.getElementById("btn-toggle-attendance");
  const warning = document.getElementById("user-not-set-warning");

  if (!currentUser) {
    // ユーザー名が未設定の場合
    btn.innerText = "名前/出席番号を設定して参加する";
    btn.className = "w-full py-3 px-4 rounded-xl font-bold text-white shadow-sm bg-slate-400 hover:bg-slate-500 transition-all duration-200";
    warning.classList.remove("hidden");
  } else {
    warning.classList.add("hidden");
    const isAttending = attendeesList.includes(currentUser);
    
    if (isAttending) {
      // すうちに参加している場合 -> キャンセルボタン
      btn.innerText = "参加を取り消す";
      btn.className = "w-full py-3 px-4 rounded-xl font-bold text-white shadow-sm bg-rose-500 hover:bg-rose-600 transition-all duration-200";
    } else {
      // 参加していない場合 -> 参加登録ボタン
      btn.innerText = "この日に参加登録する";
      btn.className = "w-full py-3 px-4 rounded-xl font-bold text-white shadow-sm bg-blue-600 hover:bg-blue-700 transition-all duration-200";
    }
  }
}

// 詳細エリアをプレースホルダーに戻す
function showPlaceholder() {
  document.getElementById("detail-placeholder").classList.remove("hidden");
  document.getElementById("detail-content").classList.add("hidden");
}

// 参加登録・キャンセルの切り替え処理 (Cloud Firestore 書き込み)
function handleAttendanceToggle() {
  const currentUser = getCurrentUser(); // 現在のログインユーザー（出席番号など）

  if (!currentUser) {
    // ユーザー名が未設定なら設定を促す
    if (ensureUserIsSet()) {
      renderCalendar();
    }
    return;
  }

  if (!selectedScheduleId) return;

  // 対象スケジュールを検索
  const schedule = loadedSchedules.find(s => s.id === selectedScheduleId);
  if (!schedule) return;

  const currentAttendees = schedule.attendees || [];
  const index = currentAttendees.indexOf(currentUser);
  
  let newAttendees = [...currentAttendees];
  if (index > -1) {
    // 登録済みなら削除（キャンセル）
    newAttendees.splice(index, 1);
  } else {
    // 未登録なら出席番号（名前）を追加
    newAttendees.push(currentUser);
  }

  if (typeof db !== "undefined" && db) {
    // --- Cloud Firestore への保存処理 ---
    db.collection("schedules").doc(selectedScheduleId).update({
      attendees: newAttendees
    })
    .catch(err => {
      console.error("Firestore attendees update error:", err);
      alert("参加予定の登録に失敗しました。");
    });
  } else {
    // --- LocalStorageフォールバック ---
    const data = getFestivalData();
    const localShed = data.schedules.find(s => s.id === selectedScheduleId);
    if (localShed) {
      localShed.attendees = newAttendees;
      saveFestivalData(data);
    }
    // 描画更新
    renderCalendar();
  }
}
