import * as GAS from '/gas/gas.js';

export function getWeekSunday() {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());

    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');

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

export function initGSI(onSuccess, clientId = window.APP_CONFIG?.OAUTH_CLIENT_ID) {
    if (!clientId) {
        console.error("OAuth Client ID가 필요합니다.");
        return;
    }

    google.accounts.id.initialize({
        client_id: clientId,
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
}

// 프론트엔드에서 API_KEY를 직접 쓰지 않고 /gas/gas.js를 통해 조회합니다.
export async function getSheetData(sheetName, limit = 1000, where = {}, order = []) {
    const res = await GAS.getSheetData(sheetName, { limit, where, order });
    if (res && res.ok === false) {
        console.error("구글 시트 로드 실패:", res.error);
        throw new Error(res.error?.message || "데이터 조회 실패");
    }

    const rows = Array.isArray(res) ? res : (res?.data || []);
    if (!Array.isArray(rows) || rows.length === 0) return [];

    let data = [...rows];

    // 1. WHERE 필터링 구현 (null/undefined 안전 처리)
    const safeWhere = where && typeof where === 'object' ? where : {};
    if (Object.keys(safeWhere).length > 0) {
        data = data.filter(item => {
            return Object.entries(safeWhere).every(([key, value]) => String(item[key]) === String(value));
        });
    }

    // 2. ORDER 정렬 구현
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

    // 3. LIMIT 구현
    return data.slice(0, limit);
}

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