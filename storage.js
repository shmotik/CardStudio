
const ProjectStorage = {
    db: null,

    async open() {
        if (this.db) return this.db;

        return new Promise((resolve, reject) => {
            const request = indexedDB.open(
                "CardStudioProjects", 1
            );

            request.onupgradeneeded = () => {
                const db = request.result;

                if (!db.objectStoreNames.contains("projects")) {
                    db.createObjectStore("projects");
                }
            };

            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };

            request.onerror = () => reject(request.error);
        });
    },

    async save(project) {
        const db = await this.open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(
                "projects", "readwrite"
            );

            tx.objectStore("projects")
                .put(project, "current");

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    },

    async load() {
        const db = await this.open();

        return new Promise((resolve, reject) => {
            const request = db.transaction("projects")
                .objectStore("projects")
                .get("current");

            request.onsuccess = () =>
                resolve(request.result || null);

            request.onerror = () =>
                reject(request.error);
        });
    },

    async clear() {
        const db = await this.open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(
                "projects", "readwrite"
            );

            tx.objectStore("projects").delete("current");

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
};

