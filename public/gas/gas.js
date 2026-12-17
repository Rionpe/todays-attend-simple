const GAS_URL = "https://script.google.com/macros/s/AKfycbwN_NrQYoUmFPSXUGhX2WDypmYCUC0NEHJW4O3MP3Nde5BaOIQR33l7EQOHjNTm0vwm/exec";

// 데이터 가져오기 (프론트엔드에서 API_KEY 없이 GAS를 통해 조회)
export async function getSheetData(sheetName, options = {}) {
    try {
        const params = new URLSearchParams({
            action: "read",
            sheetName,
        });

        if (options.limit !== undefined) {
            params.set("limit", String(options.limit));
        }
        if (options.where && Object.keys(options.where).length > 0) {
            params.set("where", JSON.stringify(options.where));
        }
        if (options.order) {
            params.set("order", JSON.stringify(options.order));
        }

        const res = await fetch(`${GAS_URL}?${params.toString()}`, {
            method: "GET",
            redirect: "follow"
        });

        if (!res.ok) {
            return { ok: false, error: { message: `GAS HTTP 오류: ${res.status}` } };
        }

        return await res.json();
    } catch (error) {
        console.error("데이터 로드 실패:", error);
        return { ok: false, error: { message: error.message || "데이터 로드 실패" } };
    }
}

// 데이터 저장하기
export async function saveSheetData(sheetName, record) {
    const res = await fetch(GAS_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain"
        },
        redirect: "follow",
        body: JSON.stringify({ sheetName, record })
    });
    return await res.json();
}


// const GAS_URL = "https://script.google.com/macros/s/AKfycbz5znj12CgPZ8ggigiatpznYHhq8dgEccauZN1nIYNDPHqh_rJvp3t3EExqbSyDunkc/exec";
//
// // // 데이터 가져오기
// // export async function getSheetData(sheetName) {
// //     try {
// //         const res = await fetch(`${GAS_URL}?sheetName=${encodeURIComponent(sheetName)}`, {
// //             method: "GET",
// //             redirect: "follow"
// //         });
// //         return await res.json();
// //     } catch (error) {
// //         console.error("데이터 로드 실패:", error);
// //     }
// // }
//
// // 데이터 저장하기
// export async function saveSheetData(sheetName, record) {
//     const res = await fetch(GAS_URL, {
//         method: "POST",
//         headers: {
//             "Content-Type" : 'text/plain'
//         },
//         // mode: 'no-cors',
//         redirect: "follow",
//         body: JSON.stringify({ sheetName, record })
//     });
//     return await res.json();
// }