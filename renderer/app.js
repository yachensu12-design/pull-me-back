let messages = [];
let currentIndex = 0;
let shownIndices = [];
let remainingIndices = [];
let history = [];
let isLoaded = false;
let pushTimer = null;
let pushInterval = 60 * 60 * 1000;
let settings = {};
let favorites = [];

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function initPool() {
  remainingIndices = shuffle([...Array(messages.length).keys()]);
  shownIndices = [];
}

async function loadSettings() {
  try {
    settings = await window.electronAPI.readSettings();
    pushInterval = (settings.pushInterval || 60) * 60 * 1000;

    document.getElementById('intervalSelect').value = settings.pushInterval || 60;
    document.getElementById('opacitySlider').value = settings.opacity || 100;
    document.getElementById('opacityValue').textContent = (settings.opacity || 100) + '%';
    document.getElementById('notificationToggle').checked = settings.notificationEnabled !== false;
    document.getElementById('autoStartToggle').checked = settings.autoStart || false;
    document.getElementById('quietHoursToggle').checked = settings.quietHours?.enabled || false;
    document.getElementById('quietStart').value = settings.quietHours?.start || '23:00';
    document.getElementById('quietEnd').value = settings.quietHours?.end || '08:00';

    updateQuietHoursInputs();

    if (settings.opacity) {
      window.electronAPI.setWindowOpacity(settings.opacity);
    }

    console.log('设置已加载:', settings);
  } catch (error) {
    console.error('加载设置失败:', error);
  }
}

async function loadFavorites() {
  try {
    const data = await window.electronAPI.readFavorites();
    favorites = data.favorites || [];
    updateFavoriteButton();
    console.log('收藏已加载:', favorites.length, '条');
  } catch (error) {
    console.error('加载收藏失败:', error);
    favorites = [];
  }
}

async function saveSettings() {
  try {
    await window.electronAPI.saveSettings(settings);
    console.log('设置已保存');
  } catch (error) {
    console.error('保存设置失败:', error);
  }
}

async function saveFavorites() {
  try {
    await window.electronAPI.saveFavorites({ favorites });
    console.log('收藏已保存');
  } catch (error) {
    console.error('保存收藏失败:', error);
  }
}

async function loadMessages() {
  try {
    const data = await window.electronAPI.readMessages();
    messages = data.messages || [];
    console.log('加载了', messages.length, '条语句');
    if (messages.length > 0 && !isLoaded) {
      isLoaded = true;
      initPool();
      await loadSettings();
      await loadFavorites();
      showNextMessage();
      startPushTimer();
    }
  } catch (error) {
    console.error('加载失败:', error);
  }
}

function isQuietHours() {
  if (!settings.quietHours?.enabled) return false;

  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  const [startHour, startMin] = settings.quietHours.start.split(':').map(Number);
  const [endHour, endMin] = settings.quietHours.end.split(':').map(Number);
  const startTime = startHour * 60 + startMin;
  const endTime = endHour * 60 + endMin;

  if (startTime < endTime) {
    return currentTime >= startTime && currentTime < endTime;
  } else {
    return currentTime >= startTime || currentTime < endTime;
  }
}

function showMessage(index, animate = true) {
  if (messages.length === 0) return;

  const message = messages[index];
  const textEl = document.querySelector('.message-text');
  const imgEl = document.getElementById('illustration');

  if (animate) {
    textEl.style.transition = 'all 300ms ease';
    textEl.style.opacity = '0';
    textEl.style.transform = 'translateX(-20px)';

    imgEl.classList.add('fade-out');

    setTimeout(() => {
      currentIndex = index;
      textEl.textContent = message.text;
      updateIllustration(message.illustration);

      textEl.style.transform = 'translateX(20px)';

      setTimeout(() => {
        textEl.style.transition = 'all 300ms ease';
        textEl.style.opacity = '1';
        textEl.style.transform = 'translateX(0)';
      }, 50);

      history.push(currentIndex);
      if (history.length > 50) history.shift();

      updateFavoriteButton();
      console.log('显示第', currentIndex + 1, '条 [', message.category, ']:', message.text.substring(0, 20) + '...');
    }, 300);
  } else {
    currentIndex = index;
    textEl.textContent = message.text;
    updateIllustration(message.illustration);
    history.push(currentIndex);
    if (history.length > 50) history.shift();
    updateFavoriteButton();
  }
}

function updateIllustration(illustrationName) {
  const imgEl = document.getElementById('illustration');
  const newSrc = `assets/illustrations/${illustrationName}.svg`;

  if (imgEl.src.endsWith(newSrc)) {
    imgEl.classList.remove('fade-out');
    return;
  }

  imgEl.src = newSrc;
  imgEl.onload = () => {
    imgEl.classList.remove('fade-out');
  };
}

