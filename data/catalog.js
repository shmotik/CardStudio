
const PublicCatalog = {
    getSets() {
        return window.CardSets || [];
    },

    getAll() {
        return this.getSets().flatMap(set =>
            set.cards.map(card => ({
                ...card,
                series: set.name,
                setId: set.id,
                manufacturer: set.manufacturer,
                source: "public"
            }))
        );
    }
};
