// Bundled translations only. Language changes never reload the page or store photos.
export const MESSAGES = Object.freeze({
  'meta.description': ['월별 사진 12장으로 만드는 2016 아이폰 감성의 2026 리캡. 무료, 로그인과 워터마크 없이 브라우저 안에서 만드세요.', 'Turn 12 monthly photos into a 2026 recap with the feel of a 2016 iPhone. Free, private, and watermark-free. Made in your browser.'],
  'intro.title': ['올해의 순간에, 그때의 감성을.', 'This year’s moments. That old feeling.'],
  'intro.description': ['1월부터 12월까지, 사진 한 장씩. 익숙한 사진 앱 속에 당신의 2026년을 담아보세요.', 'One photo for each month. Bring your 2026 back to a familiar camera roll.'],
  'intro.features': ['무료 · 로그인 없음 · 워터마크 없음', 'Free · No sign-up · No watermark'],
  'intro.downloadNoticePrefix': ['원활한 영상 다운로드를 위해 ', 'For smoother video downloads, please open this page in '],
  'intro.downloadBrowsers': ['Safari·Chrome·삼성 인터넷', 'Safari, Chrome, or Samsung Internet'],
  'intro.downloadNoticeSuffix': ['에서 열어주세요.', '.'],
  'intro.next': ['나의 리캡 만들기', 'Create my recap'],
  'intro.canvas': ['리캡 예시 영상', 'Sample recap preview'],
  'photos.title': ['당신의 12개월을 골라주세요.', 'Pick your twelve moments.'],
  'photos.description': ['사진에 은은한 구형 카메라 색감을 더해드려요.', 'A subtle vintage camera look, added to every photo.'],
  'photos.region': ['월별 사진 선택', 'Monthly photo selection'],
  'photos.list': ['1월부터 12월까지 사진 선택', 'Choose photos from January to December'],
  'photos.initial': ['12장의 사진을 모두 고르면 영상 만들기가 활성화됩니다.', 'Choose all twelve photos to create your recap.'],
  'photos.loading': ['불러오는 중…', 'Loading…'],
  'photos.select': ['사진 선택', 'Add photo'],
  'photos.replace': ['사진 교체', 'Replace photo'],
  'photos.inputLabel': ['{month} {action}', '{action} for {month}'],
  'photos.preview': ['선택한 사진 미리보기', 'Preview your photos'],
  'photos.ready': ['12개월 사진 선택 완료 · 영상 만들기를 눌러 주세요.', 'All twelve moments are ready. Create your recap.'],
  'photos.statusLoading': ['{month} 사진을 불러오는 중입니다. · {count}/12장 선택', 'Loading {month} · {count}/12 photos selected'],
  'photos.statusChanged': ['{month} 사진 {action} · {count}/12장 선택', '{month} {action} · {count}/12 photos selected'],
  'photos.applied': ['적용', 'updated'],
  'photos.removed': ['제거', 'removed'],
  'photos.kept': [' 기존 사진은 유지했습니다.', ' Your previous photo has been kept.'],
  'preview.title': ['선택한 사진의 리캡 미리보기', 'Recap preview with your photos'],
  'preview.seek': ['재생 위치', 'Playback position'],
  'preview.restart': ['처음부터 재생', 'Start over'],
  'preview.scene': ['미리볼 장면 선택', 'Choose a scene'],
  'preview.intro': ['인트로', 'Intro'],
  'preview.outro': ['마무리', 'Closing'],
  'preview.play': ['재생', 'Play'],
  'preview.pause': ['일시정지', 'Pause'],
  'preview.replay': ['다시 재생', 'Replay'],
  'preview.playLabel': ['미리보기 재생', 'Play preview'],
  'preview.pauseLabel': ['미리보기 일시정지', 'Pause preview'],
  'preview.replayLabel': ['미리보기 처음부터 다시 재생', 'Replay preview from the start'],
  'preview.position': ['{time}초 / {duration}초 · {label}', '{time}s / {duration}s · {label}'],
  'preview.ended': ['재생 완료 · 18초', 'Finished · 18 seconds'],
  'preview.playing': ['재생 중', 'Playing'],
  'preview.paused': ['일시정지', 'Paused'],
  'preview.canvas': ['2016 스타일 사진 앱 미리보기 · {label}', '2016-style photo app preview · {label}'],
  'action.back': ['이전', 'Back'],
  'action.create': ['영상 만들기', 'Create recap'],
  'action.retrySupport': ['지원 다시 확인', 'Check support again'],
  'action.cancel': ['생성 취소', 'Cancel'],
  'action.edit': ['사진 다시 선택', 'Edit photos'],
  'action.regenerate': ['다시 만들기', 'Create again'],
  'action.download': ['MP4 다운로드', 'Download MP4'],
  'generating.title': ['기억을 하나로 모으는 중이에요.', 'Bringing your year together.'],
  'generating.description': ['완성될 때까지 이 화면을 켜두세요.\n잠시 후 당신의 2026년을 만나볼 수 있어요.', 'Keep this screen open.\nYour 2026 will be ready in a moment.'],
  'generating.progress': ['영상 생성 진행률', 'Video creation progress'],
  'result.title': ['다시 보고 싶은, 당신의 2026.', 'Your 2026. Worth another look.'],
  'result.video': ['완성된 리캡 영상', 'Your finished recap video'],
  'result.openError': ['완성된 영상을 열지 못했습니다. MP4를 다시 만들어 주세요.', 'The finished video could not be opened. Please create it again.'],
  'result.requested': ['다운로드를 요청했습니다. 브라우저의 다운로드 목록을 확인해 주세요.', 'Download requested. Check your browser’s downloads.'],
  'result.metadataMismatch': ['영상 재생 정보를 확인하지 못했습니다. 다시 만들거나 다운로드한 파일을 확인해 주세요.', 'The video details could not be verified. Please create it again.'],
  'result.playError': ['미리보기를 재생하지 못했습니다. MP4를 다운로드해 확인하거나 다시 만들어 주세요.', 'The preview could not be played. Download the MP4 to check it, or create it again.'],
  'export.canceling': ['생성을 취소하고 있습니다. 잠시 기다려 주세요.', 'Canceling. Please wait a moment.'],
  'export.preparing': ['영상을 준비하고 있습니다. 이 화면을 유지해 주세요.', 'Preparing your video. Keep this screen open.'],
  'export.encoding': ['영상을 만들고 있습니다. {percent}%', 'Creating your recap. {percent}%'],
  'export.finalizing': ['MP4 파일을 마무리하고 있습니다.', 'Finishing your MP4.'],
  'export.validating': ['완성된 영상 파일을 확인하고 있습니다.', 'Checking your finished video.'],
  'export.canceled': ['생성을 취소했습니다. 다시 만들 수 있습니다.', 'Canceled. You can create your video again.'],
  'export.hidden': ['화면이 전환되어 생성을 취소했습니다. 이 화면을 유지한 상태로 다시 만들어 주세요.', 'Creation stopped when you left this screen. Keep it open and try again.'],
  'export.checking': ['이 브라우저에서 영상 생성이 가능한지 확인하고 있습니다.', 'Checking whether this browser can create your video.'],
  'export.loading': ['사진을 불러오고 있습니다. 완료되면 영상을 만들 수 있습니다.', 'Loading your photos. You can create your video when they are ready.'],
  'export.complete': ['12개월 사진이 준비됐습니다. MP4 만들기를 눌러 주세요.', 'Your twelve photos are ready. Create your recap.'],
  'export.incomplete': ['1~12월 사진을 한 장씩 선택해 주세요. 현재 {count}/12장입니다.', 'Choose one photo for each month. {count}/12 selected.'],
  'export.loadError': ['영상 생성 기능을 불러오지 못했습니다. 지원 다시 확인을 눌러 주세요.', 'Could not load video creation. Select Check support again.'],
  'export.error': ['영상을 만들지 못했습니다. 잠시 후 다시 시도해 주세요. 사진은 그대로 유지됩니다.', 'Could not create your video. Try again in a moment. Your photos have been kept.'],
  'support.secure-context': ['HTTPS 주소 또는 localhost에서 페이지를 열어 주세요.', 'Open this page over HTTPS or on localhost.'],
  'support.webcodecs': ['이 브라우저에서는 MP4 영상을 만들 수 없습니다. 다른 브라우저에서 열어 주세요.', 'This browser cannot create MP4 videos. Please open the page in another browser.'],
  'support.avc-config': ['이 기기에서 1080 × 1920, 30FPS H.264 인코딩을 지원하지 않습니다.', 'This device does not support 1080 × 1920, 30FPS H.264 encoding.'],
  'support.check-failed': ['인코딩 지원 확인에 실패했습니다. 브라우저를 다시 열어 시험해 주세요.', 'Could not check video support. Reopen your browser and try again.'],
  'support.ok': ['설정 지원 확인 · 실제 영상 생성 시험이 필요합니다.', 'Encoding settings supported. Actual creation still depends on your device.'],
  'error.photoFile': ['사진 파일을 선택해 주세요.', 'Please choose a photo file.'],
  'error.photoDecode': ['사진을 읽을 수 없습니다. 다른 사진이나 JPEG·PNG 파일로 다시 선택해 주세요.', 'Could not read this photo. Try another photo or a JPEG/PNG file.'],
  'error.photoSize': ['사진의 크기를 확인할 수 없습니다. 다른 사진을 선택해 주세요.', 'Could not read the photo dimensions. Please choose another photo.'],
  'error.photoCanvas': ['사진을 처리할 수 없습니다. 브라우저를 다시 열어 주세요.', 'Could not process this photo. Please reopen your browser.'],
  'error.preview': ['이 브라우저에서 Canvas 미리보기를 사용할 수 없습니다.', 'Canvas previews are not available in this browser.'],
  'error.picker': ['사진 선택 미리보기를 사용할 수 없습니다.', 'Photo thumbnails are not available in this browser.'],
  'error.app': ['서비스를 시작하지 못했습니다. 브라우저를 새로고침해 주세요.', 'Could not start the app. Please refresh your browser.'],
  'footer.private': ['사진과 영상은 브라우저 안에서만 처리됩니다.', 'Your photos and video stay in your browser.'],
  'footer.temporary': ['새로고침하거나 탭을 닫으면 선택한 사진이 사라집니다.', 'Refreshing or closing this tab clears your selected photos.'],
  'footer.license': ['라이선스 · 폰트 정보', 'Licenses & font credits'],
  'noscript': ['사진 선택과 영상 생성을 사용하려면 JavaScript를 활성화해 주세요.', 'Enable JavaScript to choose photos and create your video.'],
});

