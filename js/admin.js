// 委員専用管理画面の制御JavaScript

let currentTab = "announcements";
let loadedImageBase64 = ""; // 一時保存用のBase64画像データ
let loadedAnnouncements = []; // Cloud Firestoreから読み込んだお知らせのキャッシュ用
let loadedSchedules = []; // Cloud Firestoreから読み込んだスケジュールのキャッシュ用

// パスワード認証設定
const ADMIN_PASS = "iin2no5";
const ADMIN_AUTH_KEY = "festival_manager_is_admin";

// クラス名簿データのキー名
const MEMBERS_STORAGE_KEY = "festival_manager_class_members";
const DEFAULT_MEMBERS = ["山田太郎", "佐藤花子", "鈴木一郎", "高橋次郎"];

// パスワード確認関数
function checkAdminAuth() {
  if (localStorage.getItem(ADMIN_AUTH_KEY) === "true") {
    return true;
  }
  const pass = prompt("文化祭委員専用パスワードを入力してください：");
  if (pass === ADMIN_PASS) {
    localStorage.setItem(ADMIN_AUTH_KEY, "true");
    return true;
  } else {
    alert("パスワードが違います。ホーム画面に戻ります。");
    location.href = "index.html";
    return false;
  }
}

// ページ読み込み時
document.addEventListener("DOMContentLoaded", () => {
  // パスワード認証をチェック
  if (!checkAdminAuth()) return;

  insertCommonHeader("admin");

  // クラス名簿の初期化
  if (!localStorage.getItem(MEMBERS_STORAGE_KEY)) {
    localStorage.setItem(MEMBERS_STORAGE_KEY, JSON.stringify(DEFAULT_MEMBERS));
  }

  // URLパラメータでタブ指定があれば切り替え
  const urlParams = new URLSearchParams(window.location.search);
  const tabParam = urlParams.get("tab");
  if (tabParam) {
    currentTab = tabParam;
  }

  // Cloud Firestoreからお知らせデータをリアルタイム(onSnapshot)に監視・同期する
  if (typeof db !== "undefined" && db) {
    db.collection("announcements").orderBy("date", "desc").onSnapshot((snapshot) => {
      loadedAnnouncements = [];
      snapshot.forEach((doc) => {
        loadedAnnouncements.push({ id: doc.id, ...doc.data() });
      });
      // 現在お知らせ管理タブが開いていれば、一覧テーブルをリアルタイム再描画
      if (currentTab === "announcements") {
        renderAnnouncementsTable();
      }
    }, (error) => {
      console.error("Firestore loadedAnnouncements onSnapshot error:", error);
    });

    // Cloud Firestoreからスケジュールデータをリアルタイム(onSnapshot)に監視・同期する
    db.collection("schedules").onSnapshot((snapshot) => {
      loadedSchedules = [];
      snapshot.forEach((doc) => {
        loadedSchedules.push({ id: doc.id, ...doc.data() });
      });
      // 現在スケジュール管理タブが開いていれば、活動予定一覧テーブルをリアルタイム再描画
      if (currentTab === "schedules") {
        renderSchedulesTable();
      }
      // 出席確認タブが開いていれば、活動予定日セレクトボックスを更新
      if (currentTab === "attendance") {
        renderAttendanceSection();
      }
    }, (error) => {
      console.error("Firestore loadedSchedules onSnapshot error:", error);
    });
  }

  setupTabs();
  renderCurrentTabData();
  setupEventHandlers();
});

// ==========================================================
// 1. タブ切り替え制御
// ==========================================================
function setupTabs() {
  const tabs = ["announcements", "schedules", "materials", "logs", "attendance"];
  
  tabs.forEach(tab => {
    const btn = document.getElementById(`tab-btn-${tab}`);
    if (btn) {
      btn.addEventListener("click", () => {
        switchTab(tab);
      });
    }
  });

  switchTab(currentTab); // 初期読み込み
}

