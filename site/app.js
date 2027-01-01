import { flagCodes } from './flag-codes.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const byId = id => document.getElementById(id);
const countries = new Intl.DisplayNames(['vi'], { type: 'region' });
const englishCountries = new Intl.DisplayNames(['en'], { type: 'region' });
const supportedCodes = new Set(flagCodes.filter(code => code !== 'XX' && code !== 'ZZ'));
const codeByName = new Map([...supportedCodes].map(code => [englishCountries.of(code).toUpperCase(), code]));
for (const [name, code] of Object.entries({
  'UNITED STATES OF AMERICA': 'US', 'VIET NAM': 'VN', 'RUSSIAN FEDERATION': 'RU',
  'CZECH REPUBLIC': 'CZ', 'REPUBLIC OF KOREA': 'KR', 'KOREA, REPUBLIC OF': 'KR'
})) codeByName.set(name, code);

const value = input => input === undefined || input === null || input === '' ? 'Chưa có dữ liệu' : String(input);

function countryCode(data) {
  const input = (data.countryCode || data.country || '').trim().toUpperCase();
  const code = input === 'UK' ? 'GB' : input;
  return supportedCodes.has(code) ? code : codeByName.get((data.country || '').trim().toUpperCase()) || '';
}

const countryName = data => countryCode(data) ? countries.of(countryCode(data)) : data.country;

const isCountryName = (data, part) => countryCode(data) && part === englishCountries.of(countryCode(data));
const formatLocation = data => [data.city, data.region]
  .filter(part => part && !isCountryName(data, part))
  .concat(countryName(data))
  .filter((part, index, parts) => part && parts.indexOf(part) === index).join(', ');

const formatRegion = data => [data.city, data.region]
  .filter((part, index, parts) => part && parts.indexOf(part) === index).join(', ');

const formatAsn = asn => asn ? 'AS' + String(asn).replace(/^AS/i, '') : '';
const lookupPath = ip => '/ip-lookup/?query=' + encodeURIComponent(ip);

function isValidIpv4(input) {
  const parts = input.split('.');
  if (parts.length !== 4) return false;
  return parts.every(part => /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255);
}

function isValidIpv6(input) {
  if (!input.includes(':') || input.includes(':::')) return false;
  if (/^:[^:]/.test(input) || /[^:]:$/.test(input)) return false;
  const halves = input.split('::');
  if (halves.length > 2) return false;
  const hasCompression = halves.length === 2;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = hasCompression && halves[1] ? halves[1].split(':') : [];
  let groups = 0;
  const target = hasCompression ? right : left;
  if (target.length && target[target.length - 1].includes('.')) {
    if (!isValidIpv4(target.pop())) return false;
    groups += 2;
  }
  const hexGroups = [...left, ...right];
  if (!hexGroups.every(group => /^[0-9a-fA-F]{1,4}$/.test(group))) return false;
  groups += hexGroups.length;
  return hasCompression ? groups <= 7 : groups === 8;
}

function isValidIp(input) {
  if (!input || input.includes('%') || /\s/.test(input)) return false;
  return isValidIpv4(input) || isValidIpv6(input);
}

function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function request(path) {
  let response;
  try {
    response = await fetch(path, { signal: timeoutSignal(10000) });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new Error('Hết thời gian chờ phản hồi từ máy chủ. Vui lòng thử lại.');
    }
    throw new Error('Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    if (response.status === 429) {
      throw new Error('Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.');
    }
    if (response.status >= 500) {
      throw new Error('Dịch vụ đang tạm bận. Vui lòng thử lại sau.');
    }
    throw new Error('Máy chủ trả về phản hồi không hợp lệ. Vui lòng thử lại.');
  }
  if (!response.ok) {
    if (typeof data?.error === 'string' && data.error.trim()) {
      throw new Error(data.error);
    }
    if (response.status === 429) {
      throw new Error('Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.');
    }
    if (response.status >= 500) {
      throw new Error('Dịch vụ đang tạm bận. Vui lòng thử lại sau.');
    }
    throw new Error('Không tải được dữ liệu.');
  }
  return data;
}

