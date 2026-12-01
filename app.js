
const $ = id => document.getElementById(id);

const canvas = $("canvas");
const ctx = canvas.getContext("2d");

let cards = [];

const themes = {
    dark: {
        bg: "#15151f",
        text: "#ffffff",
        accent: "#bca4ff",
        tile: "#252534"
    },
    light: {
        bg: "#f5f2ee",
        text: "#222222",
        accent: "#7554ae",
        tile: "#ffffff"
    },
    purple: {
        bg: "#211331",
        text: "#ffffff",
        accent: "#d6a5ff",
        tile: "#38224d"
    },
    pink: {
        bg: "#fce5ee",
        text: "#502d40",
        accent: "#b84d82",
        tile: "#fff5f9"
    }
};

function makeTag(value) {
    return value.trim()
        .split(",")
        .map(v => v.trim().replace(/[^\p{L}\p{N}_]/gu, ""))
        .filter(Boolean)
        .map(v => "#" + v)
        .join(" ");
}

function updateCaption() {
    const mode = $("mode").value;

    const titles = {
        "Продажа": "💸 Продам",
        "Хотелки": "💗 Куплю / обменяю",
        "Обмен": "🔄 Обменяю",
        "Коллекция": "✨ Моя коллекция"
    };

    const lines = [titles[mode], ""];
    const tags = new Set();

    function addTags(value) {
        makeTag(value || "")
            .split(" ")
            .filter(Boolean)
            .forEach(tag => tags.add(tag));
    }

    cards.forEach((card, index) => {
        const series = card.series || $("series").value;
        const rarity = card.rarity || $("rarity").value;
        const character = card.character || $("character").value;

        lines.push(
            `${index + 1}. ${character || "Карта"}`
        );

        if (series)
            lines.push("📦 Бокс: " + series);

        if (rarity)
            lines.push("💎 Редкость: " + rarity);

        if (card.fandom)
            lines.push("🎬 Фандом: " + card.fandom);

        if (card.number)
            lines.push("🔢 Номер: " + card.number);

        if (mode === "Продажа" && card.price !== "")
            lines.push("💰 Цена: " + card.price + " ₽");

        if (mode === "Хотелки")
            lines.push(card.received
                ? "✅ Получена"
                : "🔍 Ищу");

        if (card.description)
            lines.push("✨ " + card.description);

        lines.push("");

        [
            series,
            rarity,
            character,
            card.number,
            card.fandom
        ].forEach(addTags);
    });

    if (mode === "Хотелки" && cards.length) {
        const owned = cards.filter(c => c.received).length;
        lines.push(`Получено: ${owned}/${cards.length}`, "");
    }

    addTags(mode);

    $("caption").value =
        lines.join("\n") +
        "\n" +
        [...tags].join(" ");
}

