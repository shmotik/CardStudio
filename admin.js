
const $ = id => document.getElementById(id);

let adminCards = [];
let editingIndex = -1;

const fields = [
    "number",
    "rarity",
    "character",
    "fandom",
    "image"
];

function renderCards() {
    $("cardCount").textContent =
        "Карты: " + adminCards.length;

    const container = $("adminCards");
    container.replaceChildren();

    adminCards.forEach((card, index) => {
        const item = document.createElement("div");
        item.className = "database-panel";

        const title = document.createElement("strong");

        title.textContent = [
            card.number,
            card.rarity,
            card.character
        ].filter(Boolean).join(" • ");

        const details = document.createElement("p");
        details.textContent = card.fandom;

        const edit = document.createElement("button");
        edit.textContent = "✏️ Редактировать";
        edit.className = "secondary";

        edit.onclick = () => {
            editingIndex = index;

            fields.forEach(key => {
                $(key).value = card[key] || "";
            });

            $("addCard").textContent =
                "💾 Сохранить изменения";
        };

        const remove = document.createElement("button");
        remove.textContent = "🗑 Удалить";
        remove.className = "secondary";

        remove.onclick = () => {
            if (!confirm("Удалить карту?")) return;

            adminCards.splice(index, 1);
            resetFields();
            renderCards();
        };

        if (card.image) {
            const preview = document.createElement("img");

            preview.src = card.image;
            preview.className = "admin-card-preview";
            preview.loading = "lazy";

            item.append(preview);
        }

        item.append(title, details, edit, remove);

        container.append(item);
    });
}

function resetFields() {
    fields.forEach(key => {
        $(key).value = "";
    });

    editingIndex = -1;

    $("addCard").textContent =
        "＋ Добавить карту";
}

$("addCard").onclick = () => {
    const card = {};

    fields.forEach(key => {
        card[key] = $(key).value.trim();
    });

    if (!card.number) {
        $("status").textContent =
            "Укажите номер карты.";
        return;
    }

    const duplicate = adminCards.some((c, i) =>
        i !== editingIndex &&
        c.number.toLowerCase() ===
        card.number.toLowerCase()
    );

    if (duplicate) {
        $("status").textContent =
            "Карта с таким номером уже существует.";
        return;
    }

    if (editingIndex >= 0) {
        adminCards[editingIndex] = card;
    } else {
        adminCards.push(card);
    }

    $("status").textContent = "✅ Карта сохранена.";

    resetFields();
    renderCards();
};

$("exportSet").onclick = () => {
    const name = $("setName").value.trim();

    if (!name || !adminCards.length) {
        $("status").textContent =
            "Укажите название бокса и добавьте карты.";
        return;
    }

    const id = name.toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-+|-+$/g, "");

    const set = {
        id,
        name,
        manufacturer: $("manufacturer").value.trim(),
        cover: "",
        cards: adminCards
    };

    const content =
        "window.CardSets = window.CardSets || [];\n\n" +
        "window.CardSets.push(" +
        JSON.stringify(set, null, 4) +
        ");\n";

    const blob = new Blob(
        [content],
        { type: "text/javascript" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = id + ".js";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    $("status").textContent =
        "✅ Бокс экспортирован.";
};

renderCards();



let sheet = null;

function loadImage(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Ошибка загрузки изображения"));
        };

        img.src = url;
    });
}

function encodeCard(img, x, y, w, h) {
    const canvas = document.createElement("canvas");

    const scale = Math.min(1, 400 / Math.max(w, h));

    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));

    const ctx = canvas.getContext("2d");

    ctx.drawImage(
        img, x, y, w, h,
        0, 0, canvas.width, canvas.height
    );

    return canvas.toDataURL("image/webp", 0.85);
}

function nextTemporaryNumber() {
    let n = 1;

    while (adminCards.some(c =>
        c.number === "TEMP-" + n
    )) {
        n++;
    }

    return "TEMP-" + n;
}

function addImportedCard(image) {
    adminCards.push({
        number: nextTemporaryNumber(),
        rarity: "",
        character: "",
        fandom: "",
        image
    });
}

$("bulkImages").onchange = async event => {
    let count = 0;

    for (const file of event.target.files) {
        try {
            const img = await loadImage(file);

            addImportedCard(
                encodeCard(
                    img, 0, 0,
                    img.naturalWidth,
                    img.naturalHeight
                )
            );

            count++;
        } catch (error) {
            console.error(file.name, error);
        }
    }

    renderCards();

    $("status").textContent =
        `✅ Импортировано карт: ${count}`;

    event.target.value = "";
};

$("sheetImage").onchange = async event => {
    const file = event.target.files[0];

    if (!file) return;

    try {
        sheet = await loadImage(file);
        drawSheetPreview();
    } catch (error) {
        $("status").textContent = error.message;
    }

    event.target.value = "";
};