function createIcon(type) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const add = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.append(el);
  };

  if (type === 'false' || type === 'agree') {
    add('circle', { cx: 10, cy: 10, r: 7.5 });
    add('path', { d: 'M6.8 10.2 9 12.4 13.4 8' });
  } else if (type === 'true' || type === 'mixed' || type === 'warn') {
    add('path', { d: 'M10 3.2 17.2 16H2.8L10 3.2Z' });
    add('path', { d: 'M10 8.2v3.6' });
    add('circle', { cx: 10, cy: 14, r: 0.6, fill: 'currentColor' });
  } else if (type === 'loading') {
    add('circle', { cx: 10, cy: 10, r: 7.5 });
    add('path', { d: 'M10 6.2V10l2.5 1.5' });
  } else {
    add('circle', { cx: 10, cy: 10, r: 7.5 });
    add('path', { d: 'M7 10h6' });
  }
  return svg;
}

function monoSpan(text) {
  const span = document.createElement('span');
  span.className = 'mono';
  span.textContent = text;
  return span;
}

function placeLabel(data, text) {
  const label = document.createElement('span');
  const code = countryCode(data);
  if (code) {
    const flag = document.createElement('img');
    flag.className = 'flag';
    flag.src = '/flags/' + code.toLowerCase() + '.svg';
    flag.alt = '';
    flag.addEventListener('error', () => flag.remove(), { once: true });
    label.className = 'with-flag';
    label.append(flag);
  }
  label.append(value(text));
  return label;
}

// Cho phép IPv6 dài xuống dòng sau dấu hai chấm thay vì giữa một nhóm số.
function showIp(element, ip) {
  element.replaceChildren();
  for (const part of ip.split(/(?<=:)/)) element.append(part, document.createElement('wbr'));
}

function formatIspLine(organization, asn) {
  const fragment = document.createDocumentFragment();
  const formattedAsn = formatAsn(asn);
  if (organization && formattedAsn) {
    fragment.append(organization, ' · ', monoSpan(formattedAsn));
  } else if (organization) {
    fragment.append(organization);
  } else if (formattedAsn) {
    fragment.append(monoSpan(formattedAsn));
  } else {
    fragment.append('Chưa xác định được nhà mạng');
  }
  return fragment;
}

function fillKvList(target, pairs) {
  const container = byId(target);
  if (!container) return;
  container.replaceChildren();
  for (const [label, data, isMono] of pairs) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const answer = document.createElement('dd');
    term.textContent = label;
    if (data instanceof Node) {
      answer.append(data);
    } else if (isMono && data) {
      answer.append(monoSpan(String(data)));
    } else {
      answer.textContent = value(data);
    }
    row.append(term, answer);
    container.append(row);
  }
}

const signalFields = [
  ['Proxy', 'proxy'],
  ['VPN', 'vpn'],
  ['Tor', 'tor'],
  ['Trung tâm dữ liệu', 'hosting']
];

function renderSignalRows(items) {
  const container = byId('signals');
  if (!container) return;
  container.replaceChildren();
  for (const [label, text, state] of items) {
    const row = document.createElement('div');
    row.className = 'signal-item';
    row.dataset.state = state;
    const term = document.createElement('dt');
    term.textContent = label;
    const answer = document.createElement('dd');
    answer.dataset.state = state;
    const textSpan = document.createElement('span');
    textSpan.textContent = text;
    answer.append(createIcon(state), textSpan);
    row.append(term, answer);
    container.append(row);
  }
}

function renderSignalsLoading() {
  renderSignalRows(signalFields.map(([label]) => [label, 'Đang kiểm tra…', 'loading']));
  const note = byId('signal-note');
  if (note) note.textContent = 'Đang kiểm tra tín hiệu từ các nguồn…';
  const rep = byId('reputation');
  if (rep) {
    rep.replaceChildren();
    rep.hidden = true;
  }
}

function renderSignalsEmpty(message) {
  renderSignalRows(signalFields.map(([label]) => [label, 'Chưa có dữ liệu', 'unknown']));
  const note = byId('signal-note');
  if (note) note.textContent = message;
  const rep = byId('reputation');
  if (rep) {
    rep.replaceChildren();
    rep.hidden = true;
  }
}

