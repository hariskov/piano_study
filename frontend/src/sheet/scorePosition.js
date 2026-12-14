const EPSILON = 1e-9;
export function fraction(text) {
    const [numerator, denominator = "1"] = text.split("/");
    return Number(numerator) / Number(denominator);
}
export function scorePosition(start, sectionStart, passLength) {
    const position = fraction(start);
    if (sectionStart === undefined || passLength === undefined) {
        return position;
    }
    const length = fraction(passLength);
    return fraction(sectionStart) + (position - Math.floor(position / length + EPSILON) * length);
}
export function followTo(cursor, position) {
    if (cursor.timestamp() > position + EPSILON) {
        cursor.reset();
    }
    while (!cursor.atEnd() && cursor.timestamp() < position - EPSILON) {
        cursor.next();
    }
}
