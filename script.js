/* ============================================
   STAGEPULSE – script.js (Güvenlik güçlendirmeli)
   - Network-first uyumlu
   - Proper GA Consent Mode v2
   - Teklif verileri Supabase CRM'e public INSERT ile kaydedilir
   - WhatsApp yalnızca mesaj taslağıdır; kullanıcının ayrıca Gönder'e basması gerekir
   - Veritabanı tarafında IP tabanlı rate-limit uygulanır; Turnstile kullanılmaz
   - Daha sağlam cookie / form yönetimi
   - Her türlü dosya adı (Türkçe, boşluk, özel karakter) destekli
   ============================================ */

/* ===== Dil Yönetimi ===== */
function t(key, fallbackTr, vars) {
  const lang = localStorage.getItem('lang') || 'tr';
  let str = (typeof translations !== 'undefined' && translations[lang] && translations[lang][key] !== undefined)
    ? translations[lang][key]
    : fallbackTr;
  if (vars) {
    Object.keys(vars).forEach((k) => {
      str = str.replace('{' + k + '}', vars[k]);
    });
  }
  return str;
}

function setLanguage(lang) {
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang] && translations[lang][key] !== undefined) {
      el.innerHTML = translations[lang][key];
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (translations[lang] && translations[lang][key] !== undefined) {
      el.placeholder = translations[lang][key];
    }
  });

  document.querySelectorAll('select option[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang] && translations[lang][key] !== undefined) {
      el.textContent = translations[lang][key];
    }
  });

  const btnTr = document.getElementById('btn-tr');
  const btnEn = document.getElementById('btn-en');
  if (btnTr) btnTr.classList.toggle('active', lang === 'tr');
  if (btnEn) btnEn.classList.toggle('active', lang === 'en');
}

/* ===== Cookie / KVKK Consent + GA Consent Mode v2 ===== */
function initCookieConsent() {
  if (window.StagepulseConsent) window.StagepulseConsent.init();
}

function trackEvent(name, params = {}) {
  if (typeof gtag === 'function' && window.StagepulseConsent && window.StagepulseConsent.hasAnalyticsConsent()) {
    gtag('event', name, params);
  }
}

