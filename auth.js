/**
 * سیستم احراز هویت ساده سمت کلاینت
 * ⚠️ فقط برای ابزارهای داخلی — امنیت واقعی نیاز به بک‌اند دارد
 */
(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════
  // تنظیمات — این‌ها را عوض کنید
  // ═══════════════════════════════════════════════════════════
  const AUTH_CONFIG = {
    // نام کاربری و رمز عبور (بعد از تغییر، فایل را ذخیره کنید)
    USERS: [
      { username: 'admin',  password: 'admin1234',  displayName: 'مدیر سیستم',  role: 'admin' },
      { username: 'dev',    password: 'dev1234',    displayName: 'توسعه‌دهنده', role: 'user'  }
    ],
    STORAGE_KEY: 'devtools_auth_session',
    SESSION_HOURS: 8,          // مدت اعتبار نشست (ساعت)
    LOGIN_PAGE: 'login.html',  // صفحه لاگین
    HOME_PAGE: 'index.html'    // صفحه اصلی بعد از لاگین
  };

  // ═══════════════════════════════════════════════════════════
  // توابع اصلی
  // ═══════════════════════════════════════════════════════════

  /** بررسی لاگین بودن کاربر */
  function isLoggedIn() {
    try {
      const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_KEY);
      if (!raw) return false;
      const session = JSON.parse(raw);
      if (!session || !session.username || !session.expiresAt) return false;
      // بررسی انقضا
      if (Date.now() > session.expiresAt) {
        localStorage.removeItem(AUTH_CONFIG.STORAGE_KEY);
        return false;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /** دریافت اطلاعات کاربر فعلی */
  function getCurrentUser() {
    if (!isLoggedIn()) return null;
    try {
      const session = JSON.parse(localStorage.getItem(AUTH_CONFIG.STORAGE_KEY));
      return {
        username: session.username,
        displayName: session.displayName,
        role: session.role,
        loginAt: session.loginAt,
        expiresAt: session.expiresAt
      };
    } catch (e) {
      return null;
    }
  }

  /** تلاش برای ورود — خروجی: {ok:true, user} یا {ok:false, error} */
  function login(username, password, rememberMe) {
    username = String(username || '').trim();
    password = String(password || '');

    if (!username || !password) {
      return { ok: false, error: 'نام کاربری و رمز عبور را وارد کنید' };
    }

    const user = AUTH_CONFIG.USERS.find(
      u => u.username.toLowerCase() === username.toLowerCase() && u.password === password
    );

    if (!user) {
      return { ok: false, error: 'نام کاربری یا رمز عبور اشتباه است' };
    }

    const now = Date.now();
    const hours = rememberMe ? AUTH_CONFIG.SESSION_HOURS * 7 : AUTH_CONFIG.SESSION_HOURS;
    const session = {
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      loginAt: now,
      expiresAt: now + hours * 60 * 60 * 1000
    };
    localStorage.setItem(AUTH_CONFIG.STORAGE_KEY, JSON.stringify(session));
    return { ok: true, user: session };
  }

  /** خروج */
  function logout() {
    localStorage.removeItem(AUTH_CONFIG.STORAGE_KEY);
    // اگر کوکی/چیز دیگری داری، اینجا پاک کن
  }

  /** محافظت از صفحه — اگر لاگین نبود، ریدایرکت به لاگین */
  function requireAuth() {
    // اگر خودمان در صفحه لاگین هستیم، کاری نکن
    if (window.location.pathname.endsWith(AUTH_CONFIG.LOGIN_PAGE)) return;

    if (!isLoggedIn()) {
      // ذخیره آدرس فعلی برای بازگشت بعد از لاگین
      const redirect = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(AUTH_CONFIG.LOGIN_PAGE + '?redirect=' + redirect);
      // توقف اجرای اسکریپت‌های بعدی
      throw new Error('AUTH_REQUIRED_REDIRECT');
    }
  }

  // ═══════════════════════════════════════════════════════════
  // ساخت هدر کاربر (قابل تزریق در هر صفحه)
  // ═══════════════════════════════════════════════════════════

  /**
   * یک نوار بالای صفحه می‌سازد که نام کاربر و دکمه خروج دارد.
   * @param {string} targetId - شناسه المانی که هدر در آن تزریق شود
   */
  function injectUserBar(targetId) {
    const target = document.getElementById(targetId);
    if (!target) return;
    const user = getCurrentUser();
    if (!user) return;

    const bar = document.createElement('div');
    bar.className = 'auth-user-bar';
    bar.innerHTML = `
      <span class="auth-user-name">👤 ${escapeHtml(user.displayName || user.username)}</span>
      <button class="auth-logout-btn" type="button">🚪 خروج</button>
    `;
    bar.querySelector('.auth-logout-btn').addEventListener('click', function() {
      if (confirm('از حساب کاربری خارج می‌شوید؟')) {
        logout();
        window.location.replace(AUTH_CONFIG.LOGIN_PAGE);
      }
    });
    target.prepend(bar);
  }

  function escapeHtml(s) {
    const d = document.createElement('div');
    d.textContent = String(s);
    return d.innerHTML;
  }

  // ═══════════════════════════════════════════════════════════
  // استایل مشترک — یک‌بار تزریق می‌شود
  // ═══════════════════════════════════════════════════════════
  function injectStyles() {
    if (document.getElementById('auth-shared-styles')) return;
    const style = document.createElement('style');
    style.id = 'auth-shared-styles';
    style.textContent = `
      .auth-user-bar {
        display: flex; align-items: center; justify-content: space-between;
        gap: 12px; flex-wrap: wrap;
        background: #f1f5f9; border: 1px solid #e2e8f0;
        border-radius: 12px; padding: 8px 16px;
        margin-bottom: 16px;
        font-size: 0.85rem;
      }
      .auth-user-name { font-weight: 700; color: #334155; }
      .auth-logout-btn {
        background: #fee2e2; color: #b91c1c;
        border: none; border-radius: 8px;
        padding: 6px 14px; font-family: inherit;
        font-size: 0.8rem; font-weight: 700; cursor: pointer;
        transition: 0.2s;
      }
      .auth-logout-btn:hover { background: #dc2626; color: white; }
    `;
    document.head.appendChild(style);
  }

  // ═══════════════════════════════════════════════════════════
  // API عمومی
  // ═══════════════════════════════════════════════════════════
  window.Auth = {
    config: AUTH_CONFIG,
    isLoggedIn,
    getCurrentUser,
    login,
    logout,
    requireAuth,
    injectUserBar,
    injectStyles
  };

  // تزریق خودکار استایل
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectStyles);
  } else {
    injectStyles();
  }
})();