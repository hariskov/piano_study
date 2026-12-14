const byName = (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
function compare(a, b, column) {
    switch (column) {
        case "title":
            return byName(a, b);
        case "partCount":
        case "measureCount":
            return a[column] - b[column];
        case "importedAt":
            return Date.parse(a.importedAt) - Date.parse(b.importedAt);
        default:
            return a[column].localeCompare(b[column], undefined, { sensitivity: "base" });
    }
}
export function sortSongs(songs, order) {
    const direction = order.ascending ? 1 : -1;
    return [...songs].sort((a, b) => Number(b.favourite) - Number(a.favourite) || direction * compare(a, b, order.column) || byName(a, b));
}
export function addedOn(importedAt) {
    const day = new Date(importedAt);
    const two = (value) => String(value).padStart(2, "0");
    return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}
