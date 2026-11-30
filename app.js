
// =====================================
// DANA IBU - APP.JS
// =====================================

// URL Web App Google Apps Script
const API_URL = "https://script.google.com/macros/s/AKfycbx69uS4_4Ri9MRzO_Ci7DN3uUaK5kZDdlVwxmD1AV7NGHzNO1ifWxcoLXQVyRcCCXt_5A/exec";

// API_KEY harus sama dengan Code.gs
const API_KEY = "Pericantik20";

let db = {
  transactions: [],
  accounts: [],
  budgets: [],
  categories: [],
  assets: []
};

const $ = id => document.getElementById(id);

const money = n =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(n) || 0);

const today = () => new Date().toLocaleDateString('en-CA');
const month = () => today().slice(0, 7);

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

// =====================================
// NOTIFIKASI
// =====================================

function msg(t) {
  $('toast').textContent = t;
  $('toast').classList.add('show');

  setTimeout(() => {
    $('toast').classList.remove('show');
  }, 2600);
}

// =====================================
// KONEKSI JSONP KE GOOGLE SHEETS
// =====================================

function jsonp(params) {
  return new Promise((resolve, reject) => {

    const callbackName =
      'danaIbuCallback_' +
      Date.now() + '_' +
      Math.floor(Math.random() * 10000);

    const script = document.createElement('script');
    const url = new URL(API_URL);

    params.callback = callbackName;
    url.search = new URLSearchParams(params).toString();

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Koneksi ke Google Sheets timeout.'));
    }, 20000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = data => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('Gagal menghubungi Google Sheets.'));
    };

    script.src = url.toString();
    document.body.appendChild(script);
  });
}

// =====================================
// AMBIL DATA
// =====================================

async function getData() {
  if (API_URL.includes('TEMPEL_URL')) {
    throw Error('URL Web App belum diisi di app.js.');
  }

  const d = await jsonp({
    action: 'getAllData',
    key: API_KEY
  });

  if (!d.success) {
    throw Error(d.message || 'Gagal mengambil data.');
  }

  return d;
}

// =====================================
// SIMPAN DATA
// =====================================

async function post(action, data) {
  if (API_URL.includes('TEMPEL_URL')) {
    throw Error('URL Web App belum diisi di app.js.');
  }

  const d = await jsonp({
    action: action,
    key: API_KEY,
    data: JSON.stringify(data)
  });

  if (!d.success) {
    throw Error(d.message || 'Gagal menyimpan data.');
  }

  return d;
}

// =====================================
// REFRESH DATA
// =====================================

async function refresh() {
  try {
    db = await getData();
    render();
    msg('Data berhasil diperbarui');
  } catch (e) {
    msg(e.message);
    console.error(e);
  }
}

// =====================================
// DASHBOARD
// =====================================

function render() {
  let m = month();

  let ts = db.transactions.filter(
    t => String(t.Tanggal).slice(0, 7) === m
  );

  let inc = ts
    .filter(t => t.Jenis === 'Pemasukan')
    .reduce((s, t) => s + Number(t.Jumlah || 0), 0);

  let out = ts
    .filter(t => t.Jenis === 'Pengeluaran')
    .reduce((s, t) => s + Number(t.Jumlah || 0), 0);

  $('balance').textContent = money(
    db.accounts.reduce(
      (s, a) => s + Number(a.saldoBerjalan || 0), 0
    )
  );

  $('assetsTotal').textContent = money(
    db.assets.reduce(
      (s, a) => s + Number(a['Nilai Saat Ini'] || 0), 0
    )
  );

  $('income').textContent = $('rIncome').textContent = money(inc);
  $('expense').textContent = $('rExpense').textContent = money(out);
  $('rNet').textContent = money(inc - out);

  listAccounts();
  listTx();
  listAssets();
  listBudgets();
  fillOptions();
}

// =====================================
// REKENING
// =====================================

function listAccounts() {
  let a = db.accounts;

  $('accounts').innerHTML = a.length
    ? a.map(x => `
      <div class="item">
        <div>
          <b>${esc(x['Nama Rekening'])}</b>
          <small>
            ${esc(x.Jenis)} · saldo awal
            ${money(x['Saldo Awal'])}
          </small>
        </div>
        <b class="amount">${money(x.saldoBerjalan)}</b>
      </div>
    `).join('')
    : 'Belum ada rekening.';
}

// =====================================
// TRANSAKSI
// =====================================

function txHtml(t) {
  let p = t.Jenis === 'Pemasukan';

  return `
    <div class="item">
      <div>
        <b>${esc(t.Keterangan || t.Kategori || t.Jenis)}</b>
        <small>
          ${esc(t.Tanggal)} ·
          ${esc(t.Kategori)} ·
          ${esc(t.Rekening)}
        </small>
      </div>
      <b class="amount ${p ? 'positive' : 'negative'}">
        ${p ? '+' : '−'}${money(t.Jumlah)}
      </b>
    </div>
  `;
}

function listTx() {
  let a = [...db.transactions].reverse();

  $('transactionsList').innerHTML =
    a.map(txHtml).join('') || 'Belum ada transaksi.';

  $('recent').innerHTML =
    a.slice(0, 5).map(txHtml).join('') || 'Belum ada transaksi.';
}

