// Side Bar Active
const sidebar = document.querySelector('.sidebar');
const toggleBtn = document.querySelector('.toggle-btn');

if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('active');
    });
}

// Global Settings Object
const settings = {
    userAccount: {
      name: '',
      email: '',
      phone: '',
      profilePicture: '',
    },
    password: {
      current: '',
      new: '',
    },
    security: {
      twoFactorAuth: false,
      loginActivity: [],
    },
    notifications: {
      email: false,
      sms: false,
      push: false,
    },
    languageRegion: {
      language: 'en',
      timeZone: '',
      currency: '',
    },
    appearance: {
      theme: 'light',
      fontSize: 16,
    },
    paymentBilling: {
      billingAddress: '',
      transactions: [],
    },
    general: {
      siteLanguage: 'en',
      dateTimeFormat: '',
      customURL: '',
    },
  };
  
  // DOM Elements
  const userName = document.getElementById('userName');
  const userEmail = document.getElementById('userEmail');
  const userPhone = document.getElementById('userPhone');
  const profilePicture = document.getElementById('profilePicture');
  const currentPassword = document.getElementById('current-password');
  const newPassword = document.getElementById('new-password');
  const confirmPassword = document.getElementById('confirm-password');
  const twoFactorAuth = document.getElementById('twoFactorAuth');
  const emailNotifications = document.getElementById('emailNotifications');
  const smsAlerts = document.getElementById('smsAlerts');
  const pushNotifications = document.getElementById('pushNotifications');
  const language = document.getElementById('language');
  const timeZone = document.getElementById('timeZone');
  const currency = document.getElementById('currency');
  const fontSize = document.getElementById('fontSize');
  const themeOptions = document.getElementsByName('theme');
  const billingAddress = document.getElementById('billingAddress');
  const siteLanguage = document.getElementById('siteLanguage');
  const dateTimeFormat = document.getElementById('dateTimeFormat');
  const customURL = document.getElementById('customURL');
  const saveSettingsBtn = document.getElementById('save-settings-btn');
  
  function applyAppearanceSettings() {
    // Change theme
    const checkedTheme = [...themeOptions].find((theme) => theme.checked);
    const selectedTheme = checkedTheme ? checkedTheme.value : 'light';
    document.body.className = selectedTheme === 'dark' ? 'dark-theme' : 'light-theme';
  
    // Update font size
    const fontSizeValue = parseInt(fontSize.value, 10) || 16;
    document.body.style.fontSize = `${fontSizeValue}px`;
  }
  
  function saveSettings() {
    // Update settings object with current values (browser-local settings storage)
    settings.userAccount.name = userName ? userName.value : '';
    settings.userAccount.email = userEmail ? userEmail.value : '';
    settings.userAccount.phone = userPhone ? userPhone.value : '';
    settings.userAccount.profilePicture = (profilePicture && profilePicture.files[0]) ? profilePicture.files[0].name : settings.userAccount.profilePicture;
  
    settings.security.twoFactorAuth = Boolean(twoFactorAuth && twoFactorAuth.checked);
  
    settings.notifications.email = Boolean(emailNotifications && emailNotifications.checked);
    settings.notifications.sms = Boolean(smsAlerts && smsAlerts.checked);
    settings.notifications.push = Boolean(pushNotifications && pushNotifications.checked);
  
    settings.languageRegion.language = language ? language.value : 'en';
    settings.languageRegion.timeZone = timeZone ? timeZone.value : '';
    settings.languageRegion.currency = currency ? currency.value : '';
  
    const checkedTheme = [...themeOptions].find((theme) => theme.checked);
    settings.appearance.theme = checkedTheme ? checkedTheme.value : 'light';
    settings.appearance.fontSize = parseInt(fontSize.value, 10) || 16;
  
    settings.paymentBilling.billingAddress = billingAddress ? billingAddress.value : '';
  
    settings.general.siteLanguage = siteLanguage ? siteLanguage.value : 'en';
    settings.general.dateTimeFormat = dateTimeFormat ? dateTimeFormat.value : '';
    settings.general.customURL = customURL ? customURL.value : '';
  
    // Persist non-password preferences locally in browser storage
    localStorage.setItem('yardSettings', JSON.stringify(settings));
    alert('Settings saved locally in browser storage (backend settings persistence not configured).');
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem('yardSettings') || 'null');
      if (!saved) return;
      if (userName && saved.userAccount) userName.value = saved.userAccount.name || '';
      if (userEmail && saved.userAccount) userEmail.value = saved.userAccount.email || '';
      if (userPhone && saved.userAccount) userPhone.value = saved.userAccount.phone || '';
      if (twoFactorAuth && saved.security) twoFactorAuth.checked = Boolean(saved.security.twoFactorAuth);
      if (emailNotifications && saved.notifications) emailNotifications.checked = Boolean(saved.notifications.email);
      if (smsAlerts && saved.notifications) smsAlerts.checked = Boolean(saved.notifications.sms);
      if (pushNotifications && saved.notifications) pushNotifications.checked = Boolean(saved.notifications.push);
      if (language && saved.languageRegion) language.value = saved.languageRegion.language || 'en';
      if (timeZone && saved.languageRegion) timeZone.value = saved.languageRegion.timeZone || '';
      if (currency && saved.languageRegion) currency.value = saved.languageRegion.currency || '';
      if (billingAddress && saved.paymentBilling) billingAddress.value = saved.paymentBilling.billingAddress || '';
      if (siteLanguage && saved.general) siteLanguage.value = saved.general.siteLanguage || 'en';
      if (dateTimeFormat && saved.general) dateTimeFormat.value = saved.general.dateTimeFormat || '';
      if (customURL && saved.general) customURL.value = saved.general.customURL || '';
      if (saved.appearance) {
        if (fontSize) fontSize.value = saved.appearance.fontSize || 16;
        [...themeOptions].forEach((opt) => {
          opt.checked = opt.value === (saved.appearance.theme || 'light');
        });
      }
      applyAppearanceSettings();
    } catch (_) {
      // Ignore malformed stored settings
    }
  }
  loadSettings();
  
  function resetPassword() {
    if (!newPassword.value) {
      alert('Please enter a new password.');
      return;
    }
    if (newPassword.value !== confirmPassword.value) {
      alert('New password and confirm password do not match!');
      return;
    }
    settings.password.current = currentPassword.value;
    settings.password.new = newPassword.value;
  
    alert('Local settings preview updated only — use Forgot Password or backend auth to change account password.');
  }
  
  // Event Listeners
  saveSettingsBtn.addEventListener('click', () => {
    applyAppearanceSettings();
    saveSettings();
  });
  
  document.getElementById('change-password-btn').addEventListener('click', resetPassword);
  
  // Apply appearance settings immediately on theme or font size change
  [...themeOptions].forEach((option) =>
    option.addEventListener('change', applyAppearanceSettings)
  );
  fontSize.addEventListener('input', applyAppearanceSettings);
  
  // Simulate view login activity
  document.getElementById('view-login-activity').addEventListener('click', () => {
    alert('Login activity: Feature coming soon!');
  });
  
  // Simulate transaction history
  document.getElementById('viewTransactions').addEventListener('click', () => {
    alert('Transaction history: Feature coming soon!');
  });
  
  // Simulate manage payment methods
  document.getElementById('managePayments').addEventListener('click', () => {
    alert('Manage payment methods: Feature coming soon!');
  });
  