function computeSignals(sources) {
  return signalFields.map(([label, field]) => {
    const available = sources.filter(source => typeof source[field] === 'boolean');
    if (!available.length) return [label, 'Chưa có dữ liệu', 'unknown'];
    const detected = available.filter(source => source[field] === true).length;
    if (detected === 0) return [label, 'Không phát hiện', 'false'];
    if (detected === available.length) return [label, 'Phát hiện', 'true'];
    return [label, detected + '/' + available.length + ' nguồn phát hiện', 'mixed'];
  });
}

function renderReputation(sources) {
  const container = byId('reputation');
  if (!container) return;
  container.replaceChildren();
  const scores = [];
  for (const source of sources) {
    if (Number.isFinite(source.abuseScore)) {
      const note = Number.isFinite(source.reports) ? source.reports + ' báo cáo trong 90 ngày' : '';
      scores.push({ label: 'AbuseIPDB', score: source.abuseScore, note });
    }
    if (Number.isFinite(source.fraudScore)) {
      scores.push({ label: 'Rủi ro IP (Scamalytics)', score: source.fraudScore, note: '' });
    }
  }
  if (!scores.length) {
    container.hidden = true;
    return;
  }
  for (const item of scores) {
    const bounded = Math.max(0, Math.min(100, Math.round(item.score)));
    const row = document.createElement('div');
    row.className = 'rep-item';

    const term = document.createElement('dt');
    term.textContent = item.label;
    const scoreText = document.createElement('dd');
    scoreText.className = 'rep-score';
    scoreText.textContent = bounded + '/100';

    const answer = document.createElement('dd');
    answer.className = 'rep-detail';
    const meter = document.createElement('meter');
    meter.className = 'score-meter';
    meter.min = 0;
    meter.max = 100;
    meter.low = 25;
    meter.high = 75;
    meter.optimum = 0;
    meter.value = bounded;
    meter.setAttribute('aria-label', item.label + ': ' + bounded + ' trên 100');
    answer.append(meter);

    if (item.note) {
      const note = document.createElement('span');
      note.className = 'rep-note';
      note.textContent = item.note;
      answer.append(note);
    }

    row.append(term, scoreText, answer);
    container.append(row);
  }
  container.hidden = false;
}

function renderSignals(sources) {
  renderSignalRows(computeSignals(sources));
  const names = sources
    .filter(source => signalFields.some(([, field]) => typeof source[field] === 'boolean'))
    .map(source => source.name);
  const note = byId('signal-note');
  if (note) {
    note.textContent = names.length
      ? 'Nguồn phân loại: ' + names.join(', ') + '.'
      : 'Các nguồn hiện chưa trả dữ liệu phân loại.';
  }
  renderReputation(sources);
}

function setupCopyButton(buttonId, statusId, getText) {
  const button = byId(buttonId);
  const status = byId(statusId);
  if (!button) return;
  const label = button.querySelector('.btn-label') || button;
  let resetTimer;
  button.addEventListener('click', async () => {
    const text = getText();
    if (!text) return;
    clearTimeout(resetTimer);
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = 'Đã sao chép';
      button.dataset.copied = 'true';
      if (status) status.textContent = 'Đã sao chép địa chỉ IP vào bộ nhớ tạm.';
    } catch {
      label.textContent = 'Không thể sao chép';
      delete button.dataset.copied;
      if (status) status.textContent = 'Không thể sao chép tự động. Hãy chọn và sao chép thủ công.';
    }
    resetTimer = setTimeout(() => {
      label.textContent = 'Sao chép';
      delete button.dataset.copied;
      if (status) status.textContent = '';
    }, 2000);
  });
}

function setupSearchForm() {
  const form = byId('search-form');
  const input = byId('query');
  const errorBox = byId('query-error');
  if (!form || !input || !errorBox) return;
  form.noValidate = true;

  const clearError = () => {
    errorBox.textContent = '';
    errorBox.hidden = true;
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  };

  const showError = message => {
    errorBox.textContent = message;
    errorBox.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', errorBox.id);
    input.focus();
  };

  input.addEventListener('input', () => {
    if (!errorBox.hidden) clearError();
  });

  form.addEventListener('submit', event => {
    const trimmed = input.value.trim();
    input.value = trimmed;
    if (!trimmed) {
      event.preventDefault();
      showError('Vui lòng nhập một địa chỉ IPv4 hoặc IPv6.');
      return;
    }
    if (!isValidIp(trimmed)) {
      event.preventDefault();
      showError('Địa chỉ IP chưa đúng định dạng IPv4 hoặc IPv6. Ví dụ: 1.1.1.1 hoặc 2606:4700::1111.');
      return;
    }
    clearError();
  });
}

