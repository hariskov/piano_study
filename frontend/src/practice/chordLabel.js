export function targetLabel(target, labels) {
    const notes = target.notes.map((note) => note.pitch).join(" ");
    if (target.name === undefined || labels === "notes") {
        return notes;
    }
    return labels === "name" ? target.name : `${target.name} · ${notes}`;
}