function switchTab(tabName) {
  currentTab = tabName;
  const tabs = ["announcements", "schedules", "materials", "logs", "attendance"];

  tabs.forEach(tab => {
    const btn = document.getElementById(`tab-btn-${tab}`);
    const section = document.getElementById(`section-${tab}`);

    if (tab === tabName) {
      // アクティブなタブ
      if (btn) {
        btn.className = "flex-grow md:flex-none px-5 py-3 rounded-xl text-sm font-bold transition-all duration-150 bg-indigo-600 text-white shadow-sm";
      }
      if (section) section.classList.remove("hidden");
    } else {
      // 非アクティブなタブ
      if (btn) {
        btn.className = "flex-grow md:flex-none px-5 py-3 rounded-xl text-sm font-bold transition-all duration-150 text-slate-600 hover:bg-slate-50";
      }
      if (section) section.classList.add("hidden");
    }
  });

  renderCurrentTabData();
}

// 選択中のタブのデータを描画する
function renderCurrentTabData() {
  switch (currentTab) {
    case "announcements":
      renderAnnouncementsTable();
      break;
    case "schedules":
      renderSchedulesTable();
      break;
    case "materials":
      renderMaterialsTable();
      break;
    case "logs":
      renderLogsTable();
      break;
    case "attendance":
      renderAttendanceSection();
      break;
  }
}

// ==========================================================
// 2. イベントハンドラーの一括設定
// ==========================================================
function setupEventHandlers() {
  // --- A. お知らせ ---
  document.getElementById("form-announcement").addEventListener("submit", handleAnnouncementSubmit);
  document.getElementById("btn-cancel-announcement").addEventListener("click", resetAnnouncementForm);

  // --- B. 活動日 ---
  document.getElementById("form-schedule").addEventListener("submit", handleScheduleSubmit);
  document.getElementById("btn-cancel-schedule").addEventListener("click", resetScheduleForm);

  // --- C. 資材 ---
  document.getElementById("form-material").addEventListener("submit", handleMaterialSubmit);
  document.getElementById("btn-cancel-material").addEventListener("click", resetMaterialForm);

  // --- D. 作業ログ & 画像アップロード ---
  document.getElementById("form-log").addEventListener("submit", handleLogSubmit);
  document.getElementById("btn-cancel-log").addEventListener("click", resetLogForm);

  // 画像アップロード時のBase64変換処理
  document.getElementById("log-image-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function (event) {
        loadedImageBase64 = event.target.result;
        // プレビュー表示
        document.getElementById("log-image-preview").src = loadedImageBase64;
        document.getElementById("log-image-preview-container").classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    }
  });

  // プレビュー画像の削除
  document.getElementById("btn-remove-preview-image").addEventListener("click", () => {
    loadedImageBase64 = "";
    document.getElementById("log-image-input").value = "";
    document.getElementById("log-image-preview-container").classList.add("hidden");
    document.getElementById("log-image-preview").src = "";
  });

  // --- E. 出席確認 ---
  document.getElementById("attendance-date-select").addEventListener("change", loadAttendanceForSelectedDate);
  document.getElementById("btn-add-member").addEventListener("click", addNewClassmate);
  document.getElementById("btn-save-attendance").addEventListener("click", saveAttendance);
}


// ==========================================================
// 3. 各カテゴリの CRUD 処理
// ==========================================================

