import { flagCodes } from '../flag-codes.js';

const button = document.getElementById('run-dns');
const status = document.getElementById('dns-status');
const results = document.getElementById('dns-results');
const rows = document.getElementById('dns-rows');

const countries = new Intl.DisplayNames(['vi'], { type: 'region' });
const supportedCodes = new Set(flagCodes.filter(code => code !== 'XX' && code !== 'ZZ'));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function api(path, method = 'GET') {
  let response;
  try {
    response = await fetch('/api/dns-leak/' + path, { method, signal: timeoutSignal(9000) });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new Error('Hết thời gian chờ phản hồi từ dịch vụ đo DNS. Vui lòng thử lại.');
    }
    throw new Error('Không thể kết nối tới dịch vụ đo DNS. Vui lòng kiểm tra mạng và thử lại.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    if (response.status === 429) {
      throw new Error('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau một phút.');
    }
    if (response.status >= 500) {
      throw new Error('Dịch vụ đo DNS đang tạm bận. Vui lòng thử lại sau.');
    }
    throw new Error('Phản hồi từ dịch vụ đo DNS không hợp lệ. Vui lòng thử lại.');
  }
  if (!response.ok) {
    if (typeof data?.error === 'string' && data.error.trim()) {
      throw new Error(data.error);
    }
    if (response.status === 429) {
      throw new Error('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau một phút.');
    }
    throw new Error('Không lấy được kết quả đo DNS.');
  }
  return data;
}

function resolverCountry(resolver) {
  const code = (resolver.countryCode || '').trim().toUpperCase();
  const normalized = code === 'UK' ? 'GB' : code;
  if (supportedCodes.has(normalized)) {
    return { code: normalized, name: countries.of(normalized) };
  }
  return { code: '', name: resolver.country || '' };
}

function render(report) {
  rows.replaceChildren();
  for (const resolver of report.resolvers) {
    const row = rows.insertRow();

    const ipCell = row.insertCell();
    ipCell.dataset.label = 'IP resolver';
    ipCell.className = 'mono';
    ipCell.textContent = resolver.ip;

    const orgCell = row.insertCell();
    orgCell.dataset.label = 'Nhà cung cấp';
    const provider = resolver.org || resolver.hostname;
    orgCell.textContent = provider || 'Chưa xác định';
    if (!provider) orgCell.className = 'cell-muted';

    const locCell = row.insertCell();
    locCell.dataset.label = 'Vị trí ước tính';
    const { code, name } = resolverCountry(resolver);
    const location = document.createElement('span');
    if (code) {
      const flag = document.createElement('img');
      flag.className = 'flag';
      flag.alt = '';
      flag.src = '/flags/' + code.toLowerCase() + '.svg';
      flag.addEventListener('error', () => flag.remove(), { once: true });
      location.className = 'with-flag';
      location.append(flag);
    }
    const city = resolver.city === resolver.country ? '' : resolver.city;
    const text = [city, name].filter((part, index, list) => part && list.indexOf(part) === index).join(', ');
    location.append(text || 'Chưa xác định');
    locCell.append(location);
  }
  results.hidden = false;
}

if (button && status && results && rows) {
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.dataset.tone = 'loading';
    status.textContent = 'Đang tạo phiên đo DNS…';
    rows.replaceChildren();
    results.hidden = true;
    try {
      const { id, names } = await api('start', 'POST');
      status.textContent = 'Đang gửi truy vấn DNS từ trình duyệt…';
      await Promise.allSettled(names.map(name => fetch('https://' + name + '/', {
        mode: 'no-cors',
        credentials: 'omit',
        cache: 'no-store',
        signal: timeoutSignal(4200)
      })));
      let report;
      for (let attempt = 0; attempt < 3; attempt++) {
        await pause(attempt === 0 ? 500 : 1000);
        report = await api('result/' + encodeURIComponent(id));
        if (report.lookups >= names.length) break;
      }
      if (!report?.resolvers?.length) {
        status.dataset.tone = 'warn';
        status.textContent = 'Chưa quan sát được resolver. Hãy thử lại và kiểm tra công cụ chặn truy cập miền đo DNS.';
        return;
      }
      render(report);
      status.dataset.tone = report.split ? 'warn' : 'neutral';
      const providers = [...new Set(report.resolvers.map(resolver => resolver.org || resolver.hostname).filter(Boolean))];
      const observed = 'Đã quan sát ' + report.lookups + '/' + names.length + ' truy vấn thử.';
      status.textContent = (providers.length ? providers.slice(0, 3).join(', ') + (providers.length > 3 ? '…' : '') + '. ' : '') + observed
        + (report.split ? ' Phát hiện nhiều đường phân giải DNS, hãy đối chiếu các nhà cung cấp bên dưới.' : '');
    } catch (error) {
      status.dataset.tone = 'error';
      status.textContent = error.message || 'Không thể hoàn tất phép đo DNS.';
    } finally {
      button.disabled = false;
    }
  });
}