function renderList() {
    const list = $("cardList");
    list.replaceChildren();

    cards.forEach((card, index) => {
        const item = document.createElement("div");
        item.className = "card-item";

        const img = document.createElement("img");
        img.src = card.url;

        const controls = document.createElement("div");

        const price = document.createElement("input");
        price.type = "number";
        price.min = "0";
        price.placeholder = "Цена, ₽";
        price.value = card.price;

        price.addEventListener("input", () => {
            card.price = price.value;
            render();
        });

        const received = document.createElement("button");
        received.className = "secondary";
        received.hidden = $("mode").value !== "Хотелки";
        received.textContent = card.received
            ? "✓ Получена"
            : "Отметить полученной";

        received.onclick = () => {
            card.received = !card.received;
            renderList();
            render();
        };

        const remove = document.createElement("button");
        remove.className = "remove";
        remove.textContent = "Удалить";

        remove.onclick = () => {
            URL.revokeObjectURL(card.url);
            cards.splice(index, 1);
            renderList();
            render();
        };

        const fields = [
            ["series", "📦 Название бокса"],
            ["rarity", "💎 Редкость"],
            ["character", "🌸 Персонаж"],
            ["fandom", "🎬 Фандом"],
            ["number", "🔢 Номер карты"],
            ["description", "✨ Описание"]
        ];

        fields.forEach(([key, placeholder]) => {
            const input = document.createElement("input");

            input.placeholder = placeholder;
            input.value = card[key] || "";

            input.addEventListener("input", () => {
                card[key] = input.value;
                render();
            });

            controls.append(input);
        });

        const emojiPanel = document.createElement("div");
        emojiPanel.className = "emoji-panel";

        ["❤️", "🔥", "✨", "💎", "🌸", "🎀",
        "❗", "⭐", "💗", "🫶"].forEach(emoji => {
            const button = document.createElement("button");
            button.textContent = emoji;

            button.onclick = () => {
                card.description += emoji;
                renderList();
                render();
            };

            emojiPanel.append(button);
        });

        
        const recognize = document.createElement("button");

        recognize.textContent = "🔍 Найти карту";
        recognize.className = "recognize-button";

        const recognitionLabels = {
            matched: "🟢 Карта распознана",
            review: "🟡 Проверить совпадение",
            not_found: "🔴 Карта не найдена"
        };

        recognize.textContent =
            recognitionLabels[card.recognitionStatus] ||
            "🔍 Найти карту";

        recognize.onclick = () => {
            if (!batchRunning) {
                recognizeCard(card);
            }
        };

        controls.append(
            emojiPanel,
            price,
            recognize,
            received,
            remove
        );

        item.append(img, controls);
        list.append(item);
    });
}

function drawContained(img, x, y, w, h) {
    const scale = Math.min(
        w / img.naturalWidth,
        h / img.naturalHeight
    );

    const iw = img.naturalWidth * scale;
    const ih = img.naturalHeight * scale;

    ctx.drawImage(
        img,
        x + (w - iw) / 2,
        y + (h - ih) / 2,
        iw,
        ih
    );
}

