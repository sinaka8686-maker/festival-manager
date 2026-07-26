// 共通のデータ管理とユーティリティ関数

const STORAGE_KEY = "festival_manager_data";
const USER_KEY = "festival_manager_current_user";
const VERSION_KEY = "festival_manager_version";
const CURRENT_VERSION = "2.0"; // Ver.2でデータ構成をリセットするためのバージョン管理

// ページ読み込み時にバージョンの確認と自動リセットを行う
(function initVersionCheck() {
  const savedVersion = localStorage.getItem(VERSION_KEY);
  if (savedVersion !== CURRENT_VERSION) {
    // バージョンが異なる、または初回の場合は古いデータをクリア
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("festival_manager_class_members");
    localStorage.removeItem("festival_manager_current_user");
    localStorage.removeItem("festival_manager_is_admin"); // 管理者認証情報もリセット
    localStorage.setItem(VERSION_KEY, CURRENT_VERSION);
  }
})();

// LocalStorageからデータを取得する（なければ初期データを保存して返す）
function getFestivalData() {
  const localData = localStorage.getItem(STORAGE_KEY);
  if (!localData) {
    // mock-data.js で定義されている DEFAULT_FESTIVAL_DATA を使う
    saveFestivalData(DEFAULT_FESTIVAL_DATA);
    return DEFAULT_FESTIVAL_DATA;
  }
  return JSON.parse(localData);
}

// LocalStorageにデータを保存する
function saveFestivalData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// 現在の操作ユーザー名を取得する
function getCurrentUser() {
  return localStorage.getItem(USER_KEY) || "";
}

// 現在の操作ユーザー名を保存する
function setCurrentUser(name) {
  localStorage.setItem(USER_KEY, name.trim());
}

// 共通ヘッダー・ナビゲーションをHTMLに挿入する関数
function insertCommonHeader(activePage) {
  const headerContainer = document.getElementById("common-header");
  if (!headerContainer) return;

  const currentUser = getCurrentUser();
  const userNameDisplay = currentUser 
    ? `<span class="bg-blue-100 text-blue-800 text-sm font-medium px-3 py-1.5 rounded-full mr-2">👤 ${currentUser}さん</span>` 
    : `<span class="text-gray-500 text-sm mr-2">未設定</span>`;

  headerContainer.innerHTML = `
    <header class="bg-white shadow-md">
      <div class="max-w-6xl mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between">
        <!-- ロゴ / タイトル -->
        <a href="index.html" class="flex items-center space-x-2 mb-4 md:mb-0">
          <span class="text-2xl font-black bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            文化祭運営サイト
          </span>
          <span class="bg-indigo-100 text-indigo-800 text-xs font-semibold px-2 py-0.5 rounded">Ver 2.0</span>
        </a>

        <!-- ナビゲーションメニュー -->
        <nav class="flex flex-wrap gap-2 md:gap-4 items-center mb-4 md:mb-0">
          <a href="index.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePage === 'home' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}">ホーム</a>
          <a href="schedule.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePage === 'schedule' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}">スケジュール</a>
          <a href="log.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePage === 'log' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}">作業ログ</a>
          <a href="admin.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePage === 'admin' ? 'bg-indigo-600 text-white' : 'text-indigo-600 hover:bg-indigo-50'}">委員専用</a>
        </nav>

        <!-- ユーザー表示 & 変更 -->
        <div class="flex items-center space-x-2">
          ${userNameDisplay}
          <button id="header-user-btn" class="text-xs text-blue-600 hover:text-blue-800 underline font-medium focus:outline-none">
            ${currentUser ? '変更' : '名前を設定'}
          </button>
        </div>
      </div>
    </header>
  `;

  // ユーザー名変更ボタンのイベント
  document.getElementById("header-user-btn").addEventListener("click", () => {
    const name = prompt("あなたの名前を入力してください（例：山田太郎）:", currentUser);
    if (name !== null) {
      if (name.trim() === "") {
        localStorage.removeItem(USER_KEY);
      } else {
        setCurrentUser(name);
      }
      location.reload(); // ページをリロードして反映
    }
  });
}

// ユーザー名が未設定のときに設定を促すダイアログ（各ページロード時に呼ぶ用）
function ensureUserIsSet() {
  if (!getCurrentUser()) {
    const name = prompt("このサイトの機能を利用するには、まずお名前を入力してください（例：山田太郎）：");
    if (name && name.trim()) {
      setCurrentUser(name);
      location.reload();
      return true;
    }
    return false;
  }
  return true;
}
