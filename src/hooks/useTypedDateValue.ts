import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dayjs } from 'dayjs';

/**
 * A MUI X date picker's value while the user TYPES it — keyboard entry that works like picking.
 *
 * The bug this exists for: MUI emits `onChange` as soon as every section holds SOMETHING, so the
 * first digit of the year ("2") arrives as 01/12/**0002**. Our pickers stored the value as a
 * STRING and rebuilt the Dayjs from it on every render; year 2 does not survive that round trip
 * (`new Date(2, …)` is 1902), so the field was handed a different date mid-keystroke, reset its
 * typing state and painted itself red — the user could never get to 2026.
 *
 * So the picker is fed the SAME Dayjs object MUI gave us (a local draft), and the caller hears:
 * - a formatted string once the date is COMPLETE — valid, with a full four-digit year;
 * - `null` while it is incomplete or cleared, so nothing half-typed (01/12/0002) is ever used;
 * - and an outside change to `value` (a Clear button, a reset form) replaces the draft.
 */
export function useTypedDateValue(
    value: string | null | undefined,
    parse: (value: string) => Dayjs,
    format: (date: Dayjs) => string,
    emit: (value: string | null) => void,
) {
    const [draft, setDraft] = useState<Dayjs | null>(() => (value ? parse(value) : null));
    /** What the caller last heard from us — an incoming `value` equal to it is our own echo. */
    const lastEmitted = useRef<string | null>(value || null);

    useEffect(() => {
        const incoming = value || null;
        if (incoming === lastEmitted.current) return;
        lastEmitted.current = incoming;
        setDraft(incoming ? parse(incoming) : null);
        // `parse` is a formatting choice, stable for the life of a field.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    const onChange = useCallback(
        (date: Dayjs | null) => {
            setDraft(date);
            const complete = date && date.isValid() && date.year() >= 1000;
            const next = complete ? format(date) : null;
            if (next === lastEmitted.current) return;
            lastEmitted.current = next;
            emit(next);
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [emit],
    );

    /** Drop whatever is typed — for a Clear that must empty a half-typed field too. */
    const reset = useCallback(() => {
        lastEmitted.current = null;
        setDraft(null);
    }, []);

    return { value: draft, onChange, reset };
}

export default useTypedDateValue;
