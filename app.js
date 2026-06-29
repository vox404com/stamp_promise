const SUPABASE_URL = "https://rsmimlhhvxnasnkfseqd.supabase.co";
const SUPABASE_KEY = "sb_publishable_8iMjGI0zGPtZWak_0TrSUQ_fldlN7UC";
const STAMP_IMAGE = "S.W.png";
const BOARD_SIZE = 30;

const query = new URLSearchParams(location.search);
const STAMP_ID = query.get("id") || "MASTER";
const STAMP_NAME = query.get("name") || "";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const circled = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫", "⑬", "⑭", "⑮", "⑯", "⑰", "⑱", "⑲", "⑳", "㉑", "㉒", "㉓", "㉔", "㉕", "㉖", "㉗", "㉘", "㉙", "㉚"];

const el = {
  board: document.querySelector("#stampBoard"),
  button: document.querySelector("#stampButton"),
  notice: document.querySelector("#notice"),
  total: document.querySelector("#totalCount"),
  today: document.querySelector("#todayState"),
  last: document.querySelector("#lastLog"),
  reward: document.querySelector("#rewardLayer"),
  close: document.querySelector("#rewardClose"),
  ok: document.querySelector("#rewardOk")
};

const state = {
  records: [],
  loading: false
};

buildBoard();
loadRecords();

el.button.addEventListener("click", stampToday);
el.close.addEventListener("click", closeReward);
el.ok.addEventListener("click", closeReward);
el.reward.addEventListener("click", event => {
  if (event.target === el.reward) closeReward();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeReward();
});

function buildBoard() {
  const fragment = document.createDocumentFragment();

  for (let i = 1; i <= BOARD_SIZE; i += 1) {
    const card = document.createElement("article");
    card.className = i === 30 ? "stamp-card wish" : "stamp-card";
    card.dataset.slot = String(i);
    card.innerHTML = `
      <div class="slot-head">
        <span class="slot-no">${circled[i - 1]}</span>
        ${i === 30 ? "<span class=\"ticket-tag\">소원권</span>" : ""}
      </div>
      <div class="stamp-date"></div>
      <div class="seal"><span></span></div>
    `;
    fragment.appendChild(card);
  }

  el.board.appendChild(fragment);
}

async function loadRecords() {
  setLoading(true);

const { data, error } = await db.rpc("vox_stamp_get_records", {
  p_stamp_id: STAMP_ID,
  p_display_name: STAMP_NAME
});

  if (error) {
    state.records = [];
    render();
    setNotice("기록을 불러오지 못했습니다. SQL 실행 여부를 확인해 주세요.");
    setLoading(false);
    return;
  }

  state.records = Array.isArray(data) ? data : [];
  render();
  setLoading(false);
}

async function stampToday() {
  setLoading(true);
  setNotice("도장 처리 중입니다.");

 const { data, error } = await db.rpc("vox_stamp_today", {
  p_stamp_id: STAMP_ID,
  p_display_name: STAMP_NAME
});

  if (error) {
    setNotice("도장을 찍지 못했습니다. 잠시 후 다시 시도해 주세요.");
    setLoading(false);
    return;
  }

  const result = Array.isArray(data) ? data[0] : null;
  await loadRecords();

  if (!result) {
    setNotice("기록을 확인하지 못했습니다.");
    return;
  }

  if (result.status === "already") {
    setNotice(`오늘은 이미 찍었습니다. 기록 시간: ${formatDateTime(result.stamped_at)}`);
    return;
  }

  if (result.status === "completed") {
    setNotice("이미 30회 출석을 완료했습니다.");
    openReward();
    return;
  }

  setNotice(`${result.slot_no}회 도장이 찍혔습니다. 기록 시간: ${formatDateTime(result.stamped_at)}`);

  if (result.slot_no === 30) {
    openReward();
  }
}

function render() {
  const bySlot = new Map(state.records.map(record => [Number(record.slot_no), record]));
  const todayKey = getSeoulDateKey();

  for (let i = 1; i <= BOARD_SIZE; i += 1) {
    const card = el.board.querySelector(`[data-slot="${i}"]`);
    const date = card.querySelector(".stamp-date");
    const seal = card.querySelector(".seal");
    const record = bySlot.get(i);

    card.classList.toggle("stamped", Boolean(record));
    date.textContent = record ? `${circled[i - 1]} ${formatKoreanDate(record.stamp_date)}` : "";
    seal.replaceChildren();

    if (record) {
      const image = document.createElement("img");
      image.src = STAMP_IMAGE;
      image.alt = "출석 도장";
      seal.appendChild(image);
    } else {
      seal.appendChild(document.createElement("span"));
    }
  }

  const total = state.records.length;
  const todayRecord = state.records.find(record => record.stamp_date === todayKey);
  const lastRecord = state.records[state.records.length - 1];

  el.total.textContent = `${total} / ${BOARD_SIZE}`;
  el.today.textContent = total >= BOARD_SIZE ? "완료" : todayRecord ? "완료" : "대기";
  el.last.textContent = lastRecord ? formatDateTime(lastRecord.stamped_at) : "기록 없음";
  el.button.disabled = state.loading || total >= BOARD_SIZE || Boolean(todayRecord);
}

function setLoading(value) {
  state.loading = value;
  el.button.disabled = value;
  el.button.textContent = value ? "처리 중" : "오늘의 출석 도장찍기";
  render();
}

function setNotice(text) {
  el.notice.textContent = text;
}

function openReward() {
  el.reward.hidden = false;
}

function closeReward() {
  el.reward.hidden = true;
}

function formatKoreanDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return `${String(year).slice(2)}년 ${month}월 ${day}일`;
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "2-digit",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

function getSeoulDateKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const map = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}