function setupWebRtc(getBaseIp) {
  const button = byId('run-webrtc');
  const status = byId('webrtc-status');
  if (!button || !status) return;
  button.addEventListener('click', async () => {
    if (!window.RTCPeerConnection) {
      status.dataset.tone = 'error';
      status.textContent = 'Trình duyệt không hỗ trợ WebRTC.';
      return;
    }
    button.disabled = true;
    status.dataset.tone = 'loading';
    status.textContent = 'Đang thu thập địa chỉ từ máy chủ STUN…';
    let peer;
    let timer;
    try {
      peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      const publicIps = new Set();
      const done = new Promise(resolve => {
        timer = setTimeout(resolve, 4500);
        peer.addEventListener('icecandidate', ({ candidate }) => {
          if (!candidate) resolve();
          else if (candidate.type === 'srflx' && candidate.address) publicIps.add(candidate.address);
        });
      });
      peer.createDataChannel('ip-check');
      await peer.setLocalDescription(await peer.createOffer());
      await done;
      const baseIp = getBaseIp();
      const canonical = ip => {
        if (!ip.includes(':')) return ip;
        try { return new URL('https://[' + ip + ']/').hostname; }
        catch { return ip; }
      };
      const comparable = baseIp ? [...publicIps].filter(ip => ip.includes(':') === baseIp.includes(':')) : [];
      const differing = comparable.some(ip => canonical(ip) !== canonical(baseIp));
      if (!publicIps.size) {
        status.dataset.tone = 'neutral';
        status.textContent = 'Không thu được IP công khai từ STUN. Kết quả này chưa đủ để xác định rò rỉ.';
      } else if (differing) {
        status.dataset.tone = 'warn';
        status.textContent = 'STUN phát hiện IP khác với kết nối web: ' + [...publicIps].join(', ');
      } else if (comparable.length) {
        status.dataset.tone = 'ok';
        status.textContent = 'IP cùng phiên bản khớp với kết nối web: ' + [...publicIps].join(', ');
      } else {
        status.dataset.tone = 'neutral';
        status.textContent = 'Địa chỉ STUN (khác phiên bản IP kết nối web): ' + [...publicIps].join(', ');
      }
    } catch {
      status.dataset.tone = 'error';
      status.textContent = 'Không thể hoàn tất kiểm tra WebRTC trên trình duyệt này.';
    } finally {
      clearTimeout(timer);
      peer?.close();
      button.disabled = false;
    }
  });
}

function renderBrowserInfo() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const agent = navigator.userAgent;
  const browsers = [
    ['Microsoft Edge', /Edg(?:A|iOS)?\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+)/]
  ];
  const browserLabel = browsers.map(([name, pattern]) => {
    const version = agent.match(pattern)?.[1];
    return version ? name + ' ' + version : '';
  }).find(Boolean) || 'Trình duyệt web';
  const platform = navigator.userAgentData?.platform || [
    ['Android', /Android/],
    ['iOS', /iPhone|iPad/],
    ['Windows', /Windows/],
    ['ChromeOS', /CrOS/],
    ['macOS', /Macintosh/],
    ['Linux', /Linux/]
  ].find(([, pattern]) => pattern.test(agent))?.[0];

  fillKvList('browser', [
    ['Trình duyệt', browserLabel],
    ['Hệ điều hành', platform],
    ['Ngôn ngữ', navigator.language],
    ['Múi giờ', timezone]
  ]);
}

function renderNetworkLoading() {
  fillKvList('network', [
    ['Quốc gia', 'Đang tải…'],
    ['Khu vực', 'Đang tải…'],
    ['ISP', 'Đang tải…'],
    ['ASN', 'Đang tải…'],
    ['Múi giờ theo IP', 'Đang tải…'],
    ['Điểm kết nối Cloudflare', 'Đang tải…']
  ]);
}