function showNextMessage(isAutoPush = false) {
  console.log(isAutoPush ? '自动推送下一条' : '点击下一条');
  if (messages.length === 0) {
    console.log('语句库为空');
    return;
  }

  if (isAutoPush && isQuietHours()) {
    console.log('免打扰时段，跳过推送');
    return;
  }

  if (remainingIndices.length === 0) {
    console.log('所有语句已显示，重新洗牌');
    initPool();
  }

  const nextIndex = remainingIndices.pop();
  shownIndices.push(nextIndex);
  showMessage(nextIndex);

  if (isAutoPush && settings.notificationEnabled !== false) {
    const message = messages[nextIndex];
    window.electronAPI.showNotification({
      title: '拉我一把',
      body: message.short
    });
  }
}

function showPrevMessage() {
  console.log('点击上一条');
  if (history.length < 2) {
    console.log('没有上一条历史');
    return;
  }

  history.pop();
  const prevIndex = history[history.length - 1];
  showMessage(prevIndex);
}

function toggleFavorite() {
  if (messages.length === 0) return;

  const messageId = messages[currentIndex].id;
  const index = favorites.indexOf(messageId);

  if (index > -1) {
    favorites.splice(index, 1);
    console.log('取消收藏:', messageId);
  } else {
    favorites.push(messageId);
    console.log('添加收藏:', messageId);
  }

  updateFavoriteButton();
  saveFavorites();
}

function updateFavoriteButton() {
  const btn = document.getElementById('favoriteBtn');
  if (!btn || messages.length === 0) return;

  const messageId = messages[currentIndex].id;
  if (favorites.includes(messageId)) {
    btn.textContent = '已收藏';
    btn.classList.add('active');
  } else {
    btn.textContent = '收藏';
    btn.classList.remove('active');
  }
}

function startPushTimer() {
  if (pushTimer) {
    clearInterval(pushTimer);
  }

  console.log('启动定时推送，间隔:', pushInterval / 60000, '分钟');
  pushTimer = setInterval(() => {
    showNextMessage(true);
  }, pushInterval);
}

function openSettings() {
  document.getElementById('settingsPanel').classList.remove('hidden');
}

function closeSettings() {
  document.getElementById('settingsPanel').classList.add('hidden');
}

function updateQuietHoursInputs() {
  const enabled = document.getElementById('quietHoursToggle').checked;
  const inputs = document.getElementById('quietHoursInputs');
  if (enabled) {
    inputs.classList.add('active');
  } else {
    inputs.classList.remove('active');
  }
}

function bindWindowControls() {
  document.getElementById('minimizeBtn').addEventListener('click', () => {
    window.electronAPI.minimizeWindow();
  });

  document.getElementById('closeBtn').addEventListener('click', () => {
    window.electronAPI.closeWindow();
  });
}

function bindSettingsEvents() {
  document.getElementById('settingsBtn').addEventListener('click', openSettings);
  document.getElementById('closeSettings').addEventListener('click', closeSettings);

  document.getElementById('intervalSelect').addEventListener('change', (e) => {
    settings.pushInterval = parseInt(e.target.value);
    pushInterval = settings.pushInterval * 60 * 1000;
    startPushTimer();
    saveSettings();
  });

  document.getElementById('opacitySlider').addEventListener('input', (e) => {
    const value = parseInt(e.target.value);
    document.getElementById('opacityValue').textContent = value + '%';
    settings.opacity = value;
    window.electronAPI.setWindowOpacity(value);
    saveSettings();
  });

  document.getElementById('notificationToggle').addEventListener('change', (e) => {
    settings.notificationEnabled = e.target.checked;
    saveSettings();
  });

  document.getElementById('autoStartToggle').addEventListener('change', (e) => {
    settings.autoStart = e.target.checked;
    window.electronAPI.setAutoStart(e.target.checked);
    saveSettings();
  });

  document.getElementById('quietHoursToggle').addEventListener('change', (e) => {
    settings.quietHours = settings.quietHours || {};
    settings.quietHours.enabled = e.target.checked;
    updateQuietHoursInputs();
    saveSettings();
  });

  document.getElementById('quietStart').addEventListener('change', (e) => {
    settings.quietHours = settings.quietHours || {};
    settings.quietHours.start = e.target.value;
    saveSettings();
  });

  document.getElementById('quietEnd').addEventListener('change', (e) => {
    settings.quietHours = settings.quietHours || {};
    settings.quietHours.end = e.target.value;
    saveSettings();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM 加载完成');
  loadMessages();

  document.getElementById('nextBtn').addEventListener('click', () => showNextMessage(false));
  document.getElementById('prevBtn').addEventListener('click', showPrevMessage);
  document.getElementById('favoriteBtn').addEventListener('click', toggleFavorite);

  bindWindowControls();
  bindSettingsEvents();
});