// ----------------------------------------------------------
// 📢 A. お知らせ管理 (Cloud Firestore対応)
// ----------------------------------------------------------
function renderAnnouncementsTable() {
  const data = getFestivalData();
  const tbody = document.getElementById("table-announcements-body");
  tbody.innerHTML = "";

  // Firestoreに接続されている場合は Firestore から取得したキャッシュ、そうでなければ LocalStorage
  const list = (typeof db !== "undefined" && db) ? loadedAnnouncements : (data.announcements || []);

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-4 text-center text-slate-400">登録されたお知らせはありません。</td></tr>`;
    return;
  }

  list.forEach(item => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-50 hover:bg-slate-50/50";
    tr.innerHTML = `
      <td class="py-3 px-2 font-medium">${item.date}</td>
      <td class="py-3 px-2 font-semibold text-slate-800">${item.title}</td>
      <td class="py-3 px-2">${item.important ? '<span class="bg-red-100 text-red-800 text-xs px-2 py-0.5 rounded font-bold border border-red-200">重要</span>' : '通常'}</td>
      <td class="py-3 px-2 text-right">
        <button onclick="editAnnouncement('${item.id}')" class="text-blue-600 hover:text-blue-800 font-bold mr-3 text-xs">編集</button>
        <button onclick="deleteAnnouncement('${item.id}')" class="text-rose-500 hover:text-rose-700 font-bold text-xs">削除</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function handleAnnouncementSubmit(e) {
  e.preventDefault();
  const data = getFestivalData();

  const id = document.getElementById("announcement-id").value;
  const date = document.getElementById("announcement-date").value;
  const title = document.getElementById("announcement-title").value;
  const content = document.getElementById("announcement-content").value;
  const important = document.getElementById("announcement-important").checked;

  const docData = { date, title, content, important };

  if (typeof db !== "undefined" && db) {
    // --- Cloud Firestore への保存処理 ---
    if (id) {
      // 既存お知らせの編集（ドキュメント更新）
      db.collection("announcements").doc(id).update(docData)
        .then(() => {
          resetAnnouncementForm();
        })
        .catch(err => {
          console.error("Firestore update error:", err);
          alert("お知らせの更新に失敗しました。");
        });
    } else {
      // 新規お知らせの追加
      db.collection("announcements").add(docData)
        .then(() => {
          resetAnnouncementForm();
        })
        .catch(err => {
          console.error("Firestore add error:", err);
          alert("お知らせの登録に失敗しました。");
        });
    }
  } else {
    // --- ローカルフォールバック処理 (Firestore未接続時) ---
    if (id) {
      const index = data.announcements.findIndex(item => item.id === id);
      if (index > -1) {
        data.announcements[index] = { id, ...docData };
      }
    } else {
      const newId = "a_" + Date.now();
      data.announcements.unshift({ id: newId, ...docData });
    }
    saveFestivalData(data);
    resetAnnouncementForm();
    renderAnnouncementsTable();
  }
}

window.editAnnouncement = function(id) {
  const data = getFestivalData();
  
  // Firestore キャッシュまたは LocalStorage から該当データを検索
  let item;
  if (typeof db !== "undefined" && db) {
    item = loadedAnnouncements.find(a => a.id === id);
  } else {
    item = data.announcements.find(a => a.id === id);
  }

  if (!item) return;

  document.getElementById("announcement-id").value = item.id;
  document.getElementById("announcement-date").value = item.date;
  document.getElementById("announcement-title").value = item.title;
  document.getElementById("announcement-content").value = item.content;
  document.getElementById("announcement-important").checked = item.important;

  document.getElementById("announcement-form-title").innerText = "📢 お知らせを編集";
  document.getElementById("btn-submit-announcement").innerText = "更新する";
  document.getElementById("btn-cancel-announcement").classList.remove("hidden");
};

window.deleteAnnouncement = function(id) {
  if (!confirm("お知らせを削除してもよろしいですか？")) return;

  if (typeof db !== "undefined" && db) {
    // --- Cloud Firestore からの削除処理 ---
    db.collection("announcements").doc(id).delete()
      .catch(err => {
        console.error("Firestore delete error:", err);
        alert("お知らせの削除に失敗しました。");
      });
  } else {
    // --- ローカルフォールバック処理 ---
    const data = getFestivalData();
    data.announcements = data.announcements.filter(item => item.id !== id);
    saveFestivalData(data);
    renderAnnouncementsTable();
  }
};

function resetAnnouncementForm() {
  document.getElementById("form-announcement").reset();
  document.getElementById("announcement-id").value = "";
  document.getElementById("announcement-form-title").innerText = "📢 新しいお知らせを登録";
  document.getElementById("btn-submit-announcement").innerText = "登録する";
  document.getElementById("btn-cancel-announcement").classList.add("hidden");
}

// ----------------------------------------------------------
// 📅 B. 活動日（スケジュール）管理 (Cloud Firestore対応)
// ----------------------------------------------------------
function renderSchedulesTable() {
  const data = getFestivalData();
  const tbody = document.getElementById("table-schedules-body");
  tbody.innerHTML = "";

  // Firestoreに接続されている場合は Firestore から取得したキャッシュ、そうでなければ LocalStorage
  const list = (typeof db !== "undefined" && db) ? loadedSchedules : (data.schedules || []);

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-400">登録された活動予定はありません。</td></tr>`;
    return;
  }

  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));

  sorted.forEach(item => {
    const attendeesCount = item.attendees ? item.attendees.length : 0;
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-50 hover:bg-slate-50/50";
    tr.innerHTML = `
      <td class="py-3 px-2 font-medium">${item.date}</td>
      <td class="py-3 px-2 font-semibold text-slate-800">${item.title}</td>
      <td class="py-3 px-2 text-xs text-slate-500">${item.time}</td>
      <td class="py-3 px-2">${attendeesCount} / ${item.targetAttendees}人</td>
      <td class="py-3 px-2 text-right">
        <button onclick="editSchedule('${item.id}')" class="text-blue-600 hover:text-blue-800 font-bold mr-3 text-xs">編集</button>
        <button onclick="deleteSchedule('${item.id}')" class="text-rose-500 hover:text-rose-700 font-bold text-xs">削除</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function handleScheduleSubmit(e) {
  e.preventDefault();
  console.log("【調査ログ】活動日登録フォームのサブミットボタンが押されました！");

  const data = getFestivalData();

  const id = document.getElementById("schedule-id").value;
  const date = document.getElementById("schedule-date").value;
  const title = document.getElementById("schedule-title").value;
  const time = document.getElementById("schedule-time").value;
  const description = document.getElementById("schedule-description").value;
  const targetAttendees = parseInt(document.getElementById("schedule-target").value);

  console.log("【調査ログ】取得したフォームデータ:", { id, date, title, time, description, targetAttendees });

  const docData = { date, title, time, description, targetAttendees };

  if (typeof db !== "undefined" && db) {
    // --- Cloud Firestore への保存処理 ---
    if (id) {
      console.log(`【調査ログ】既存活動予定の「編集」処理を実行します。対象ID: ${id}`);
      // 既存の参加者は引き継ぐ
      const item = loadedSchedules.find(s => s.id === id);
      const existingAttendees = item ? (item.attendees || []) : [];
      
      db.collection("schedules").doc(id).update({ ...docData, attendees: existingAttendees })
        .then(() => {
          console.log("Schedule saved to Firestore");
          resetScheduleForm();
        })
        .catch(err => {
          console.error("Firestore schedules update error:", err);
          alert("活動日の更新に失敗しました。");
        });
    } else {
      console.log("【調査ログ】新規活動予定の「追加」処理を実行します。");
      db.collection("schedules").add({ ...docData, attendees: [] })
        .then((docRef) => {
          console.log("Schedule saved to Firestore");
          console.log("作成されたドキュメントID:", docRef.id);
          resetScheduleForm();
        })
        .catch(err => {
          console.error("Firestore schedules add error:", err);
          alert("活動日の登録に失敗しました。");
        });
    }
  } else {
    // --- ローカルフォールバック処理 (Firestore未接続時) ---
    console.log("【調査ログ】db が定義されていない、または無効なため、ローカルフォールバック処理を実行します。");
    if (id) {
      const index = data.schedules.findIndex(item => item.id === id);
      if (index > -1) {
        const existingAttendees = data.schedules[index].attendees || [];
        data.schedules[index] = { id, ...docData, attendees: existingAttendees };
      }
    } else {
      const newId = "s_" + Date.now();
      data.schedules.push({ id: newId, ...docData, attendees: [] });
    }
    saveFestivalData(data);
    resetScheduleForm();
    renderSchedulesTable();
  }
}

window.editSchedule = function(id) {
  const data = getFestivalData();
  
  // Firestore キャッシュまたは LocalStorage から該当データを検索
  let item;
  if (typeof db !== "undefined" && db) {
    item = loadedSchedules.find(s => s.id === id);
  } else {
    item = data.schedules.find(s => s.id === id);
  }

  if (!item) return;

  document.getElementById("schedule-id").value = item.id;
  document.getElementById("schedule-date").value = item.date;
  document.getElementById("schedule-title").value = item.title;
  document.getElementById("schedule-time").value = item.time;
  document.getElementById("schedule-description").value = item.description;
  document.getElementById("schedule-target").value = item.targetAttendees;

  document.getElementById("schedule-form-title").innerText = "📅 活動日を編集";
  document.getElementById("btn-submit-schedule").innerText = "更新する";
  document.getElementById("btn-cancel-schedule").classList.remove("hidden");
};

window.deleteSchedule = function(id) {
  if (!confirm("活動日を削除すると、紐づくクラスメイトの参加予定データも削除されます。よろしいですか？")) return;

  if (typeof db !== "undefined" && db) {
    // --- Cloud Firestore からの削除処理 ---
    db.collection("schedules").doc(id).delete()
      .catch(err => {
        console.error("Firestore schedules delete error:", err);
        alert("活動日の削除に失敗しました。");
      });
  } else {
    // --- ローカルフォールバック処理 ---
    const data = getFestivalData();
    data.schedules = data.schedules.filter(item => item.id !== id);
    saveFestivalData(data);
    renderSchedulesTable();
  }
};

function resetScheduleForm() {
  document.getElementById("form-schedule").reset();
  document.getElementById("schedule-id").value = "";
  document.getElementById("schedule-form-title").innerText = "📅 新しい活動予定を登録";
  document.getElementById("btn-submit-schedule").innerText = "登録する";
  document.getElementById("btn-cancel-schedule").classList.add("hidden");
}

// ----------------------------------------------------------
// 📦 C. 必要資材管理
// ----------------------------------------------------------
function renderMaterialsTable() {
  const data = getFestivalData();
  const tbody = document.getElementById("table-materials-body");
  tbody.innerHTML = "";

  if (data.materials.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-4 text-center text-slate-400">登録された必要資材はありません。</td></tr>`;
    return;
  }

  data.materials.forEach(item => {
    const isShort = item.status === "不足";
    const statusLabel = isShort 
      ? '<span class="bg-rose-100 text-rose-800 text-xs px-2 py-0.5 rounded font-bold">不足</span>' 
      : '<span class="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded font-bold">十分</span>';

    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-50 hover:bg-slate-50/50";
    tr.innerHTML = `
      <td class="py-3 px-2 font-semibold text-slate-800">${item.name}</td>
      <td class="py-3 px-2">${item.needed}</td>
      <td class="py-3 px-2">${item.current}</td>
      <td class="py-3 px-2">${statusLabel}</td>
      <td class="py-3 px-2 text-xs font-semibold text-slate-500">${item.assignedTo || '未定'}</td>
      <td class="py-3 px-2 text-right">
        <button onclick="editMaterial('${item.id}')" class="text-blue-600 hover:text-blue-800 font-bold mr-3 text-xs">編集</button>
        <button onclick="deleteMaterial('${item.id}')" class="text-rose-500 hover:text-rose-700 font-bold text-xs">削除</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function handleMaterialSubmit(e) {
  e.preventDefault();
  const data = getFestivalData();

  const id = document.getElementById("material-id").value;
  const name = document.getElementById("material-name").value;
  const needed = parseInt(document.getElementById("material-needed").value);
  const current = parseInt(document.getElementById("material-current").value);
  const status = document.getElementById("material-status").value;
  const assignedTo = document.getElementById("material-assignee").value;

  if (id) {
    const index = data.materials.findIndex(item => item.id === id);
    if (index > -1) {
      data.materials[index] = { id, name, needed, current, status, assignedTo };
    }
  } else {
    const newId = "m_" + Date.now();
    data.materials.push({ id: newId, name, needed, current, status, assignedTo });
  }

  saveFestivalData(data);
  resetMaterialForm();
  renderMaterialsTable();
}

window.editMaterial = function(id) {
  const data = getFestivalData();
  const item = data.materials.find(m => m.id === id);
  if (!item) return;

  document.getElementById("material-id").value = item.id;
  document.getElementById("material-name").value = item.name;
  document.getElementById("material-needed").value = item.needed;
  document.getElementById("material-current").value = item.current;
  document.getElementById("material-status").value = item.status;
  document.getElementById("material-assignee").value = item.assignedTo || "";

  document.getElementById("material-form-title").innerText = "📦 資材情報を編集";
  document.getElementById("btn-submit-material").innerText = "更新する";
  document.getElementById("btn-cancel-material").classList.remove("hidden");
};

window.deleteMaterial = function(id) {
  if (!confirm("資材データを削除してもよろしいですか？")) return;
  const data = getFestivalData();
  data.materials = data.materials.filter(item => item.id !== id);
  saveFestivalData(data);
  renderMaterialsTable();
};

function resetMaterialForm() {
  document.getElementById("form-material").reset();
  document.getElementById("material-id").value = "";
  document.getElementById("material-form-title").innerText = "📦 資材を新しく登録";
  document.getElementById("btn-submit-material").innerText = "登録する";
  document.getElementById("btn-cancel-material").classList.add("hidden");
}

// ----------------------------------------------------------
// 📝 D. 作業ログ（活動記録）投稿・編集
// ----------------------------------------------------------
function renderLogsTable() {
  const data = getFestivalData();
  const tbody = document.getElementById("table-logs-body");
  tbody.innerHTML = "";

  if (data.logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-4 text-center text-slate-400">投稿された作業ログはありません。</td></tr>`;
    return;
  }

  const sorted = [...data.logs].sort((a, b) => b.date.localeCompare(a.date));

  sorted.forEach(item => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-50 hover:bg-slate-50/50";
    tr.innerHTML = `
      <td class="py-3 px-2 font-medium">${item.date}</td>
      <td class="py-3 px-2 font-semibold text-slate-800">${item.title}</td>
      <td class="py-3 px-2 text-xs">${item.image ? '<span class="text-green-600 font-bold">あり</span>' : 'なし'}</td>
      <td class="py-3 px-2 text-right">
        <button onclick="editLog('${item.id}')" class="text-blue-600 hover:text-blue-800 font-bold mr-3 text-xs">編集</button>
        <button onclick="deleteLog('${item.id}')" class="text-rose-500 hover:text-rose-700 font-bold text-xs">削除</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function handleLogSubmit(e) {
  e.preventDefault();
  const data = getFestivalData();

  const id = document.getElementById("log-id").value;
  const date = document.getElementById("log-date").value;
  const title = document.getElementById("log-title").value;
  const content = document.getElementById("log-content").value;
  const nextSchedule = document.getElementById("log-next-schedule").value;

  if (id) {
    const index = data.logs.findIndex(item => item.id === id);
    if (index > -1) {
      // 既存ログの編集。画像ファイルが新しく設定されていない場合は、元の画像データを引き継ぐ
      const originalImage = data.logs[index].image || "";
      const finalImage = loadedImageBase64 ? loadedImageBase64 : originalImage;
      
      data.logs[index] = { id, date, title, content, nextSchedule, image: finalImage };
    }
  } else {
    // 新規ログ投稿
    const newId = "l_" + Date.now();
    data.logs.unshift({ id: newId, date, title, content, nextSchedule, image: loadedImageBase64 });
  }

  saveFestivalData(data);
  resetLogForm();
  renderLogsTable();
}

window.editLog = function(id) {
  const data = getFestivalData();
  const item = data.logs.find(l => l.id === id);
  if (!item) return;

  document.getElementById("log-id").value = item.id;
  document.getElementById("log-date").value = item.date;
  document.getElementById("log-title").value = item.title;
  document.getElementById("log-content").value = item.content;
  document.getElementById("log-next-schedule").value = item.nextSchedule || "";

  if (item.image) {
    loadedImageBase64 = item.image;
    document.getElementById("log-image-preview").src = item.image;
    document.getElementById("log-image-preview-container").classList.remove("hidden");
  } else {
    loadedImageBase64 = "";
    document.getElementById("log-image-preview-container").classList.add("hidden");
    document.getElementById("log-image-preview").src = "";
  }

  document.getElementById("log-form-title").innerText = "✍ 作業ログを編集";
  document.getElementById("btn-submit-log").innerText = "更新する";
  document.getElementById("btn-cancel-log").classList.remove("hidden");
};

window.deleteLog = function(id) {
  if (!confirm("作業ログを削除してもよろしいですか？")) return;
  const data = getFestivalData();
  data.logs = data.logs.filter(item => item.id !== id);
  saveFestivalData(data);
  renderLogsTable();
};

function resetLogForm() {
  document.getElementById("form-log").reset();
  document.getElementById("log-id").value = "";
  loadedImageBase64 = "";
  document.getElementById("log-image-preview-container").classList.add("hidden");
  document.getElementById("log-image-preview").src = "";
  document.getElementById("log-form-title").innerText = "✍ 作業ログを投稿する";
  document.getElementById("btn-submit-log").innerText = "ログを投稿する";
  document.getElementById("btn-cancel-log").classList.add("hidden");
}

// ----------------------------------------------------------
// ✓ E. 出席確認 (Cloud Firestoreスケジュール連携)
// ----------------------------------------------------------
function renderAttendanceSection() {
  const data = getFestivalData();
  const select = document.getElementById("attendance-date-select");
  
  // セレクトボックスの初期化（日付選択肢）
  select.innerHTML = `<option value="">-- 活動予定日を選択してください --</option>`;
  
  // Firestoreに接続されている場合は Firestore から取得したキャッシュ、そうでなければ LocalStorage
  const schedulesList = (typeof db !== "undefined" && db) ? loadedSchedules : (data.schedules || []);

  // 日付順にソートして追加
  const sortedSchedules = [...schedulesList].sort((a, b) => a.date.localeCompare(b.date));
  
  sortedSchedules.forEach(shed => {
    const opt = document.createElement("option");
    opt.value = shed.date;
    opt.textContent = `${shed.date} （${shed.title}）`;
    select.appendChild(opt);
  });

  // 日付選択中の場合は再描画
  loadAttendanceForSelectedDate();
}

function loadAttendanceForSelectedDate() {
  const selectedDate = document.getElementById("attendance-date-select").value;
  const listArea = document.getElementById("attendance-list-area");
  
  if (!selectedDate) {
    listArea.classList.add("hidden");
    return;
  }

  listArea.classList.remove("hidden");

  // クラス名簿をLocalStorageから読み込み
  const members = JSON.parse(localStorage.getItem(MEMBERS_STORAGE_KEY)) || DEFAULT_MEMBERS;
  
  // 当日の出席データ取得
  const data = getFestivalData();
  const attendedList = (data.attendance && data.attendance[selectedDate]) || [];

  const container = document.getElementById("attendance-checkbox-container");
  container.innerHTML = "";

  // 名簿順にソートしてチェックボックスを配置
  const sortedMembers = [...members].sort();

  sortedMembers.forEach(name => {
    const isChecked = attendedList.includes(name);
    
    const wrapper = document.createElement("label");
    // チェックボックスがONの場合にエフェクト
    wrapper.className = `flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer select-none transition-all hover:bg-slate-50 ${isChecked ? 'bg-indigo-50/50 border-indigo-200 text-indigo-900' : 'bg-white text-slate-700'}`;
    
    wrapper.innerHTML = `
      <input type="checkbox" name="attendance-member-check" value="${name}" ${isChecked ? 'checked' : ''} class="w-5 h-5 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500" onchange="toggleCheckboxStyle(this)">
      <span class="font-bold text-sm">👤 ${name}</span>
    `;

    container.appendChild(wrapper);
  });
}

// チェックボックスのスタイルを動的に変更する補助関数
window.toggleCheckboxStyle = function(checkbox) {
  const label = checkbox.closest("label");
  if (checkbox.checked) {
    label.className = "flex items-center gap-3 p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 text-indigo-900 cursor-pointer select-none transition-all hover:bg-slate-50";
  } else {
    label.className = "flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 cursor-pointer select-none transition-all hover:bg-slate-50";
  }
};

// クラス名簿に新しい人を追加する
function addNewClassmate() {
  const input = document.getElementById("attendance-new-name");
  const name = input.value.trim();

  if (!name) return;

  const members = JSON.parse(localStorage.getItem(MEMBERS_STORAGE_KEY)) || DEFAULT_MEMBERS;

  if (members.includes(name)) {
    alert("その名前はすでに名簿に登録されています。");
    return;
  }

  members.push(name);
  localStorage.setItem(MEMBERS_STORAGE_KEY, JSON.stringify(members));
  input.value = "";
  
  // 再読み込み
  loadAttendanceForSelectedDate();
}

// 当日の出席確認を保存する
function saveAttendance() {
  const selectedDate = document.getElementById("attendance-date-select").value;
  if (!selectedDate) return;

  // チェックされている名前の収集
  const checkedBoxes = document.querySelectorAll('input[name="attendance-member-check"]:checked');
  const checkedNames = Array.from(checkedBoxes).map(cb => cb.value);

  const data = getFestivalData();
  
  // 出席データオブジェクトの初期化確認
  if (!data.attendance) {
    data.attendance = {};
  }

  // 該当日の出席リストを上書き
  data.attendance[selectedDate] = checkedNames;

  saveFestivalData(data);
  alert(`${selectedDate} の出席情報を保存しました！`);
  loadAttendanceForSelectedDate();
}