function renderNetworkInfo(data) {
  fillKvList('network', [
    ['Quốc gia', placeLabel(data, countryName(data))],
    ['Khu vực', formatRegion(data)],
    ['ISP', data.organization],
    ['ASN', formatAsn(data.asn), true],
    ['Múi giờ theo IP', data.timezone],
    ['Điểm kết nối Cloudflare', data.colo, true]
  ]);
}

async function home() {
  setupSearchForm();
  renderBrowserInfo();

  let currentIp = '';
  setupCopyButton('copy', 'copy-status', () => currentIp);
  setupWebRtc(() => currentIp);

  const ipEl = byId('current-ip');
  const versionEl = byId('version');
  const locationEl = byId('current-location');
  const ispEl = byId('current-isp');
  const copyBtn = byId('copy');
  const compareLink = byId('compare');
  const errorActions = byId('me-error-actions');
  const retryBtn = byId('retry-me');

  async function loadConnection() {
    currentIp = '';
    ipEl.textContent = 'Đang xác định…';
    ipEl.dataset.loading = 'true';
    delete ipEl.dataset.ipVersion;
    versionEl.hidden = true;
    copyBtn.disabled = true;
    locationEl.textContent = 'Đang đọc thông tin kết nối…';
    ispEl.textContent = 'Đang đọc nhà mạng và ASN…';
    ispEl.hidden = false;
    errorActions.hidden = true;
    retryBtn.disabled = true;
    renderNetworkLoading();
    renderSignalsLoading();

    let connection;
    try {
      connection = await request('/api/me');
    } catch (error) {
      delete ipEl.dataset.loading;
      ipEl.textContent = 'Không xác định được IP';
      locationEl.textContent = error.message || 'Chưa đọc được IP công khai. Vui lòng thử lại.';
      ispEl.textContent = '';
      ispEl.hidden = true;
      errorActions.hidden = false;
      retryBtn.disabled = false;
      renderNetworkInfo({});
      renderSignalsEmpty('Cần xác định địa chỉ IP để kiểm tra tín hiệu kết nối.');
      return;
    }

    currentIp = connection.ip;
    delete ipEl.dataset.loading;
    showIp(ipEl, connection.ip);
    ipEl.dataset.ipVersion = String(connection.version);
    versionEl.textContent = 'IPv' + connection.version;
    versionEl.hidden = false;
    locationEl.replaceChildren(placeLabel(connection, formatLocation(connection)));
    ispEl.replaceChildren(formatIspLine(connection.organization, connection.asn));
    compareLink.href = lookupPath(connection.ip);
    copyBtn.disabled = false;
    renderNetworkInfo(connection);

    try {
      const result = await request('/api/lookup?ip=' + encodeURIComponent(connection.ip));
      renderSignals(result.sources);
    } catch (error) {
      renderSignalsEmpty(error.message || 'Chưa tải được tín hiệu kết nối.');
    }
  }

  retryBtn.addEventListener('click', () => {
    void loadConnection();
  });

  await loadConnection();
}

function sourceCountryKey(source) {
  const code = countryCode(source);
  if (code) return code;
  const label = countryName(source);
  return label ? label.trim().toUpperCase() : '';
}

function analyzeConsensus(geoSources) {
  const available = geoSources.filter(source => source.status === 'ok');
  const tagged = [];
  for (const source of available) {
    const key = sourceCountryKey(source);
    const label = countryName(source);
    if (key) tagged.push({ source, key, label: label || key });
  }

  if (!available.length) {
    return {
      text: 'Chưa có nguồn định vị nào trả kết quả cho địa chỉ IP này. Bạn có thể thử lại sau.',
      tone: 'neutral',
      majorityKey: null
    };
  }
  if (!tagged.length) {
    return {
      text: available.length + ' nguồn có kết quả nhưng chưa xác định được quốc gia.',
      tone: 'neutral',
      majorityKey: null
    };
  }
  if (tagged.length === 1) {
    return {
      text: '1 nguồn định vị xác định ' + tagged[0].label + ' (chưa đủ nguồn để đối chiếu).',
      tone: 'neutral',
      majorityKey: null
    };
  }

  const counts = new Map();
  for (const item of tagged) {
    const entry = counts.get(item.key) || { key: item.key, label: item.label, count: 0 };
    entry.count += 1;
    counts.set(item.key, entry);
  }
  const ranked = [...counts.values()].sort((a, b) => b.count - a.count);
  const top = ranked[0];
  const second = ranked[1];
  const total = tagged.length;

  if (top.count === total) {
    return {
      text: total + '/' + total + ' nguồn cùng xác định ' + top.label + '.',
      tone: 'agree',
      majorityKey: top.key
    };
  }

  if (top.count > (second?.count || 0) && top.count > total / 2) {
    const diffCount = total - top.count;
    return {
      text: top.count + '/' + total + ' nguồn cùng xác định ' + top.label + '; ' + diffCount + ' nguồn cho kết quả khác.',
      tone: 'warn',
      majorityKey: top.key
    };
  }

  const breakdown = ranked.map(entry => entry.label + ' (' + entry.count + ')').join(', ');
  return {
    text: 'Các nguồn bất đồng về quốc gia: ' + breakdown + '.',
    tone: 'warn',
    majorityKey: null
  };
}