/* ===== ROBUST MEDIA URL (Türkçe + boşluk + özel karakter destekli) ===== */
function safeMediaUrl(path) {
  if (!path) return '';
  // Zaten absolute URL ise dokunma
  if (/^https?:\/\//i.test(path)) return path;

  // Her path parçasını ayrı ayrı encode et
  return path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');
}

/* ===== Ana Başlatma ===== */
document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector('script[data-stagepulse-controller]')) {
    const controller = document.createElement('script');
    controller.src = '/script-controller.js';
    controller.dataset.stagepulseController = '1';
    controller.async = false;
    document.head.appendChild(controller);
  }
  // Ortak navigasyonu tek bir kaynakla normalize et.
  // Eski sayfalarda eksik kalan Dokümanlar/Bölgeler bağlantıları dahil olmak üzere
  // masaüstü, tablet ve mobilde aynı ana menü her sayfada erişilebilir olsun.
  const primaryNavigation = [
    { href: '/', key: 'nav_home', fallback: 'Ana Sayfa' },
    { href: '/hizmetler.html', key: 'nav_services', fallback: 'Hizmetler' },
    { href: '/muhendislik.html', key: 'nav_engineering', fallback: 'Mühendislik' },
    { href: '/ekipman.html', key: 'nav_inventory', fallback: 'Envanter' },
    { href: '/galeri.html', key: 'nav_gallery', fallback: 'Galeri' },
    { href: '/dokumanlar.html', key: 'nav_docs', fallback: 'Dokümanlar' },
    { href: '/bolgeler.html', key: 'nav_regions', fallback: 'Bölgeler' },
    { href: '/referanslar.html', key: 'nav_refs', fallback: 'Referanslar' },
    { href: '/teklif.html', key: 'nav_offer', fallback: 'Teklif Al' }
  ];

  document.querySelectorAll('.nav-links').forEach((nav) => {
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    nav.replaceChildren();

    primaryNavigation.forEach(({ href, key, fallback }) => {
      const link = document.createElement('a');
      link.href = href;
      link.setAttribute('data-i18n', key);
      link.textContent = fallback;
      const normalizedHref = href.replace(/\/+$/, '') || '/';
      if (currentPath === normalizedHref ||
          (currentPath === '/index.html' && href === '/') ||
          (currentPath.endsWith('/index.html') && href === '/')) {
        link.classList.add('active');
      }
      nav.appendChild(link);
    });
  });

  // Dil
  setLanguage(localStorage.getItem('lang') || 'tr');

  // Sticky mobile CTA varsa body class
  if (document.getElementById('stickyCta')) {
    document.body.classList.add('has-sticky-cta');
  }

  // Cookie tercihleri tek kaynak: consent.js
  initCookieConsent();

  // Hukuki sayfalara tüm alt sayfalardan erişim
  const legalLinks = [
    ['Kvkk.html', 'KVKK'],
    ['gizlilik.html', 'Gizlilik'],
    ['cerezler.html', 'Çerezler'],
    ['kullanim-kosullari.html', 'Kullanım Koşulları'],
    ['mesafeli-satis.html', 'Mesafeli Satış'],
    ['on-bilgilendirme.html', 'Ön Bilgilendirme'],
    ['iade-iptal.html', 'İade / İptal'],
    ['veri-talebi.html', 'Veri Başvurusu'],
    ['isletme-bilgileri.html', 'İşletme Bilgileri']
  ];
  document.querySelectorAll('.footer-links').forEach((nav) => {
    legalLinks.forEach(([href, label]) => {
      if (nav.querySelector('a[href="' + href + '"]')) return;
      const link = document.createElement('a');
      link.href = '/' + href;
      link.textContent = label;
      nav.appendChild(link);
    });
  });

  // ===== Hamburger Menü =====
  const hamburger = document.getElementById('hamburger');
  const navLinks = document.getElementById('navLinks');
  const icon = document.getElementById('hamburger-icon');

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('active');
      hamburger.classList.toggle('open', isOpen);
      hamburger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (icon) {
        icon.classList.toggle('fa-bars', !isOpen);
        icon.classList.toggle('fa-xmark', isOpen);
      }
    });

    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        navLinks.classList.remove('active');
        hamburger.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
        if (icon) {
          icon.classList.add('fa-bars');
          icon.classList.remove('fa-xmark');
        }
      });
    });
  }

  // ===== Aktif Menü =====
  // Gömülü eski active sınıfları temizle; yalnızca mevcut rota aktif kalsın.
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = a.getAttribute('href');
    if (!href) return;
    const clean = href.replace('./', '').replace(/^\//, '') || 'index.html';
    if (clean === currentPath || (currentPath === '' && clean === 'index.html')) {
      a.classList.add('active');
    }
  });

  // ===== Lightbox =====
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbClose = document.getElementById('lightbox-close');

  function openLightbox(src) {
    if (!lightbox || !lbImg) return;
    lbImg.src = src;
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    if (lbImg) lbImg.src = '';
    document.body.style.overflow = '';
  }

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', e => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeLightbox();
  });

  // ===== Media Loader (güçlendirilmiş) =====
  const gallery = document.getElementById('gallery');
  const heroBg = document.getElementById('heroBg');
  const videoBox = document.getElementById('videos');
  const docList = document.getElementById('documentsList');

  const galleryAlts = [
    'Sahne line array kurulumu',
    'FOH konsol ve miks noktası',
    'Açık alan ses sistemi',
    'Truss ve ışık kurulumu',
    'Monitör ve sahne düzeni',
    'Canlı etkinlik ses operasyonu',
    'Sahne ve PA sistemi kurulumu',
    'FOH mühendisliği saha çalışması'
  ];

  (async function loadMedia() {
    try {
      // Önce aynı kaynakta güncel medya indeksini dene; CDN/edge hatasında
      // GitHub ham kaynağına geç. Hata olursa galeri sessizce boş kalmasın.
      let data = null;
      try {
        const res = await fetch('/media.json?_=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('media.json HTTP ' + res.status);
        data = await res.json();
      } catch (primaryError) {
        const backup = await fetch('https://raw.githubusercontent.com/ibrahimFOH/Stagepulse.hatay/main/media.json', { cache: 'no-store' });
        if (!backup.ok) throw new Error('Medya indeksi alınamadı: ' + backup.status);
        data = await backup.json();
      }
      const mediaFallbackUrl = path => 'https://media.githubusercontent.com/media/ibrahimFOH/Stagepulse.hatay/main/' +
        String(path || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');

      const photos = Array.isArray(data.photos) ? data.photos : [];

      if (gallery) {
        gallery.innerHTML = '';
        if (!photos.length) {
          gallery.innerHTML = '<p style="color:#666;text-align:center;padding:40px 0">Henüz fotoğraf eklenmedi.</p>';
        } else {
          photos.forEach((src, i) => {
            const img = document.createElement('img');
            const url = safeMediaUrl(src);
            img.src = url;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.alt = galleryAlts[i % galleryAlts.length];
            img.addEventListener('error', () => {
              if (img.dataset.spFallbackTried === '1') {
                img.alt = galleryAlts[i % galleryAlts.length] + ' (görsel yüklenemedi)';
                img.classList.add('media-load-error');
                return;
              }
              img.dataset.spFallbackTried = '1';
              img.src = mediaFallbackUrl(src);
            }, { once: true });
            img.addEventListener('click', () => openLightbox(img.currentSrc || img.src));
            gallery.appendChild(img);
          });
        }
      }

      if (heroBg && photos.length) {
        let i = 0;
        const setBg = n => {
          const url = safeMediaUrl(photos[n]);
          heroBg.style.backgroundImage =
            'linear-gradient(110deg,rgba(0,0,0,.93),rgba(0,0,0,.5)), url("' + url + '")';
        };
        setBg(0);
        setInterval(() => {
          i = (i + 1) % photos.length;
          setBg(i);
        }, 5500);
      }

      const videos = Array.isArray(data.videos) ? data.videos : [];
      if (videoBox) {
        videoBox.innerHTML = '';
        if (!videos.length) {
          const section = videoBox.closest('section') || videoBox.closest('.section');
          if (section) section.style.display = 'none';
        } else {
          videos.forEach(src => {
            const v = document.createElement('video');
            v.src = safeMediaUrl(src);
            v.controls = true;
            v.preload = 'metadata';
            v.playsInline = true;
            videoBox.appendChild(v);
          });
        }
      }

      const docs = Array.isArray(data.documents) ? data.documents : [];
      if (docList) {
        docList.innerHTML = '';
        if (!docs.length) {
          docList.innerHTML =
            '<div class="doc-card"><i class="fa-solid fa-file-pdf"></i><h3 data-i18n="d_empty_title">Henüz doküman eklenmedi</h3><p data-i18n="d_empty_desc">PDF documents klasörüne yükleyin</p></div>';
          setLanguage(localStorage.getItem('lang') || 'tr');
        } else {
          docs.forEach(d => {
            // media.json objects use "path" / "name"; older code expected "file" / "title"
            const rawPath = (typeof d === 'string') ? d : (d.path || d.file || d.url || '');
            const rawName = (typeof d === 'string')
              ? d
              : (d.title || d.name || rawPath || 'Doküman');
            const displayName = String(rawName)
              .split('/')
              .pop()
              .replace(/\.pdf$/i, '')
              .replace(/[-_]+/g, ' ')
              .replace(/\bStagepulse\b/gi, 'Stagepulse')
              .trim() || 'Doküman';
            const a = document.createElement('a');
            a.href = safeMediaUrl(rawPath);
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className = 'doc-card';
            if (!rawPath) {
              a.removeAttribute('href');
              a.style.pointerEvents = 'none';
              a.style.opacity = '0.6';
            }
            // Güvenlik: iconClass sadece harf/rakam/tire içerebilir (class attribute injection önlenir)
            const rawIcon = (d && typeof d.icon === 'string') ? d.icon : '';
            const safeIcon = /^[a-zA-Z0-9-]+$/.test(rawIcon) ? rawIcon : 'fa-file-pdf';
            const iconClass = 'fa-solid ' + safeIcon;

            // Güvenlik: displayName kullanıcı/CI kaynaklı olabileceğinden innerHTML yerine
            // textContent ile güvenli şekilde DOM'a ekleniyor (stored XSS önlemi)
            const iconEl = document.createElement('i');
            iconEl.className = iconClass;

            const titleEl = document.createElement('h3');
            titleEl.textContent = displayName;

            const descEl = document.createElement('p');
            descEl.setAttribute('data-i18n', 'd_view');
            descEl.textContent = 'PDF görüntüle / indir';

            a.appendChild(iconEl);
            a.appendChild(titleEl);
            a.appendChild(descEl);
            docList.appendChild(a);
          });
          setLanguage(localStorage.getItem('lang') || 'tr');
        }
      }
    } catch (e) {
      console.warn('Media load error', e);
    }
  })();

  // ===== Teklif Formu =====
  let lastSubmitTs = 0;
  const SUBMIT_COOLDOWN_MS = 15000;
  const form = document.getElementById('offerForm');
  if (form) {
    function getTodayStr() {
      const now = new Date();
      return now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0');
    }

    // Etkinlik tarihi: geçmiş seçilemesin
    const eventDateEl = form.querySelector('[name="date"]') || document.getElementById('eventDate');
    if (eventDateEl) {
      const applyMinDate = () => {
        const todayStr = getTodayStr();
        eventDateEl.setAttribute('min', todayStr);
        // Manuel / otomatik geçmiş tarih girildiyse temizle
        if (eventDateEl.value && eventDateEl.value < todayStr) {
          eventDateEl.value = '';
        }
      };
      applyMinDate();
      eventDateEl.addEventListener('change', applyMinDate);
      eventDateEl.addEventListener('input', applyMinDate);
      // Sayfa uzun açık kalırsa min'i güncelle (gece yarısı vs.)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') applyMinDate();
      });
    }

    // Hata sınıfını temizle
    form.querySelectorAll('input, select, textarea').forEach((el) => {
      el.addEventListener('input', () => el.classList.remove('field-error'));
      el.addEventListener('change', () => el.classList.remove('field-error'));
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();

      // Double-submit koruması
      if (form.dataset.submitting === '1') return;

      // Client-side rate limit (spam / hızlı tıklama)
      const now = Date.now();
      if (now - lastSubmitTs < SUBMIT_COOLDOWN_MS) {
        const wait = Math.ceil((SUBMIT_COOLDOWN_MS - (now - lastSubmitTs)) / 1000);
        const errMsg = t('form_rate_limit', 'Lütfen ' + wait + ' saniye bekleyip tekrar deneyin.', { seconds: wait });
        // showFormError henüz tanımlı değil; geçici basit uyarı
        let err = document.getElementById('formError');
        if (!err) {
          err = document.createElement('div');
          err.id = 'formError';
          err.setAttribute('role', 'alert');
          err.style.cssText = 'background:#ff3333;color:#fff;padding:12px 16px;border-radius:8px;margin:12px 0;font-size:14px;text-align:center;';
          const submitButton = form.querySelector('button[type="submit"]');
        if (submitButton && submitButton.parentNode) submitButton.parentNode.insertBefore(err, submitButton);
        else form.appendChild(err);
        }
        err.textContent = errMsg;
        return;
      }

      // Alanları güvenli şekilde al
      const nameEl     = this.querySelector('[name="name"]')     || document.getElementById('name');
      const emailEl    = this.querySelector('[name="email"]')    || document.getElementById('email');
      const eventTypeEl= this.querySelector('[name="event_type"]') || document.getElementById('eventType');
      const phoneEl    = this.querySelector('[name="phone"]')    || document.getElementById('phone');
      const typeEl     = this.querySelector('[name="type"]')     || document.getElementById('type');
      const locationEl = this.querySelector('[name="location"]') || document.getElementById('location');
      const peopleEl   = this.querySelector('[name="people"]')   || document.getElementById('people');
      const dateEl     = this.querySelector('[name="date"]')     || document.getElementById('eventDate');
      const messageEl  = this.querySelector('[name="message"]')  || document.getElementById('message');
      const name     = nameEl     ? nameEl.value.trim()     : '';
      const email    = emailEl    ? emailEl.value.trim()    : '';
      const eventType= eventTypeEl? eventTypeEl.value       : '';
      const phone    = phoneEl    ? phoneEl.value.trim()    : '';
      const type     = typeEl     ? typeEl.value            : '';
      const location = locationEl ? locationEl.value.trim() : '';
      const people   = peopleEl   ? peopleEl.value.trim()   : '';
      const date     = dateEl     ? dateEl.value            : '';
      const message  = messageEl  ? messageEl.value.trim()  : '';

      function showFormError(msg, focusEl) {
        form.dataset.submitting = '0';
        form.querySelectorAll('.field-error').forEach((el) => el.classList.remove('field-error'));

        let err = document.getElementById('formError');
        if (!err) {
          err = document.createElement('div');
          err.id = 'formError';
          err.setAttribute('role', 'alert');
          err.style.cssText = 'background:#ff3333;color:#fff;padding:12px 16px;border-radius:8px;margin:12px 0;font-size:14px;text-align:center;';
        }

        // Hata her zaman sarı butonun ÜSTÜNDE görünsün (akordeon içinde kaybolmasın)
        const submitBtnEl = form.querySelector('button[type="submit"]');
        if (submitBtnEl && submitBtnEl.parentNode) {
          submitBtnEl.parentNode.insertBefore(err, submitBtnEl);
        } else if (!err.parentNode) {
          form.appendChild(err);
        }

        err.textContent = msg;
        err.style.display = 'block';

        if (focusEl) {
          focusEl.classList.add('field-error');
          // Kapalı bölümü aç
          const section = focusEl.closest('.sp-offer-section');
          if (section) {
            form.querySelectorAll('.sp-offer-section').forEach((x) => x.classList.remove('is-open'));
            section.classList.add('is-open');
          }
          const target = focusEl.closest('.form-group') || focusEl.closest('label.kvkk-label') || focusEl;
          if (document.activeElement && document.activeElement !== focusEl) {
            try { document.activeElement.blur(); } catch (_) {}
          }
          setTimeout(function () {
            try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {
              try { target.scrollIntoView(true); } catch (__) {}
            }
            setTimeout(function () {
              try { focusEl.focus({ preventScroll: true }); } catch (_) {
                try { focusEl.focus(); } catch (__) {}
              }
            }, 200);
          }, 80);
        } else {
          try { err.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
        }

        setTimeout(function () { err.style.display = 'none'; }, 8000);
      }

      // Zorunlu alan kontrolleri (hepsi) — hata varsa return, submitting zaten 0
      if (!name) {
        showFormError(t('form_err_name', 'Lütfen Ad Soyad / Firma alanını doldurun.'), nameEl);
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showFormError(t('form_err_email', 'Lütfen geçerli bir e-posta adresi girin.'), emailEl);
        return;
      }
      if (!phone && !email) {
        showFormError(t('form_err_contact', 'Size ulaşabilmemiz için telefon veya e-posta alanlarından en az birini doldurun.'), phoneEl);
        return;
      }
      if (!eventType) {
        showFormError(t('form_err_event_type', 'Lütfen etkinlik türünü seçin.'), eventTypeEl);
        return;
      }
      if (!type) {
        showFormError(t('form_err_type', 'Lütfen Hizmet Türü / Paket seçin.'), typeEl);
        return;
      }
      if (!location) {
        showFormError(t('form_err_location', 'Lütfen Lokasyon / Şehir alanını doldurun.'), locationEl);
        return;
      }
      if (!people || isNaN(Number(people)) || Number(people) < 1 || Number(people) > 100000) {
        showFormError(t('form_err_people', 'Lütfen geçerli bir Tahmini Katılımcı Sayısı girin (1 - 100.000 arası).'), peopleEl);
        return;
      }
      if (phone && !/^[0-9+\s()\-]{7,20}$/.test(phone)) {
        showFormError(t('form_err_phone_invalid', 'Lütfen geçerli bir Telefon numarası girin.'), phoneEl);
        return;
      }
      if (!date) {
        showFormError(t('form_err_date', 'Lütfen Etkinlik Tarihini seçin.'), dateEl);
        return;
      }
      {
        // Geçmiş tarih kontrolü (yerel tarihe göre, tarayıcı kısıtı atlatılsa bile)
        const todayStr = getTodayStr();
        if (dateEl) dateEl.setAttribute('min', todayStr);
        if (date < todayStr) {
          if (dateEl) dateEl.value = '';
          showFormError(t('form_err_date_past', 'Etkinlik Tarihi geçmiş bir tarih olamaz. Lütfen bugün veya sonrası için bir tarih seçin.'), dateEl);
          return;
        }
      }
      if (!message) {
        showFormError(t('form_err_message', 'Lütfen mesaj / etkinlik detaylarını yazın.'), messageEl);
        return;
      }
      // CRM kaydı ve WhatsApp taslağı ayrı işlemlerdir.
      // Önce kullanıcı tıklaması sırasında boş sekme açılır; kayıt başarısızsa
      // formdaki veriler korunur ve WhatsApp'a manuel devam bağlantısı sunulur.
      form.dataset.submitting = '1';
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.style.opacity = '0.7';
      }

      const waText =
        'Yeni Teklif Talebi%0A%0A' +
        'Ad: ' + encodeURIComponent(name) +
        '%0ATelefon: ' + encodeURIComponent(phone || '-') +
        '%0AE-posta: ' + encodeURIComponent(email || '-') +
        '%0AEtkinlik: ' + encodeURIComponent(eventType) +
        '%0AHizmet: ' + encodeURIComponent(type) +
        '%0ALokasyon: ' + encodeURIComponent(location || '-') +
        '%0AKişi: ' + encodeURIComponent(people || '-') +
        '%0ATarih: ' + encodeURIComponent(date || '-') +
        '%0AMesaj: ' + encodeURIComponent(message);
      const waUrl = 'https://wa.me/905320683012?text=' + waText;

      let waWindow = null;
      try {
        waWindow = window.open('about:blank', '_blank');
        if (waWindow) waWindow.opener = null;
      } catch (_) {
        waWindow = null;
      }

      function showFormFeedback(saved, detail) {
        let msg = document.getElementById('formSuccess');
        if (!msg) {
          msg = document.createElement('div');
          msg.id = 'formSuccess';
          form.appendChild(msg);
        }
        msg.className = 'form-success';
        msg.classList.toggle('is-error', !saved);
        msg.replaceChildren();

        const title = document.createElement('strong');
        title.textContent = saved
          ? t('form_success_title', "Teklif talebiniz CRM'e kaydedildi.")
          : t('form_failed_title', 'CRM kaydı tamamlanamadı.');
        const body = document.createElement('span');
        body.textContent = detail;
        msg.append(title, body);

        const link = document.createElement('a');
        link.className = 'form-success-wa';
        link.href = waUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = t('form_success_wa_btn', "WhatsApp'tan devam et");
        msg.appendChild(link);
        msg.classList.add('show');

        try { msg.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
      }

      async function saveQuoteToCrm() {
        const endpoint = 'https://itasctyjzyewcykozuex.supabase.co/rest/v1/teklifler';
        const publishableKey = 'sb_publishable_tP3CMhVAjv6FNtrkYfVEOA_dbF9m8Jb';
        const payload = {
          name,
          phone: phone || null,
          email: email || null,
          type,
          event_type: eventType,
          location,
          people: Number(people),
          event_date: date,
          message
        };

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            apikey: publishableKey,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          const responseText = await response.text().catch(() => '');
          console.error('[Stagepulse quote] CRM insert failed:', response.status, responseText.slice(0, 500));
          throw new Error('CRM_INSERT_FAILED');
        }
      }

      try {
        await saveQuoteToCrm();
        lastSubmitTs = Date.now();

        let openedWhatsApp = false;
        if (waWindow && !waWindow.closed) {
          try {
            waWindow.location.href = waUrl;
            openedWhatsApp = true;
          } catch (_) {}
        }

        showFormFeedback(
          true,
          t('form_success_saved', "Talebiniz Stagepulse CRM'e kaydedildi. WhatsApp mesajı taslaktır; göndermek için WhatsApp ekranında ayrıca Gönder'e basın.")
        );
        if (!openedWhatsApp && waWindow) {
          try { waWindow.close(); } catch (_) {}
        }
        form.reset();
        ['eventType', 'type', 'location', 'people'].forEach((id) => {
          const field = document.getElementById(id);
          if (field) field.dispatchEvent(new Event('input', { bubbles: true }));
        });
      } catch (error) {
        if (waWindow) {
          try { waWindow.close(); } catch (_) {}
        }
        console.warn('[Stagepulse quote] CRM kaydı başarısız; form verileri korundu.', error);
        showFormFeedback(
          false,
          t('form_err_submit', 'CRM kaydı yapılamadı. Bilgileriniz formda korunuyor; tekrar deneyin veya WhatsApp bağlantısını kullanın.')
        );
      } finally {
        form.dataset.submitting = '0';
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.style.opacity = '1';
        }
      }
    });
  }

  // WhatsApp link tracking
  document.querySelectorAll('a[href*="wa.me"]').forEach(a => {
    a.addEventListener('click', () => {
      trackEvent('contact', { method: 'whatsapp' });
    });
  });

  // Telefon tracking
  document.querySelectorAll('a[href^="tel:"]').forEach(a => {
    a.addEventListener('click', () => {
      trackEvent('contact', { method: 'phone' });
    });
  });
});
