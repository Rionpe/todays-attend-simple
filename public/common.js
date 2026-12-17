import * as GAS from '/gas/gas.js'

const GOOGLE_SHEET_END_POINT = "https://sheets.googleapis.com/v4/spreadsheets";
const OAUTH_CLIENT_ID="382344058312-btj96hfuq3665e93evgaguhh14non63j.apps.googleusercontent.com"
const SHEET_ID="18FBUzr_iajDrYuXs78WSX4bntxvIGCd59fRCEqk9iDQ"

export function getWeekSunday() {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());

    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2,'0');
    const dd = String(d.getDate()).padStart(2,'0');

    // const hours = String(d.getHours()).padStart(2,'0');
    // const minutes = String(d.getMinutes()).padStart(2,'0');
    // const seconds = String(d.getSeconds()).padStart(2,'0');

    // console.log(`${yyyy}-${mm}-${dd} ${hours}:${minutes}:${seconds}`);
    return `${yyyy}-${mm}-${dd}`;
}

function base64UrlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    const pad = str.length % 4;
    if (pad) {
        str += '='.repeat(4 - pad);
    }
    return atob(str);
}

export function initGSI(onSuccess) {
    google.accounts.id.initialize({
        client_id: OAUTH_CLIENT_ID,
        callback: (response) => {
            const payload = JSON.parse(base64UrlDecode(response.credential.split('.')[1]));
            const email = payload.email;

            localStorage.setItem('email', email);
            if (onSuccess) onSuccess(email);
        },
        auto_select: true
    });

    const savedEmail = localStorage.getItem('email');
    if (savedEmail) {
        onSuccess(savedEmail);
    } else {
        google.accounts.id.renderButton(
            document.querySelector(".g_id_signin"),
            { theme: "outline", size: "large" }
        );
    }


    // google.accounts.id.prompt();
}

// let tokenClient;
// let accessToken = null;
// export function initGSI(onSuccess) {
//     if (!window.google) {
//         console.error("Google library not loaded");
//         return;
//     }
//     const SCOPES = [
//         'https://www.googleapis.com/auth/spreadsheets',
//         'https://www.googleapis.com/auth/userinfo.email',
//         // 'https://www.googleapis.com/auth/userinfo.profile'
//     ].join(' ');
//
//     tokenClient = google.accounts.oauth2.initTokenClient({
//         client_id: OAUTH_CLIENT_ID,
//         scope: SCOPES,
//         callback: async (resp) => {
//             if (resp.error) {
//                 console.warn("인증 과정에서 에러 발생:", resp.error);
//                 return;
//             }
//             accessToken = resp.access_token;
//             const expiryTime = Date.now() + (resp.expires_in * 1000);
//             localStorage.setItem('g_access_token', accessToken);
//             localStorage.setItem('g_token_expiry', expiryTime); //1시간
//
//             try {
//                 const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
//                     headers: { Authorization: `Bearer ${accessToken}` }
//                 });
//                 const profile = await res.json();
//                 localStorage.setItem('email', profile.email);
//
//                 if (onSuccess) onSuccess(profile.email);
//             } catch (err) {
//                 console.error("유저 정보 로드 실패:", err);
//             }
//         }
//     });
//     tryAutoLogin(onSuccess);
// }
//
// async function tryAutoLogin(onSuccess) {
//     const savedToken = localStorage.getItem('g_access_token');
//     const expiry = localStorage.getItem('g_token_expiry');
//     const savedEmail = localStorage.getItem('email');
//     const now = Date.now();
//
//     // 1. 토큰이 살아있으면 바로 사용
//     if (savedToken && expiry && now < parseInt(expiry)) {
//         console.log("기존 토큰 사용");
//         accessToken = savedToken;
//         onSuccess(savedEmail);
//         return;
//     }
//
//     // 2. 토큰 죽었지만 이메일 기록 있으면 '조용히' 갱신 시도
//     if (savedEmail) {
//         console.log("토큰 갱신 시도...");
//         tokenClient.requestAccessToken({ prompt: 'none', login_hint: savedEmail });
//     }
//     console.log("초기 사용자: 로그인 버튼 노출");
//     const loginCon = document.getElementById('loginSection');
//     const loginBtn = document.getElementById('btn-google-login');
//
//     if (loginCon && loginBtn) {
//         loginCon.style.display = 'flex';
//         loginBtn.onclick = () => {
//             tokenClient.requestAccessToken({ prompt: 'select_account' });
//         };
//     }
// }
const API_KEY = "AIzaSyAhB1uEX8zjGN64EfGwcevwuEHFYNuWziU"
export async function getSheetData(sheetName, limit = 1000, where = {}, order = []) {
    const url = `${GOOGLE_SHEET_END_POINT}/${SHEET_ID}/values/${encodeURIComponent(sheetName)}!A:Z?key=${API_KEY}`;
    const res = await fetch(url, {
        method: "GET"
    });
    if (!res.ok) {
        const errorDetail = await res.json();
        console.error("구글 시트 로드 실패:", errorDetail);
        throw new Error(`API 오류: ${res.status}`);
    }
    const json = await res.json();
    const rows = json.values;

    if (!rows || rows.length === 0) return [];
    const headers = rows[0];

    // 1. 객체 배열로 먼저 변환 (데이터 가공)
    let data = rows.slice(1).map(row => {
        const item = {};
        headers.forEach((header, index) => {
            item[header] = row[index] !== undefined ? row[index] : "";
        });
        return item;
    });

    // 2. WHERE 필터링 구현 (null/undefined 안전 처리)
    const safeWhere = where && typeof where === 'object' ? where : {};
    if (Object.keys(safeWhere).length > 0) {
        data = data.filter(item => {
            return Object.entries(safeWhere).every(([key, value]) => String(item[key]) === String(value));
        });
    }

    // 3. ORDER 정렬 구현
    if (order) {
        const sortConditions = Array.isArray(order) ? order : [order];

        data.sort((a, b) => {
            for (const condition of sortConditions) {
                const [field, direction] = String(condition).split(' ');
                const isDesc = direction?.toLowerCase() === 'desc';

                let valA = a[field];
                let valB = b[field];

                if (!isNaN(valA) && !isNaN(valB) && valA !== "" && valB !== "") {
                    valA = Number(valA);
                    valB = Number(valB);
                }

                if (valA < valB) return isDesc ? 1 : -1;
                if (valA > valB) return isDesc ? -1 : 1;
            }
            return 0;
        });
    }

    // 4. LIMIT 구현
    return data.slice(0, limit);
}