function sourceErrorText(reason) {
  if (reason === 'rate_limit') return 'Đang giới hạn lượt tra cứu';
  if (reason === 'timeout') return 'Quá thời gian phản hồi';
  return 'Tạm không có kết quả';
}

function showSources(sources, majorityKey) {
  const tbody = byId('sources');
  tbody.replaceChildren();
  for (const source of sources) {
    const row = tbody.insertRow();
    const key = source.status === 'ok' ? sourceCountryKey(source) : '';
    const isDiff = Boolean(majorityKey && key && key !== majorityKey);
    if (isDiff) row.dataset.diff = 'true';

    const nameCell = row.insertCell();
    nameCell.dataset.label = 'Nguồn';
    const link = document.createElement('a');
    link.href = source.website;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    link.textContent = source.name;
    nameCell.append(link);

    const locationCell = row.insertCell();
    locationCell.dataset.label = 'Vị trí';
    if (source.status === 'ok') {
      const box = document.createElement('div');
      box.className = 'cell-location';
      box.append(placeLabel(source, formatLocation(source)));
      if (isDiff) {
        const badge = document.createElement('span');
        badge.className = 'diff-tag';
        badge.textContent = 'Khác đa số';
        box.append(badge);
      }
      locationCell.append(box);
    } else {
      locationCell.className = 'cell-muted';
      locationCell.textContent = sourceErrorText(source.reason);
    }

    const orgCell = row.insertCell();
    orgCell.dataset.label = 'ISP / Tổ chức';
    orgCell.textContent = value(source.organization);
    if (!source.organization) orgCell.className = 'cell-muted';

    const asnCell = row.insertCell();
    asnCell.dataset.label = 'ASN';
    const asnText = formatAsn(source.asn);
    if (asnText) {
      asnCell.append(monoSpan(asnText));
    } else {
      asnCell.className = 'cell-muted';
      asnCell.textContent = 'Chưa có dữ liệu';
    }
  }
}