// =====================================
// ASET
// =====================================

function listAssets() {
  $('assetsList').innerHTML = db.assets.map(a => `
    <div class="item">
      <div>
        <b>${esc(a['Nama Aset'])}</b>
        <small>
          ${esc(a['Jenis Aset'])}
          ${a['Jumlah/Gram'] ? `· ${esc(a['Jumlah/Gram'])}` : ''}
          ${a.Kadar ? `· ${esc(a.Kadar)}` : ''}
        </small>
      </div>
      <b>${money(a['Nilai Saat Ini'])}</b>
    </div>
  `).join('') || 'Belum ada aset.';
}

// =====================================
// ANGGARAN
// =====================================

function listBudgets() {
  let rows = db.budgets.filter(b => b.Bulan === month());

  $('budgetsList').innerHTML = rows.map(b => {

    let used = db.transactions
      .filter(t =>
        t.Jenis === 'Pengeluaran' &&
        t.Kategori === b.Kategori &&
        String(t.Tanggal).slice(0, 7) === month()
      )
      .reduce((s, t) => s + Number(t.Jumlah || 0), 0);

    let limit = Number(b['Batas Anggaran']) || 0;
    let pct = limit ? Math.min(100, used / limit * 100) : 0;

    return `
      <div class="item">
        <div style="width:100%">
          <b>${esc(b.Kategori)}</b>
          <small>${money(used)} dari ${money(limit)}</small>
          <div style="
            height:7px;
            background:#edf3f8;
            border-radius:8px;
            margin-top:8px
          ">
            <div style="
              height:7px;
              width:${pct}%;
              background:${pct >= 100 ? '#bd6b72' : '#78a9d3'};
              border-radius:8px
            "></div>
          </div>
        </div>
      </div>
    `;
  }).join('') || 'Belum ada anggaran bulan ini.';
}

// =====================================
// PILIHAN FORM
// =====================================

function fillOptions() {
  let type = $('txType').value;

  let cats = db.categories
    .filter(c => c.Jenis === type)
    .map(c => c['Nama Kategori']);

  $('txCategory').innerHTML =
    cats.map(c => `<option>${esc(c)}</option>`).join('');

  $('budgetCategory').innerHTML =
    db.categories
      .filter(c => c.Jenis === 'Pengeluaran')
      .map(c => `<option>${esc(c['Nama Kategori'])}</option>`)
      .join('');

  $('txAccount').innerHTML =
    db.accounts
      .map(a => `<option>${esc(a['Nama Rekening'])}</option>`)
      .join('');
}

// =====================================
// NAVIGASI DAN MODAL
// =====================================

document.addEventListener('click', e => {

  let p = e.target.closest('[data-page]');

  if (p) {
    document.querySelectorAll('.page').forEach(x =>
      x.classList.toggle('active', x.id === p.dataset.page)
    );

    document.querySelectorAll('nav button').forEach(x =>
      x.classList.toggle('active', x === p)
    );

    window.scrollTo(0, 0);
  }

  let o = e.target.closest('[data-open]');

  if (o) {
    $(o.dataset.open).showModal();
  }

  if (e.target.matches('[data-close]')) {
    e.target.closest('dialog').close();
  }
});

// =====================================
// EVENT
// =====================================

$('refresh').onclick = refresh;
$('txType').onchange = fillOptions;

$('txDate').value = today();
$('budgetMonth').value = month();

$('today').textContent = new Date().toLocaleDateString(
  'id-ID',
  {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }
);

// =====================================
// FORM SUBMISSION
// =====================================

async function submitForm(id, action, convert) {

  $(id).addEventListener('submit', async e => {

    e.preventDefault();

    let d = Object.fromEntries(
      new FormData(e.target).entries()
    );

    if (convert) convert(d);

    try {

      await post(action, d);

      e.target.reset();

      $(id.replace('Form', 'Modal')).close();

      if (id === 'transactionForm') {
        $('txDate').value = today();
      }

      if (id === 'budgetForm') {
        $('budgetMonth').value = month();
      }

      await refresh();

      msg('Berhasil disimpan');

    } catch (err) {
      msg(err.message);
      console.error(err);
    }
  });
}

// =====================================
// FORM TRANSAKSI, REKENING, ASET, ANGGARAN
// =====================================

submitForm(
  'transactionForm',
  'addTransaction',
  d => d.jumlah = Number(d.jumlah)
);

submitForm(
  'accountForm',
  'addAccount',
  d => d.saldoAwal = Number(d.saldoAwal || 0)
);

submitForm(
  'assetForm',
  'addAsset',
  d => ['jumlah', 'hargaBeli', 'nilaiSaatIni'].forEach(
    k => d[k] = Number(d[k] || 0)
  )
);

submitForm(
  'budgetForm',
  'saveBudget',
  d => d.batas = Number(d.batas)
);

// =====================================
// SERVICE WORKER
// =====================================

if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .catch(console.warn);
  });
}

// =====================================
// MULAI APLIKASI
// =====================================

refresh();