// export async function getSheetData(sheetName, limit = 1000, where = {}, order = []) {
//     const url = `${GOOGLE_SHEET_END_POINT}/${SHEET_ID}/values/${encodeURIComponent(sheetName)}!A:Z?key=${API_KEY}`;
//     const res = await fetch(url, {
//         method: "GET"
//     });
//     if (!res.ok) {
//         const errorDetail = await res.json();
//         console.error("구글 시트 로드 실패:", errorDetail);
//         throw new Error(`API 오류: ${res.status}`);
//     }
//     const json = await res.json();
//     const rows = json.values;
//
//     if (!rows || rows.length === 0) return [];
//     const headers = rows[0];
//
//     // 1. 객체 배열로 먼저 변환 (데이터 가공)
//     let data = rows.slice(1).map(row => {
//         const item = {};
//         headers.forEach((header, index) => {
//             item[header] = row[index] !== undefined ? row[index] : "";
//         });
//         return item;
//     });
//
//     // 2. WHERE 필터링 구현
//     // 예: where = { 목장ID: "10", 성별: "남" }
//     if (Object.keys(where).length > 0) {
//         data = data.filter(item => {
//             return Object.entries(where).every(([key, value]) => String(item[key]) === String(value));
//         });
//     }
//
//     // 3. ORDER 정렬 구현
//     // 예: order = "성도ID desc" 또는 "이름 asc"
//     if (order) {
//         const sortConditions = Array.isArray(order) ? order : [order];
//
//         data.sort((a, b) => {
//             for (const condition of sortConditions) {
//                 const [field, direction] = condition.split(' ');
//                 const isDesc = direction?.toLowerCase() === 'desc';
//
//                 let valA = a[field];
//                 let valB = b[field];
//
//                 if (!isNaN(valA) && !isNaN(valB) && valA !== "" && valB !== "") {
//                     valA = Number(valA);
//                     valB = Number(valB);
//                 }
//
//                 if (valA < valB) return isDesc ? 1 : -1;
//                 if (valA > valB) return isDesc ? -1 : 1;
//
//             }
//             return 0;
//         });
//     }
//     // 4. LIMIT 구현
//     return data.slice(0, limit);
// }

export async function saveSheetData(sheetName, records) {
    const recordArray = Array.isArray(records) ? records : [records];
    if (recordArray.length === 0) return;
    const res = await GAS.saveSheetData(sheetName, recordArray);
    if (!res.ok) {
        console.error("API 상세 에러 정보:", res.error);
        throw new Error(res.error?.message || "데이터 저장 실패");
    }
    return res;
}
