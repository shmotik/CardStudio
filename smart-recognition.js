
const SmartRecognition = {
    worker: null,

    normalize(value) {
        return String(value || "")
            .toUpperCase()
            .replace(/[^\p{L}\p{N}]/gu, "");
    },

    async initOCR() {
        if (this.worker) return;

        if (typeof Tesseract === "undefined") {
            throw new Error("OCR недоступен");
        }

        this.worker = await Tesseract.createWorker("eng");
    },

    async readText(img) {
        await this.initOCR();

        const result = await this.worker.recognize(img);

        return result.data.text || "";
    },

    async closeOCR() {
        if (this.worker) {
            await this.worker.terminate();
            this.worker = null;
        }
    },

    async recognize(card) {
        let text = "";

        try {
            text = await this.readText(card.img);
        } catch (error) {
            console.warn("OCR:", error);
        }

        const normalized = this.normalize(text);

        const database = CardDatabase.getCombined();

        const textMatches = database.filter(item => {
            const number = this.normalize(item.number);

            return number.length >= 4 &&
                normalized.includes(number);
        });

        const imageMatches =
            await CardRecognition.findMatches(card.img, 5);

        const candidates = new Map();

        function addCandidate(item, imageScore = 0) {
            const key = JSON.stringify([
                item.series,
                item.number
            ]);

            const old = candidates.get(key);

            candidates.set(key, {
                ...item,
                imageScore: Math.max(
                    old?.imageScore || 0,
                    imageScore
                )
            });
        }

        imageMatches.forEach(item => {
            addCandidate(item, item.score);
        });

        textMatches.forEach(item => {
            addCandidate(item);
        });

        const results = [...candidates.values()].map(item => {
            const number = this.normalize(item.number);
            const series = this.normalize(item.series);

            const numberMatch = number.length >= 4 &&
                normalized.includes(number);

            const seriesMatch = series.length >= 4 &&
                normalized.includes(series);

            const score =
                item.imageScore * 0.70 +
                (numberMatch ? 0.25 : 0) +
                (seriesMatch ? 0.05 : 0);

            return {
                ...item,
                score,
                numberMatch,
                seriesMatch
            };
        });

        results.sort((a, b) => b.score - a.score);

        const best = results[0];
        const second = results[1];

        if (!best) {
            return {
                status: "not_found",
                candidates: [],
                text
            };
        }

        const difference =
            best.score - (second?.score || 0);

        const strongMatch =
            best.imageScore >= 0.90 &&
            best.numberMatch &&
            difference >= 0.10;

        return {
            status: strongMatch
                ? "matched"
                : "review",
            best,
            candidates: results.slice(0, 5),
            text
        };
    },

    apply(card, result) {
        Object.assign(card, {
            series: result.series || "",
            number: result.number || "",
            rarity: result.rarity || "",
            character: result.character || "",
            fandom: result.fandom || "",
            referenceImage: result.image || "",
            recognitionStatus: "matched"
        });
    }
};