export function detectLanguage(languages = []) {
  for (const language of languages) {
    const base = String(language).toLowerCase().split('-')[0];
    if (base === 'ko' || base === 'en') return base;
  }
  return 'en';
}

export function createI18n(initialLanguage = 'ko') {
  let language = initialLanguage;
  if (!['ko', 'en'].includes(language)) throw new RangeError('Unsupported language');
  const listeners = new Set();
  return {
    get language() { return language; },
    t(key, values = {}) {
      const pair = MESSAGES[key];
      if (!pair) throw new Error(`Missing translation: ${key}`);
      return pair[language === 'ko' ? 0 : 1].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? `{${name}}`));
    },
    month(index) {
      return language === 'ko' ? `${index + 1}월`
        : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][index];
    },
    setLanguage(next) {
      if (!['ko', 'en'].includes(next)) throw new RangeError('Unsupported language');
      if (language === next) return;
      language = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

export const i18n = createI18n();
export const t = (key, values) => i18n.t(key, values);
export function uiError(key) { return Object.assign(new Error(t(key)), { messageKey: key }); }

export function mountLanguage(root, locale = i18n) {
  const bindings = [];
  function render() {
    root.documentElement.lang = locale.language;
    for (const node of root.querySelectorAll('[data-i18n]')) node.textContent = locale.t(node.dataset.i18n);
    for (const attribute of ['aria-label', 'content']) {
      for (const node of root.querySelectorAll(`[data-i18n-${attribute}]`)) {
        node.setAttribute(attribute, locale.t(node.getAttribute(`data-i18n-${attribute}`)));
      }
    }
    for (const node of root.querySelectorAll('[data-month]')) node.textContent = locale.month(Number(node.dataset.month));
    for (const button of root.querySelectorAll('[data-language]')) button.setAttribute('aria-pressed', String(button.dataset.language === locale.language));
  }
  for (const button of root.querySelectorAll('[data-language]')) {
    const select = () => locale.setLanguage(button.dataset.language);
    button.addEventListener('click', select);
    bindings.push(() => button.removeEventListener('click', select));
  }
  const unsubscribe = locale.subscribe(render);
  render();
  return () => { unsubscribe(); for (const unbind of bindings) unbind(); };
}
