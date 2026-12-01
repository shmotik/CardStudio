
const CardRecognition = {
    cache: new Map(),

    loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();

            if (/^https?:/i.test(src)) {
                img.crossOrigin = "anonymous";
            }

            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    },

    hash(img, rotation = 0) {
        const canvas = document.createElement("canvas");

        canvas.width = 17;
        canvas.height = 16;

        const ctx = canvas.getContext("2d", {
            willReadFrequently: true
        });

        ctx.translate(8.5, 8);
        ctx.rotate(rotation * Math.PI / 180);

        const sideways = rotation % 180 !== 0;
        const w = sideways ? 16 : 17;
        const h = sideways ? 17 : 16;

        ctx.drawImage(img, -w / 2, -h / 2, w, h);

        ctx.setTransform(1, 0, 0, 1, 0, 0);

        const pixels = ctx.getImageData(
            0, 0, 17, 16
        ).data;

        const gray = [];

        for (let i = 0; i < pixels.length; i += 4) {
            gray.push(
                pixels[i] * 0.299 +
                pixels[i + 1] * 0.587 +
                pixels[i + 2] * 0.114
            );
        }

        let hash = "";

        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
                const i = y * 17 + x;

                hash += gray[i] > gray[i + 1]
                    ? "1" : "0";
            }
        }

        return hash;
    },

    similarity(a, b) {
        if (a.length !== b.length) return 0;

        let different = 0;

        for (let i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) different++;
        }

        return 1 - different / a.length;
    },

    async getReferenceHash(card) {
        if (!card.image) return null;

        if (this.cache.has(card.image)) {
            return this.cache.get(card.image);
        }

        try {
            const img = await this.loadImage(card.image);
            const hash = this.hash(img);

            this.cache.set(card.image, hash);

            return hash;
        } catch {
            return null;
        }
    },

    async findMatches(img, limit = 5, onProgress) {
        const hashes = [0, 90, 180, 270].map(
            angle => this.hash(img, angle)
        );

        const database = CardDatabase.getCombined()
            .filter(card => card.image);

        const results = [];

        for (let i = 0; i < database.length; i++) {
            const card = database[i];

            const reference =
                await this.getReferenceHash(card);

            if (reference) {
                const score = Math.max(
                    ...hashes.map(hash =>
                        this.similarity(hash, reference)
                    )
                );

                results.push({
                    ...card,
                    score
                });
            }

            if (onProgress) {
                onProgress(i + 1, database.length);
            }
        }

        return results
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
    }
};