function getSheetGrid() {
    const cols = Number($("sheetCols").value);
    const rows = Number($("sheetRows").value);
    const margin = Number($("sheetMargin").value);
    const gap = Number($("sheetGap").value);

    if (!sheet ||
        !Number.isInteger(cols) ||
        !Number.isInteger(rows) ||
        cols < 1 || cols > 30 ||
        rows < 1 || rows > 50 ||
        margin < 0 || gap < 0) {
        return null;
    }

    const w = (
        sheet.naturalWidth -
        margin * 2 -
        gap * (cols - 1)
    ) / cols;

    const h = (
        sheet.naturalHeight -
        margin * 2 -
        gap * (rows - 1)
    ) / rows;

    if (!(w > 0 && h > 0)) return null;

    return { cols, rows, margin, gap, w, h };
}

function drawSheetPreview() {
    if (!sheet) return;

    const canvas = $("sheetPreview");
    const ctx = canvas.getContext("2d");

    const scale = Math.min(
        1, 1000 / Math.max(
            sheet.naturalWidth,
            sheet.naturalHeight
        )
    );

    canvas.width = Math.round(sheet.naturalWidth * scale);
    canvas.height = Math.round(sheet.naturalHeight * scale);

    ctx.drawImage(
        sheet, 0, 0,
        canvas.width, canvas.height
    );

    const grid = getSheetGrid();

    if (!grid) return;

    const { cols, rows, margin, gap, w, h } = grid;

    ctx.strokeStyle = "#00ff88";
    ctx.lineWidth = 2;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const x = margin + col * (w + gap);
            const y = margin + row * (h + gap);

            ctx.strokeRect(
                x * scale,
                y * scale,
                w * scale,
                h * scale
            );
        }
    }
}

[
    "sheetCols",
    "sheetRows",
    "sheetMargin",
    "sheetGap"
].forEach(id => {
    $(id).oninput = drawSheetPreview;
});

$("splitSheet").onclick = () => {
    const grid = getSheetGrid();

    if (!grid) {
        $("status").textContent =
            "Загрузите кардлист и проверьте параметры.";
        return;
    }

    const { cols, rows, margin, gap, w, h } = grid;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const x = margin + col * (w + gap);
            const y = margin + row * (h + gap);

            addImportedCard(
                encodeCard(sheet, x, y, w, h)
            );
        }
    }

    renderCards();

    $("status").textContent =
        `✅ Добавлено карт: ${cols * rows}`;
};


const knownRarities = [
    "SSSR", "SP", "SSR", "SCR",
    "UR", "SR", "HR", "MR",
    "LR", "PR", "CR", "AR",
    "NS", "R", "N"
];

function parseCardText(text) {
    const normalized = text
        .toUpperCase()
        .replace(/[–—]/g, "-");

    const pattern = new RegExp(
        "\\b(" + knownRarities.join("|") +
        ")\\s*[-_]?\\s*(\\d{1,5})\\b",
        "i"
    );

    const match = normalized.match(pattern);

    if (match) {
        return {
            rarity: match[1],
            number: match[1] + "-" + match[2]
        };
    }

    return null;
}

$("recognizeCards").onclick = async () => {
    const button = $("recognizeCards");
    const status = $("ocrStatus");
    const progress = $("ocrProgress");

    const pending = adminCards.filter(card =>
        card.image && card.number.startsWith("TEMP-")
    );

    if (!pending.length) {
        status.textContent =
            "Нет карт для распознавания.";
        return;
    }

    if (typeof Tesseract === "undefined") {
        status.textContent =
            "Не удалось загрузить OCR.";
        return;
    }

    button.disabled = true;

    let worker;
    let recognized = 0;
    let failed = 0;

    try {
        status.textContent =
            "Загрузка модели распознавания...";

        worker = await Tesseract.createWorker("eng");

        for (let i = 0; i < pending.length; i++) {
            const card = pending[i];

            status.textContent =
                `Распознавание ${i + 1}/${pending.length}`;

            try {
                const result = await worker.recognize(
                    card.image
                );

                const parsed = parseCardText(
                    result.data.text
                );

                card.ocrText = result.data.text;

                const duplicate = parsed &&
                    adminCards.some(c =>
                        c !== card &&
                        c.number === parsed.number
                    );

                if (parsed && !duplicate) {
                    card.number = parsed.number;
                    card.rarity = parsed.rarity;
                    recognized++;
                } else {
                    failed++;
                }

            } catch (error) {
                failed++;
                console.error(error);
            }

            progress.value =
                (i + 1) / pending.length * 100;
        }

        renderCards();

        status.textContent =
            `✅ Распознано: ${recognized}. ` +
            `Требуют проверки: ${failed}.`;

    } catch (error) {
        status.textContent =
            "Ошибка OCR: " + error.message;
    } finally {
        if (worker) {
            await worker.terminate();
        }

        button.disabled = false;
    }
};