function drawText(text, x, y, size, color, maxWidth) {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px Arial`;
    ctx.textAlign = "center";
    ctx.fillText(text, x, y, maxWidth);
}

function render() {
    const theme = themes[$("theme").value];
    const mode = $("mode").value;
    const cols = Math.min(
        Number($("columns").value),
        Math.max(cards.length, 1)
    );

    const width = 1080;
    const gap = 20;
    const padding = 30;
    const header = 155;
    const footer = 75;

    const tileW =
        (width - padding * 2 - gap * (cols - 1)) / cols;

    const imageH = cards.length
        ? Math.round(tileW * Math.max(
            ...cards.map(c =>
                c.img.naturalHeight / c.img.naturalWidth
            )
        ))
        : 300;
    const tileH = imageH + 55;

    const rows = Math.max(
        1, Math.ceil(cards.length / cols)
    );

    canvas.width = width;
    canvas.height =
        header + rows * tileH +
        (rows - 1) * gap + footer;

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawText(
        mode.toUpperCase(),
        width / 2, 55, 38,
        theme.accent, width - 60
    );

    drawText(
        $("series").value || "CardStudio",
        width / 2, 105, 30,
        theme.text, width - 60
    );

    if (!cards.length) {
        drawText(
            "Загрузите фотографии карт",
            width / 2,
            canvas.height / 2,
            32,
            theme.accent,
            width - 60
        );
    }

    cards.forEach((card, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);

        const x = padding + col * (tileW + gap);
        const y = header + row * (tileH + gap);

        ctx.fillStyle = theme.tile;
        ctx.fillRect(x, y, tileW, tileH);

        drawContained(
            card.img,
            x + 8, y + 8,
            tileW - 16, imageH - 16
        );

        if (mode === "Хотелки" && card.received) {
            ctx.fillStyle = "rgba(0,0,0,0.35)";
            ctx.fillRect(x, y, tileW, imageH);

            ctx.strokeStyle = "#35df78";
            ctx.lineWidth = Math.max(8, tileW * 0.04);
            ctx.lineCap = "round";

            ctx.beginPath();
            ctx.moveTo(x + 25, y + 25);
            ctx.lineTo(x + tileW - 25, y + imageH - 25);
            ctx.moveTo(x + tileW - 25, y + 25);
            ctx.lineTo(x + 25, y + imageH - 25);
            ctx.stroke();
        }

        let label = String(i + 1);

        if (mode === "Продажа" && card.price !== "") {
            label = card.price + " ₽";
        }

        if (mode === "Хотелки") {
            label = card.received ? "Получена" : "Ищу";
        }

        drawText(
            label,
            x + tileW / 2,
            y + imageH + 35,
            Math.min(28, tileW / 7),
            theme.text,
            tileW - 16
        );
    });

    drawText(
        $("channel").value || "CardStudio",
        width / 2,
        canvas.height - 25,
        24,
        theme.accent,
        width - 60
    );

    updateCaption();

    if (typeof scheduleSave === "function") {
    scheduleSave();
}
}

$("files").addEventListener("change", async event => {
    const files = Array.from(event.target.files);

    for (const file of files) {
        if (!file.type.startsWith("image/")) continue;

        const url = URL.createObjectURL(file);
        const img = new Image();

        try {
            img.src = url;
            await img.decode();

            cards.push({
                img,
                url,
                price: "",
                received: false,
                series: $("series").value,
                rarity: $("rarity").value,
                character: $("character").value,
                number: "",
                description: ""
            });
        } catch {
            URL.revokeObjectURL(url);
            $("status").textContent =
                "Не удалось открыть: " + file.name;
        }
    }

    event.target.value = "";
    renderList();
    render();
});

[
    "mode", "series", "rarity", "character",
    "channel", "columns", "theme"
].forEach(id => {
    $(id).addEventListener("input", () => {
        if (id === "mode") {
            renderList();
        }

        render();
    });
});

$("download").onclick = () => {
    if (!cards.length) {
        $("status").textContent = "Сначала добавьте карты.";
        return;
    }

    canvas.toBlob(blob => {
        if (!blob) return;

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "CardStudio.png";
        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        $("status").textContent = "Изображение создано.";
    }, "image/png");
};

$("copy").onclick = async () => {
    try {
        await navigator.clipboard.writeText($("caption").value);
        $("status").textContent = "Текст скопирован.";
    } catch {
        $("caption").select();
        $("status").textContent =
            "Нажмите Ctrl+C для копирования.";
    }
};

$("clear").onclick = () => {
    if (!confirm("Удалить все загруженные карты?")) return;

    cards.forEach(c => URL.revokeObjectURL(c.url));
    cards = [];
    renderList();
    render();
};





function updateDatabaseCount() {
    $("databaseCount").textContent =
        "🌐 Общая база: " +
        PublicCatalog.getAll().length +
        " | 📁 Личная база: " +
        CardDatabase.getAll().length +
        " | Всего: " +
        CardDatabase.getCombined().length;
}


$("importDatabase").onchange = async event => {
    const file = event.target.files[0];

    if (!file) return;

    try {
        const data = JSON.parse(await file.text());
        const result = CardDatabase.import(data);

        updateDatabaseCount();
        renderDatabaseResults();

        $("status").textContent =
            `Добавлено: ${result.added}, ` +
            `обновлено: ${result.updated}, ` +
            `пропущено: ${result.skipped}`;
    } catch (error) {
        $("status").textContent =
            "Ошибка импорта: " + error.message;
    }

    event.target.value = "";
};


function renderDatabaseResults() {
    const container = $("databaseResults");
    container.replaceChildren();

    const results = CardDatabase.search(
        $("databaseSearch").value
    );

    results.forEach(result => {
        const item = document.createElement("div");
        item.className = "catalog-card";

        const image = document.createElement("img");
        image.className = "catalog-image";
        image.alt = result.character || result.number;

        if (result.image) {
            image.src = result.image;
            image.loading = "lazy";
        } else {
            image.hidden = true;
        }

        const info = document.createElement("div");
        info.className = "catalog-info";

        const title = document.createElement("strong");
        title.textContent =
            result.character || "Неизвестный персонаж";

        const series = document.createElement("p");
        series.textContent = result.series;

        const details = document.createElement("p");
        details.textContent =
            `${result.number} · ${result.rarity}`;

        const add = document.createElement("button");
        add.textContent = "＋ Добавить карту";
        add.disabled = !result.image;

        add.onclick = async () => {
            add.disabled = true;

            try {
                const img = await CardRecognition.loadImage(
                    result.image
                );

                cards.push({
                    img,
                    url: result.image,
                    referenceImage: result.image,
                    series: result.series || "",
                    rarity: result.rarity || "",
                    character: result.character || "",
                    fandom: result.fandom || "",
                    number: result.number || "",
                    description: "",
                    price: "",
                    received: false,
                    recognitionStatus: "matched"
                });

                renderList();
                render();

                $("status").textContent =
                    "✅ Карта добавлена из каталога.";

            } catch (error) {
                $("status").textContent =
                    "Не удалось загрузить изображение.";
            } finally {
                add.disabled = false;
            }
        };

        const attach = document.createElement("button");
        attach.className = "secondary";
        attach.textContent = "Привязать к фото";

        attach.onclick = () => {
            if (!cards.length) {
                $("status").textContent =
                    "Сначала загрузите фотографию карты.";
                return;
            }

            const answer = prompt(
                `Введите номер фотографии от 1 до ${cards.length}:`
            );

            if (answer === null) return;

            const index = Number(answer) - 1;

            if (
                !Number.isInteger(index) ||
                index < 0 ||
                index >= cards.length
            ) {
                return;
            }

            Object.assign(cards[index], {
                series: result.series || "",
                rarity: result.rarity || "",
                character: result.character || "",
                fandom: result.fandom || "",
                number: result.number || "",
                referenceImage: result.image || "",
                recognitionStatus: "matched",
                recognitionCandidates: []
            });

            renderList();
            render();

            $("status").textContent =
                "✅ Данные привязаны к фотографии.";
        };

        info.append(
            title,
            series,
            details,
            add,
            attach
        );

        item.append(image, info);
        container.append(item);
    });
}


$("databaseSearch").oninput = renderDatabaseResults;

$("clearDatabase").onclick = () => {
    if (!confirm("Удалить всю базу карт?")) return;

    CardDatabase.clear();
    updateDatabaseCount();
    renderDatabaseResults();
};

updateDatabaseCount();


let recognitionRunning = false;

async function recognizeCard(card) {
    if (recognitionRunning) return;

    const dialog = $("recognitionDialog");
    const status = $("recognitionStatus");
    const progress = $("recognitionProgress");
    const container = $("recognitionResults");

    container.replaceChildren();
    progress.value = 0;

    status.textContent = "Поиск совпадений...";

    recognitionRunning = true;

    dialog.showModal();

    try {
        const results = card.recognitionCandidates?.length
        ? card.recognitionCandidates
        : await CardRecognition.findMatches(
            card.img,
            5,
            (current, total) => {
                progress.value = current / total * 100;

                status.textContent =
                    `Проверено ${current}/${total}`;
            }
        );

        if (!dialog.open) return;

        if (!results.length) {
            status.textContent =
                "В базе нет доступных эталонных изображений.";
            return;
        }

        status.textContent =
            "Выберите подходящую карту:";

        results.forEach(result => {
            const item = document.createElement("div");
            item.className = "recognition-result";

            const img = document.createElement("img");
            img.src = result.image;

            const info = document.createElement("div");

            const title = document.createElement("strong");
            title.textContent =
                result.character || "Неизвестный персонаж";

            const series = document.createElement("p");
            series.textContent = result.series;

            const number = document.createElement("p");
            number.textContent = result.number;

            const score = document.createElement("p");
            score.textContent =
                "Сходство: " +
                Math.round(result.score * 100) + "%";

            const apply = document.createElement("button");
            apply.textContent = "✓ Выбрать";

            apply.onclick = () => {
                if (!cards.includes(card)) return;

                Object.assign(card, {
                    series: result.series,
                    rarity: result.rarity,
                    number: result.number,
                    character: result.character,
                    fandom: result.fandom,
                    referenceImage: result.image
                });

                card.recognitionStatus = "matched";
                card.recognitionCandidates = [];

                renderList();
                render();

                dialog.close();

                $("status").textContent =
                    "✅ Данные карты заполнены.";
            };

            info.append(
                title, series, number, score, apply
            );

            item.append(img, info);
            container.append(item);
        });

    } catch (error) {
        status.textContent =
            "Ошибка распознавания: " + error.message;
    } finally {
        recognitionRunning = false;
    }
}

$("closeRecognition").onclick = () => {
    $("recognitionDialog").close();
};



let batchRunning = false;

$("recognizeAll").onclick = async () => {
    if (batchRunning || recognitionRunning) return;

    const pending = cards.filter(card =>
        card.recognitionStatus !== "matched"
    );

    if (!pending.length) {
        $("batchStatus").textContent =
            "Нет новых карт для распознавания.";
        return;
    }

    batchRunning = true;

    const button = $("recognizeAll");
    const progress = $("batchProgress");
    const status = $("batchStatus");

    button.disabled = true;
    progress.value = 0;

    let matched = 0;
    let review = 0;
    let notFound = 0;

    try {
        for (let i = 0; i < pending.length; i++) {
            const card = pending[i];

            status.textContent =
                `Распознавание ${i + 1}/${pending.length}`;

            try {
                const result =
                    await SmartRecognition.recognize(card);

                if (!cards.includes(card)) continue;

                card.recognitionStatus = result.status;
                card.recognitionCandidates =
                    result.candidates;

                card.ocrText = result.text;

                if (result.status === "matched") {
                    SmartRecognition.apply(
                        card, result.best
                    );

                    matched++;
                } else if (result.status === "review") {
                    review++;
                } else {
                    notFound++;
                }

            } catch (error) {
                card.recognitionStatus = "not_found";
                notFound++;
                console.error(error);
            }

            progress.value =
                (i + 1) / pending.length * 100;

            renderList();
            render();
        }

        status.textContent =
            `Готово: ${matched} распознано, ` +
            `${review} требуют проверки, ` +
            `${notFound} не найдено.`;

    } finally {
        batchRunning = false;
        button.disabled = false;

        await SmartRecognition.closeOCR();
    }
};


const projectFields = [
    "mode",
    "series",
    "rarity",
    "character",
    "channel",
    "columns",
    "theme"
];

let saveTimer = null;
let restoringProject = true;
let saveQueue = Promise.resolve();

function serializeImage(img) {
    const canvas = document.createElement("canvas");

    const scale = Math.min(
        1,
        1600 / Math.max(
            img.naturalWidth,
            img.naturalHeight
        )
    );

    canvas.width = Math.max(
        1, Math.round(img.naturalWidth * scale)
    );

    canvas.height = Math.max(
        1, Math.round(img.naturalHeight * scale)
    );

    canvas.getContext("2d").drawImage(
        img, 0, 0, canvas.width, canvas.height
    );

    return canvas.toDataURL("image/webp", 0.92);
}

function collectProject() {
    const settings = {};

    projectFields.forEach(id => {
        settings[id] = $(id).value;
    });

    return {
        version: 1,
        savedAt: new Date().toISOString(),
        settings,
        caption: $("caption").value,

        cards: cards.map(card => ({
            image: serializeImage(card.img),
            series: card.series || "",
            rarity: card.rarity || "",
            character: card.character || "",
            fandom: card.fandom || "",
            number: card.number || "",
            description: card.description || "",
            price: card.price || "",
            received: Boolean(card.received),
            recognitionStatus:
                card.recognitionStatus || ""
        }))
    };
}

function queueSave(project) {
    saveQueue = saveQueue
        .catch(() => {})
        .then(() => ProjectStorage.save(project));

    return saveQueue;
}

function scheduleSave() {
    if (restoringProject) return;

    clearTimeout(saveTimer);

    $("saveStatus").textContent =
        "Сохранение...";

    saveTimer = setTimeout(async () => {
        try {
            await queueSave(collectProject());

            $("saveStatus").textContent =
                "✅ Черновик сохранён";
        } catch (error) {
            $("saveStatus").textContent =
                "⚠️ Не удалось сохранить черновик";

            console.error(error);
        }
    }, 800);
}

async function restoreProject(project) {
    if (!project ||
        project.version !== 1 ||
        !Array.isArray(project.cards)) {
        throw new Error("Некорректный файл проекта");
    }

    restoringProject = true;
    clearTimeout(saveTimer);

    try {
        const restored = [];

        for (const saved of project.cards) {
            if (typeof saved.image !== "string" ||
                !saved.image.startsWith("data:image/")) {
                throw new Error("Некорректное изображение");
            }

            const img = await CardRecognition.loadImage(
                saved.image
            );

            restored.push({
                ...saved,
                img,
                url: saved.image
            });
        }

        cards.forEach(card => {
            if (card.url?.startsWith("blob:")) {
                URL.revokeObjectURL(card.url);
            }
        });

        cards = restored;

        projectFields.forEach(id => {
            if (project.settings?.[id] !== undefined) {
                $(id).value = project.settings[id];
            }
        });

        renderList();
        render();

        if (typeof project.caption === "string") {
            $("caption").value = project.caption;
        }

        $("saveStatus").textContent =
            "✅ Проект восстановлен";

    } finally {
        restoringProject = false;
    }
}

$("exportProject").onclick = () => {
    try {
        const project = collectProject();

        const blob = new Blob(
            [JSON.stringify(project, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download =
            "CardStudio-" +
            Date.now() +
            ".json";

        link.click();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

    } catch (error) {
        $("saveStatus").textContent =
            "Ошибка экспорта проекта";
    }
};

$("importProject").onchange = async event => {
    const file = event.target.files[0];

    if (!file) return;

    if (batchRunning || recognitionRunning) {
        event.target.value = "";
        return;
    }

    if (!confirm("Заменить текущий проект?")) {
        event.target.value = "";
        return;
    }

    try {
        const project = JSON.parse(await file.text());

        await restoreProject(project);

        scheduleSave();

    } catch (error) {
        alert("Ошибка импорта: " + error.message);
    }

    event.target.value = "";
};

$("newProject").onclick = async () => {
    if (batchRunning || recognitionRunning) return;

    if (!confirm("Создать новый проект?")) return;

    restoringProject = true;
    clearTimeout(saveTimer);

    try {
        await saveQueue.catch(() => {});

        cards.forEach(card => {
            if (card.url?.startsWith("blob:")) {
                URL.revokeObjectURL(card.url);
            }
        });

        cards = [];

        [
            "series",
            "rarity",
            "character",
            "channel"
        ].forEach(id => {
            $(id).value = "";
        });

        $("mode").value = "Продажа";
        $("columns").value = "3";
        $("theme").value = "dark";

        renderList();
        render();

        await ProjectStorage.clear();

        $("saveStatus").textContent =
            "Новый проект создан";

    } catch (error) {
        $("saveStatus").textContent =
            "Ошибка очистки черновика";
    } finally {
        restoringProject = false;
    }
};

$("caption").addEventListener(
    "input", scheduleSave
);

(async function initProject() {
    try {
        const project = await ProjectStorage.load();

        if (project) {
            await restoreProject(project);
        }

    } catch (error) {
        console.warn("Ошибка восстановления:", error);

        $("saveStatus").textContent =
            "Автосохранение недоступно";
    } finally {
        restoringProject = false;
    }
})();
render();

$("sharePost").onclick = async () => {
    if (!cards.length) {
        $("status").textContent =
            "Сначала добавьте карты.";
        return;
    }

    try {
        const blob = await new Promise(resolve => {
            canvas.toBlob(resolve, "image/png");
        });

        if (!blob) {
            throw new Error("Не удалось создать изображение");
        }

        const file = new File(
            [blob],
            "CardStudio.png",
            { type: "image/png" }
        );

        const data = {
            files: [file],
            text: $("caption").value
        };

        if (navigator.share &&
            navigator.canShare?.(data)) {

            await navigator.share(data);
            TelegramApp.notify("success");

        } else {
            $("download").click();
            await $("copy").onclick();

            $("status").textContent =
                "Изображение подготовлено. " +
                "Добавьте его и текст в Telegram.";
        }

    } catch (error) {
        if (error.name === "AbortError") return;

        $("status").textContent =
            "Не удалось поделиться публикацией. " +
            "Используйте скачивание и копирование.";
    }
};


$("groupPhoto").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const layout = prompt(
        "Количество карт в каждом ряду через запятую:",
        "3,3"
    );

    if (!layout) return;

    const rows = layout.split(",").map(Number);

    if (rows.some(n =>
        !Number.isInteger(n) || n < 1 || n > 20
    )) {
        alert("Некорректная сетка");
        return;
    }

    const margins = prompt(
        "Отступы в %: слева, сверху, справа, снизу",
        "5,3,5,5"
    );

    if (margins === null) return;

    const m = margins.split(",").map(Number);

    if (
        m.length !== 4 ||
        m.some(n => !Number.isFinite(n) || n < 0) ||
        m[0] + m[2] >= 100 ||
        m[1] + m[3] >= 100
    ) {
        alert("Некорректные отступы");
        return;
    }

    const source = URL.createObjectURL(file);

    try {
        const img = await CardRecognition.loadImage(source);

        const left = img.naturalWidth * m[0] / 100;
        const top = img.naturalHeight * m[1] / 100;

        const width = img.naturalWidth *
            (1 - (m[0] + m[2]) / 100);

        const height = img.naturalHeight *
            (1 - (m[1] + m[3]) / 100);

        const columns = Math.max(...rows);
        const cellW = width / columns;
        const cellH = height / rows.length;

        let count = 0;

        for (let row = 0; row < rows.length; row++) {
            for (let col = 0; col < rows[row]; col++) {

                const crop = document.createElement("canvas");

                crop.width = 398;
                crop.height = 544;

                const context = crop.getContext("2d");

                context.drawImage(
                    img,
                    left + col * cellW + cellW * 0.02,
                    top + row * cellH + cellH * 0.02,
                    cellW * 0.96,
                    cellH * 0.96,
                    0, 0,
                    crop.width,
                    crop.height
                );

                const data = crop.toDataURL(
                    "image/webp", 0.95
                );

                const cardImage =
                    await CardRecognition.loadImage(data);

                cards.push({
                    img: cardImage,
                    url: data,
                    series: $("series").value,
                    rarity: $("rarity").value,
                    character: "",
                    fandom: "",
                    number: "",
                    description: "",
                    price: "",
                    received: false
                });

                count++;
            }
        }

        renderList();
        render();

        $("status").textContent =
            `Добавлено отдельных карт: ${count}`;

    } catch (error) {
        $("status").textContent =
            "Ошибка разделения: " + error.message;
    } finally {
        URL.revokeObjectURL(source);
        event.target.value = "";
    }
};
