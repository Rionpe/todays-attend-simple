import * as Common from '../common.js';

const RATE_SHEET_NAME = "2026_개인별_출석률";
const ATTENDANCE_VIEW_SHEET_NAME = "출석_조회(읽기전용)";

function normalizeDateStr(val) {
    if (!val) return '';

    // 1. Date 객체인 경우 (로컬 시간 기준)
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, '0');
        const d = String(val.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    const str = String(val).trim();

    // 2. "2026. 9. 27", "2026.09.27.", "2026/9/27", "2026-9-27" 등 연-월-일 추출
    const match = str.match(/^(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})/);
    if (match) {
        const [, year, month, day] = match;
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    return str;
}

function toTimestamp(val) {
    const normalized = normalizeDateStr(val);
    const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return 0;

    const [, y, m, d] = match;
    return new Date(Number(y), Number(m) - 1, Number(d)).getTime();
}

function getLatestAttendanceByWriter(attendanceRows) {
    if (!Array.isArray(attendanceRows) || !attendanceRows.length) return [];

    // 1. 날짜 기준 내림차순 정렬 (가장 최근 날짜가 맨 앞)
    const sorted = [...attendanceRows].sort(
        (a, b) => toTimestamp(b.날짜) - toTimestamp(a.날짜)
    );

    // 2. 가장 최근 날짜의 데이터만 추출
    const latestTs = toTimestamp(sorted[0].날짜);
    if (latestTs > 0) {
        return sorted.filter(row => toTimestamp(row.날짜) === latestTs);
    }

    return [sorted[0]];
}

function extractAiSummary(rateRow) {
    if (!rateRow || typeof rateRow !== "object") return "";

    const candidateKeys = ["AI 요약", "AI요약", "ai 요약", "ai요약"];
    for (const key of candidateKeys) {
        const val = rateRow[key];
        if (val !== undefined && val !== null && String(val).trim() !== "") {
            return String(val).trim();
        }
    }
    return "";
}

function buildSummaryMap(rateRows) {
    const map = new Map();
    if (!Array.isArray(rateRows)) return map;

    rateRows.forEach(row => {
        const name = String(row.성도명 ?? row.이름 ?? "").trim();
        if (!name) return;

        const summary = extractAiSummary(row);
        if (summary) {
            map.set(name, summary);
        }
    });

    return map;
}

/***********************
 * View
 ***********************/
function showSection(email) {
    const loginSection = document.getElementById("loginSection");
    const viewSection = document.getElementById("viewSection");

    if (loginSection) loginSection.style.display = "none";
    if (viewSection) viewSection.style.display = "block";
    loadAttendance(email);
}
async function loadAttendance(email) {
    const normalizedEmail = String(email || "").trim();
    const order = ['날짜 desc', '성도명 asc'];

    // 1. 먼저 where 없이 전체 조회해 시트 응답 상태 확인
    const rawList = await Common.getSheetData(ATTENDANCE_VIEW_SHEET_NAME, 500, {}, []);

    // 2. 대소문자·공백 무시하고 내 이메일 행만 필터링
    const matchedRows = rawList.filter(
        r => String(r.입력자 ?? "").trim().toLowerCase() === normalizedEmail.toLowerCase()
    );

    const latestRows = getLatestAttendanceByWriter(matchedRows);
    const summaryMap = buildSummaryMap(
        await Common.getSheetData(RATE_SHEET_NAME, 1000, {})
    );

    renderAttendance(latestRows, summaryMap, { email: normalizedEmail });
}

function renderAttendance(list, summaryMap = new Map(), meta = {}) {
    const el = document.getElementById("attendanceResult");
    if (!el) return;

    if (!list.length) {
        el.innerHTML = `<div class="empty-msg">❌ '${meta.email || ""}' 입력자의 최근 출석 데이터가 없습니다.</div>`;
        return;
    }

    const grouped = {};
    list.forEach(row => {
        const date = row.날짜 || "날짜없음";
        if (!grouped[date]) grouped[date] = [];
        grouped[date].push(row);
    });

    el.innerHTML = Object.keys(grouped)
        .sort((a, b) => toTimestamp(b) - toTimestamp(a))
        .map(date => {
            const rows = grouped[date];
            return `
        <div class="attendance-card">
          <div class="header">
            <span class="date">${date}</span>
          </div>
          ${rows.map(r => {
                const memberName = String(r.성도명 ?? "").trim();
                const statusClass = r.출석상태 === "출석" ? "attend" : "absent";
                const statusText = r.출석상태;
                const remark = r.비고 || r.결석사유 || "";
                const aiSummary = summaryMap.get(memberName) || "";

                return `
              <div class="member-row">
                <div>
                  <div class="member-name">${memberName}</div>
                  ${remark ? `<div class="member-sub">${remark}</div>` : ""}
                  ${aiSummary ? `<div class="member-ai-summary">🤖 ${aiSummary}</div>` : ""}
                </div>
                <div class="member-status ${statusClass}">${statusText}</div>
              </div>
            `;
            }).join('')}
        </div>
      `;
        })
        .join('');
}

/***********************
 * 자동 로그인
 ***********************/
window.addEventListener("load", () => {
    Common.initGSI((email) => {
        showSection(email);
    });
});