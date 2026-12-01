
const CardDatabase = {
    key: "cardstudio_database_v1",

    getAll() {
        try {
            return JSON.parse(
                localStorage.getItem(this.key) || "[]"
            );
        } catch {
            return [];
        }
    },

    normalize(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]/gu, "");
    },

    import(data) {
        if (!Array.isArray(data)) {
            throw new Error("Ожидается массив карт");
        }

        const cards = this.getAll();
        const map = new Map();

        const getKey = card => JSON.stringify([
            this.normalize(card.series),
            this.normalize(card.number)
        ]);

        cards.forEach(card => {
            map.set(getKey(card), card);
        });

        let added = 0;
        let updated = 0;
        let skipped = 0;

        data.forEach(item => {
            if (!item || !item.series || !item.number) {
                skipped++;
                return;
            }

            const card = {
                series: String(item.series).trim(),
                number: String(item.number).trim(),
                rarity: String(item.rarity || ""),
                character: String(item.character || ""),
                fandom: String(item.fandom || ""),
                image: String(item.image || "")
            };

            const key = getKey(card);

            if (map.has(key)) updated++;
            else added++;

            map.set(key, card);
        });

        localStorage.setItem(
            this.key,
            JSON.stringify([...map.values()])
        );

        return { added, updated, skipped };
    },


    getCombined() {
        const map = new Map();

        const key = card => JSON.stringify([
            this.normalize(card.series),
            this.normalize(card.number)
        ]);

        PublicCatalog.getAll().forEach(card => {
            map.set(key(card), card);
        });

        this.getAll().forEach(card => {
            map.set(key(card), {
                ...map.get(key(card)),
                ...card,
                source: "local"
            });
        });

        return [...map.values()];
    },


    search(query) {
        const q = this.normalize(query);

        if (!q) return [];

        return this.getCombined()
            .filter(card =>
                [
                    card.series,
                    card.number,
                    card.rarity,
                    card.character,
                    card.fandom
                ].some(value =>
                    this.normalize(value).includes(q)
                )
            )
            .slice(0, 50);
    },

    clear() {
        localStorage.removeItem(this.key);
    }
};