function showMap(data) {
  const panel = byId('map-panel');
  const mapEl = byId('map');
  const button = byId('show-map');
  const coordsEl = byId('coordinates');
  mapEl.replaceChildren();
  panel.hidden = true;
  button.hidden = false;

  if (!data || data.latitude === undefined || data.longitude === undefined) return;
  const lat = Number(data.latitude);
  const lon = Number(data.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return;

  panel.hidden = false;
  coordsEl.replaceChildren(
    'Tọa độ ước tính: ',
    monoSpan(lat.toFixed(4) + ', ' + lon.toFixed(4)),
    ' · Nguồn: ' + data.name
  );

  button.addEventListener('click', () => {
    const url = new URL('https://www.openstreetmap.org/export/embed.html');
    url.searchParams.set('bbox', [
      Math.max(-180, lon - 0.15),
      Math.max(-85, lat - 0.09),
      Math.min(180, lon + 0.15),
      Math.min(85, lat + 0.09)
    ].join(','));
    url.searchParams.set('marker', [lat, lon].join(','));
    url.searchParams.set('layer', 'mapnik');
    const frame = document.createElement('iframe');
    frame.title = 'Vị trí IP ước tính trên OpenStreetMap';
    frame.referrerPolicy = 'no-referrer';
    frame.src = url.href;
    mapEl.replaceChildren(frame);
    button.hidden = true;
  }, { once: true });
}

async function lookupPage() {
  setupSearchForm();

  const status = byId('lookup-status');
  const input = byId('query');
  const useMyIpBtn = byId('use-my-ip');
  const emptyBox = byId('lookup-empty');
  const resultsBox = byId('results');

  let resolvedIp = '';
  setupCopyButton('result-copy', 'result-copy-status', () => resolvedIp);

  useMyIpBtn.addEventListener('click', async () => {
    useMyIpBtn.disabled = true;
    status.dataset.tone = 'loading';
    status.textContent = 'Đang xác định địa chỉ IP của bạn…';
    try {
      const me = await request('/api/me');
      location.assign(lookupPath(me.ip));
    } catch (error) {
      status.dataset.tone = 'error';
      status.textContent = error.message || 'Không xác định được IP của bạn.';
      useMyIpBtn.disabled = false;
    }
  });

  const query = (new URLSearchParams(location.search).get('query') || '').trim();
  if (!query) return;

  emptyBox.hidden = true;
  input.value = query;
  status.dataset.tone = 'loading';
  status.textContent = 'Đang đối chiếu các nguồn dữ liệu…';

  let result;
  try {
    result = await request('/api/lookup?ip=' + encodeURIComponent(query));
  } catch (error) {
    status.dataset.tone = 'error';
    status.textContent = error.message || 'Không thể tra cứu địa chỉ IP này.';
    return;
  }

  resolvedIp = result.ip;
  const geo = result.sources.filter(source => source.kind !== 'reputation');
  const available = geo.filter(source => source.status === 'ok');
  const consensus = analyzeConsensus(geo);

  const ipHeading = byId('result-ip');
  showIp(ipHeading, result.ip);
  ipHeading.dataset.ipVersion = String(result.version);
  byId('result-version').textContent = 'IPv' + result.version;

  const consensusEl = byId('result-consensus');
  consensusEl.dataset.tone = consensus.tone;
  const consensusSpan = document.createElement('span');
  consensusSpan.textContent = consensus.text;
  consensusEl.replaceChildren(createIcon(consensus.tone), consensusSpan);

  const main = available.find(source =>
    (!consensus.majorityKey || sourceCountryKey(source) === consensus.majorityKey)
    && source.city && source.latitude !== undefined && source.longitude !== undefined
  ) || available.find(source => source.city && source.latitude !== undefined && source.longitude !== undefined)
    || available[0];

  const locationEl = byId('result-location');
  const ispEl = byId('result-isp');
  if (main) {
    locationEl.replaceChildren(placeLabel(main, formatLocation(main)));
    ispEl.replaceChildren(formatIspLine(main.organization, main.asn));
    fillKvList('details', [
      ['Quốc gia', placeLabel(main, countryName(main))],
      ['Khu vực', main.region],
      ['Thành phố', main.city],
      ['ISP / Tổ chức', main.organization],
      ['ASN', formatAsn(main.asn), true],
      ['Loại mạng', main.network],
      ['Múi giờ', main.timezone],
      ['Mã bưu chính', main.postal]
    ].filter(([label, data]) => label === 'Quốc gia' || data));
    byId('detail-source').textContent = 'Nguồn tóm tắt: ' + main.name + ' · Vị trí IP chỉ mang tính ước tính.';
    showMap(main);
  } else {
    locationEl.textContent = 'Chưa xác định được vị trí';
    ispEl.textContent = 'Chưa xác định được nhà mạng';
    byId('result-details').hidden = !result.sources.some(source => source.status === 'ok');
    fillKvList('details', []);
    byId('detail-source').textContent = 'Không có nguồn định vị nào trả kết quả. Bạn có thể thử lại sau.';
    showMap(null);
  }

  byId('sources-count').textContent = available.length + '/' + geo.length + ' nguồn có kết quả';
  showSources(geo, consensus.majorityKey);
  renderSignals(result.sources);

  status.textContent = '';
  delete status.dataset.tone;
  resultsBox.hidden = false;
}

if (document.body.dataset.page === 'home') void home();
else if (document.body.dataset.page === 'lookup') void lookupPage();
